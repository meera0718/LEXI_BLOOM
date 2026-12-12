"""Tests for AI_ENGINE configuration/error handling and PDF-to-Visual workflows."""

from collections.abc import Generator
import io
import os
from pathlib import Path

os.environ.setdefault("APP_ENV", "test")
os.environ.setdefault("AUTH_SECRET_KEY", "test-only-signing-secret-key-minimum-32-bytes")

from fastapi.testclient import TestClient
import httpx
import pymupdf
import pytest
from PIL import Image, ImageDraw
from sqlalchemy.orm import Session, sessionmaker

from AI_ENGINE.adapters import UnconfiguredAIProvider, create_ai_provider, inspect_ai_configuration
from AI_ENGINE.configuration import AISettings
from AI_ENGINE.error_handling import (
    AIProviderNotConfiguredError,
    AIProviderRateLimitError,
    AIProviderTimeoutError,
    AIProviderUnavailableError,
)
from AI_ENGINE.providers import GeminiAIProvider, OpenAICompatibleProvider
from AI_ENGINE.types import AIProviderMetadata, AIRequest, AIResponse
from BACKEND.app.core.database import Base, build_engine, get_db
from BACKEND.app.dependencies import get_storage_adapter
from BACKEND.app.main import create_app
from BACKEND.app.middleware import upload_rate_limiter
from BLOOM_READER.backend.dependencies import get_db_session_factory, get_ocr_provider
from BLOOM_READER.backend.tests.conftest import ControlledTestOCRProvider
from BLOOM_VISUAL.backend.dependencies import get_visual_ai_provider
from BLOOM_VISUAL.backend.tests.test_visual_backend import ControlledVisualAIProvider
from FILE_STORAGE.storage_adapters import LocalPrivateStorageAdapter


def _make_pdf_bytes(text: str) -> bytes:
    doc = pymupdf.open()
    page = doc.new_page()
    page.insert_text((50, 72), text)
    raw = doc.tobytes()
    doc.close()
    return raw


def _make_scanned_pdf_bytes() -> bytes:
    img = Image.new("RGB", (600, 180), "white")
    draw = ImageDraw.Draw(img)
    draw.text((20, 60), "Scanned biology notes chapter 1", fill="black")
    buf = io.BytesIO()
    img.save(buf, format="PNG")
    doc = pymupdf.open()
    page = doc.new_page(width=600, height=180)
    page.insert_image(page.rect, stream=buf.getvalue())
    raw = doc.tobytes()
    doc.close()
    return raw


def _make_mixed_long_pdf_bytes(page_count: int = 20) -> bytes:
    doc = pymupdf.open()
    for i in range(page_count):
        page = doc.new_page()
        if i % 3 == 0:
            # Scanned/sparse page with image
            img = Image.new("RGB", (400, 120), "white")
            buf = io.BytesIO()
            img.save(buf, format="PNG")
            page.insert_image(page.rect, stream=buf.getvalue())
        else:
            block = "\n".join(
                f"Unit {i + 1} line {ln}: Concept details about ecosystems, energy transfer, and food chains."
                for ln in range(20)
            )
            page.insert_text((40, 48), block)
    raw = doc.tobytes()
    doc.close()
    return raw


def test_ai_engine_configuration_validation_error_mapping_and_secret_redaction() -> None:
    # Missing keys / unconfigured
    diag_empty = inspect_ai_configuration(AISettings(ai_provider="", ai_model_default="", ai_api_key=""))
    assert diag_empty["ai_configured"] is False
    assert set(diag_empty["missing_variables"]) == {"AI_PROVIDER", "AI_MODEL_DEFAULT", "AI_API_KEY"}

    # Unsupported provider
    diag_bad = inspect_ai_configuration(
        AISettings(ai_provider="unknown_vendor", ai_model_default="x", ai_api_key="sk-secret-value")
    )
    assert diag_bad["ai_configured"] is False
    assert "sk-secret-value" not in str(diag_bad)

    # Supported providers instantiate cleanly
    assert isinstance(
        create_ai_provider(AISettings(ai_provider="openai", ai_model_default="gpt-4o-mini", ai_api_key="sk-test")),
        OpenAICompatibleProvider,
    )
    assert isinstance(
        create_ai_provider(AISettings(ai_provider="gemini", ai_model_default="gemini-2.5-flash", ai_api_key="gm-test")),
        GeminiAIProvider,
    )

    # Mocked HTTP errors: invalid key (401), rate limit (429), unavailable (503), timeout, and secret non-leakage
    secret = "sk-super-secret-api-key-999"
    req = AIRequest(system_prompt="sys", user_prompt="user", json_mode=True)

    p_401 = OpenAICompatibleProvider(
        api_key=secret,
        model="gpt-4o-mini",
        transport=httpx.MockTransport(lambda _r: httpx.Response(401, json={"error": "invalid"})),
    )
    with pytest.raises(AIProviderNotConfiguredError) as exc_401:
        p_401.generate(req)
    assert secret not in str(exc_401.value)

    p_429 = OpenAICompatibleProvider(
        api_key=secret,
        model="gpt-4o-mini",
        transport=httpx.MockTransport(lambda _r: httpx.Response(429, json={})),
    )
    with pytest.raises(AIProviderRateLimitError):
        p_429.generate(req)

    p_503 = OpenAICompatibleProvider(
        api_key=secret,
        model="gpt-4o-mini",
        transport=httpx.MockTransport(lambda _r: httpx.Response(503, json={})),
    )
    with pytest.raises(AIProviderUnavailableError):
        p_503.generate(req)

    def _timeout(_r):
        raise httpx.ReadTimeout("timed out")

    p_to = OpenAICompatibleProvider(
        api_key=secret,
        model="gpt-4o-mini",
        transport=httpx.MockTransport(_timeout),
    )
    with pytest.raises(AIProviderTimeoutError):
        p_to.generate(req)


class FailingMalformedVisualAIProvider(ControlledVisualAIProvider):
    def generate(self, request: AIRequest) -> AIResponse:
        return AIResponse(
            raw_text="NOT VALID JSON",
            metadata=AIProviderMetadata(
                provider="malformed_provider",
                model="bad-model",
                latency_ms=5.0,
            ),
        )


@pytest.fixture()
def pdf_visual_client(tmp_path: Path) -> Generator[dict[str, object], None, None]:
    upload_rate_limiter.reset()
    engine = build_engine(f"sqlite:///{tmp_path / 'visual_pdf.db'}")
    Base.metadata.create_all(bind=engine)
    SessionLocal = sessionmaker(bind=engine, autocommit=False, autoflush=False, expire_on_commit=False)
    storage = LocalPrivateStorageAdapter(root_dir=tmp_path / "uploads", temp_dir=tmp_path / "temp")
    app = create_app()

    def _db() -> Generator[Session, None, None]:
        db = SessionLocal()
        try:
            yield db
        finally:
            db.close()

    app.dependency_overrides[get_db] = _db
    app.dependency_overrides[get_db_session_factory] = lambda: SessionLocal
    app.dependency_overrides[get_storage_adapter] = lambda: storage
    app.dependency_overrides[get_ocr_provider] = lambda: ControlledTestOCRProvider()
    app.dependency_overrides[get_visual_ai_provider] = lambda: ControlledVisualAIProvider()

    with TestClient(app) as tc:
        yield {"client": tc, "app": app}
    app.dependency_overrides.clear()
    engine.dispose()


def test_pdf_upload_extraction_long_pdf_ownership_and_visual_workflow(
    pdf_visual_client: dict[str, object],
) -> None:
    client: TestClient = pdf_visual_client["client"]  # type: ignore[assignment]
    app = pdf_visual_client["app"]  # type: ignore[assignment]

    reg_a = client.post(
        "/api/v1/auth/register",
        json={"email": "vis-a@example.com", "password": "StrongPassword123!"},
    )
    headers_a = {"Authorization": f"Bearer {reg_a.json()['access_token']}"}
    reg_b = client.post(
        "/api/v1/auth/register",
        json={"email": "vis-b@example.com", "password": "StrongPassword123!"},
    )
    headers_b = {"Authorization": f"Bearer {reg_b.json()['access_token']}"}

    # Diagnostic endpoints work cleanly without AttributeError
    health = client.get("/health")
    assert health.status_code == 200
    assert health.json()["features"]["bloom_visual"]["name"] == "bloom_visual"

    ai_status = client.get("/api/v1/visual/ai-status")
    assert ai_status.status_code == 200
    assert "openai" in ai_status.json()["supported_providers"]

    # Reject non-PDF/invalid file on upload
    bad_up = client.post(
        "/api/v1/reader/documents",
        headers=headers_a,
        files={"file": ("malware.exe", b"MZ\x90\x00", "application/octet-stream")},
    )
    assert bad_up.status_code in (400, 415, 422)

    # Upload native PDF
    native_up = client.post(
        "/api/v1/reader/documents",
        headers=headers_a,
        files={
            "file": (
                "biology_unit1.pdf",
                _make_pdf_bytes("Unit 1 Photosynthesis uses chlorophyll to convert sunlight into chemical energy."),
                "application/pdf",
            )
        },
    )
    assert native_up.status_code == 201, native_up.text
    native_doc_id = native_up.json()["document"]["id"]

    # Upload scanned PDF & mixed long PDF (20 pages)
    scanned_up = client.post(
        "/api/v1/reader/documents",
        headers=headers_a,
        files={"file": ("scanned_unit1.pdf", _make_scanned_pdf_bytes(), "application/pdf")},
    )
    assert scanned_up.status_code == 201
    scanned_doc_id = scanned_up.json()["document"]["id"]

    long_up = client.post(
        "/api/v1/reader/documents",
        headers=headers_a,
        files={"file": ("long_mixed.pdf", _make_mixed_long_pdf_bytes(20), "application/pdf")},
    )
    assert long_up.status_code == 201
    long_doc_id = long_up.json()["document"]["id"]

    # Generate mind_map from native PDF + concept_map from scanned PDF + flowchart from long mixed PDF (balanced complexity & options)
    mind = client.post(
        "/api/v1/visual/generate",
        headers=headers_a,
        json={
            "source_type": "reader_document",
            "source_document_id": native_doc_id,
            "diagram_type": "mind_map",
            "complexity": "balanced",
            "audience": "beginner",
            "include_definitions": True,
            "include_formulas": True,
            "instructions": "Explain major concepts in Unit 1",
        },
    )
    assert mind.status_code == 201, mind.text
    assert mind.json()["generation_metadata"]["source_document_filename"] == "biology_unit1.pdf"
    assert mind.json()["generation_metadata"]["complexity"] == "standard"

    concept = client.post(
        "/api/v1/visual/generate",
        headers=headers_a,
        json={
            "source_type": "reader_document",
            "source_document_id": scanned_doc_id,
            "diagram_type": "concept_map",
        },
    )
    assert concept.status_code == 201, concept.text

    flow = client.post(
        "/api/v1/visual/generate",
        headers=headers_a,
        json={
            "source_type": "reader_document",
            "source_document_id": long_doc_id,
            "diagram_type": "flowchart",
        },
    )
    assert flow.status_code == 201, flow.text
    assert flow.json()["generation_metadata"]["condensed_long_document"] is True

    # Ownership check: User B cannot generate from User A's document
    cross = client.post(
        "/api/v1/visual/generate",
        headers=headers_b,
        json={
            "source_type": "reader_document",
            "source_document_id": native_doc_id,
            "diagram_type": "visual_summary",
        },
    )
    assert cross.status_code in (403, 404)

    # Edit, save, and reopen persisted visualization
    viz_id = mind.json()["id"]
    nodes = mind.json()["nodes"]
    nodes[0]["label"] = "Edited Unit 1 Topic"
    saved = client.put(
        f"/api/v1/visual/visualizations/{viz_id}",
        headers=headers_a,
        json={
            "title": "Saved Unit 1 Mind Map",
            "diagram_type": "mind_map",
            "layout_metadata": {},
            "nodes": nodes,
            "edges": mind.json()["edges"],
        },
    )
    assert saved.status_code == 200
    reopened = client.get(f"/api/v1/visual/visualizations/{viz_id}", headers=headers_a)
    assert reopened.status_code == 200
    assert reopened.json()["title"] == "Saved Unit 1 Mind Map"
    assert reopened.json()["nodes"][0]["label"] == "Edited Unit 1 Topic"

    # Malformed AI output & unconfigured AI provider failures
    app.dependency_overrides[get_visual_ai_provider] = lambda: FailingMalformedVisualAIProvider()
    malformed = client.post(
        "/api/v1/visual/generate",
        headers=headers_a,
        json={"source_text": "Valid educational paragraph about DNA replication.", "diagram_type": "mind_map"},
    )
    assert malformed.status_code == 502

    app.dependency_overrides[get_visual_ai_provider] = lambda: UnconfiguredAIProvider()
    unconf = client.post(
        "/api/v1/visual/generate",
        headers=headers_a,
        json={"source_text": "Valid educational paragraph about DNA replication.", "diagram_type": "mind_map"},
    )
    assert unconf.status_code == 503
