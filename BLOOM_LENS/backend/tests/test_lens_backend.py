"""Backend tests for BLOOM_LENS source discovery, orchestration, partial success, retry, cancel, provenance, and exports."""

from collections.abc import Generator
import io
import json
import os
from pathlib import Path
from uuid import uuid4

os.environ.setdefault("APP_ENV", "test")
os.environ.setdefault("AUTH_SECRET_KEY", "test-only-signing-secret-key-minimum-32-bytes")

import docx
from fastapi.testclient import TestClient
import fitz
import pytest
from sqlalchemy import event
from sqlalchemy.orm import sessionmaker

from AI_ENGINE.providers import BaseAIProvider
from AI_ENGINE.adapters import UnconfiguredAIProvider as AdapterUnconfigured
from AI_ENGINE.types import AIProviderMetadata, AIRequest, AIResponse
from BACKEND.app.core.config import get_settings
from BACKEND.app.core.database import Base, build_engine
from BACKEND.app.dependencies import get_db, get_storage_adapter
from BACKEND.app.main import create_app
from BACKEND.app.middleware import upload_rate_limiter
import BLOOM_LENS.backend.models  # noqa: F401
from BLOOM_LENS.backend.dependencies import (
    get_lens_ai_provider,
    get_lens_db_session_factory,
)
import BLOOM_NOTES.backend.models  # noqa: F401
from BLOOM_NOTES.backend.dependencies import get_notes_ai_provider
from BLOOM_NOTES.backend.tests.test_notes_backend import ControlledNotesAIProvider
import BLOOM_QUIZ.backend.models  # noqa: F401
from BLOOM_QUIZ.backend.dependencies import get_quiz_ai_provider
from BLOOM_QUIZ.backend.tests.test_quiz_backend import ControlledQuizAIProvider
import BLOOM_READER.backend.models  # noqa: F401
from BLOOM_READER.backend.dependencies import get_db_session_factory, get_ocr_provider
from BLOOM_READER.backend.tests.conftest import ControlledTestOCRProvider, make_text_pdf
import BLOOM_SIMPLIFY.backend.models  # noqa: F401
from BLOOM_SIMPLIFY.backend.dependencies import (
    get_ai_provider_dep,
    get_simplify_db_session_factory,
)
from BLOOM_SIMPLIFY.backend.tests.conftest import ControlledTestAIProvider
import BLOOM_VISUAL.backend.models  # noqa: F401
from BLOOM_VISUAL.backend.dependencies import get_visual_ai_provider
from BLOOM_VISUAL.backend.tests.test_visual_backend import ControlledVisualAIProvider
import BLOOM_VOICE.backend.models  # noqa: F401
import BLOOM_WORDS.backend.models  # noqa: F401
from BLOOM_WORDS.backend.dependencies import get_words_ai_provider
from BLOOM_WORDS.backend.tests.test_words_backend import ControlledWordsAIProvider
from FILE_STORAGE.storage_adapters import LocalPrivateStorageAdapter


class ControlledLensAIProvider(BaseAIProvider):
    provider_name = "controlled-lens-ai"

    def is_configured(self) -> bool:
        return True

    def generate(self, request: AIRequest) -> AIResponse:
        payload = {
            "terms": [
                {
                    "word": "photosynthesis",
                    "context_sentence": "Photosynthesis converts sunlight into chemical energy inside chloroplasts.",
                }
            ]
        }
        return AIResponse(
            raw_text=json.dumps(payload),
            metadata=AIProviderMetadata(
                provider=self.provider_name, model="lens-test", latency_ms=10.0
            ),
        )


@pytest.fixture()
def lens_ctx(tmp_path: Path) -> Generator[dict, None, None]:
    get_settings.cache_clear()
    upload_rate_limiter.reset()
    engine = build_engine(f"sqlite:///{tmp_path / 'lens_test.db'}")

    @event.listens_for(engine, "connect")
    def _fk(conn, _rec):
        cur = conn.cursor()
        cur.execute("PRAGMA foreign_keys=ON")
        cur.close()

    Base.metadata.create_all(bind=engine)
    factory = sessionmaker(
        bind=engine, autocommit=False, autoflush=False, expire_on_commit=False
    )
    storage = LocalPrivateStorageAdapter(
        root_dir=tmp_path / "uploads", temp_dir=tmp_path / "temp"
    )
    app = create_app()

    def _db():
        s = factory()
        try:
            yield s
        finally:
            s.close()

    app.dependency_overrides[get_db] = _db
    app.dependency_overrides[get_db_session_factory] = lambda: factory
    app.dependency_overrides[get_simplify_db_session_factory] = lambda: factory
    app.dependency_overrides[get_lens_db_session_factory] = lambda: factory
    app.dependency_overrides[get_storage_adapter] = lambda: storage
    app.dependency_overrides[get_ocr_provider] = lambda: ControlledTestOCRProvider()
    app.dependency_overrides[get_ai_provider_dep] = lambda: ControlledTestAIProvider()
    app.dependency_overrides[get_visual_ai_provider] = lambda: ControlledVisualAIProvider()
    app.dependency_overrides[get_quiz_ai_provider] = lambda: ControlledQuizAIProvider()
    app.dependency_overrides[get_words_ai_provider] = lambda: ControlledWordsAIProvider()
    app.dependency_overrides[get_notes_ai_provider] = lambda: ControlledNotesAIProvider()
    app.dependency_overrides[get_lens_ai_provider] = lambda: ControlledLensAIProvider()

    with TestClient(app) as client:
        r1 = client.post(
            "/api/v1/auth/register",
            json={"email": "lens1@lexibloom.test", "password": "StrongPassword123!"},
        )
        r2 = client.post(
            "/api/v1/auth/register",
            json={"email": "lens2@lexibloom.test", "password": "StrongPassword123!"},
        )
        yield {
            "app": app,
            "client": client,
            "h1": {"Authorization": f"Bearer {r1.json()['access_token']}"},
            "h2": {"Authorization": f"Bearer {r2.json()['access_token']}"},
        }

    app.dependency_overrides.clear()
    engine.dispose()


def test_lens_full_orchestration_provenance_exports_and_ownership(lens_ctx: dict) -> None:
    client: TestClient = lens_ctx["client"]
    h1 = lens_ctx["h1"]
    h2 = lens_ctx["h2"]

    # 1. Presets & preferences
    presets = client.get("/api/v1/lens/presets", headers=h1)
    assert presets.status_code == 200
    assert len(presets.json()["items"]) == 5

    pref = client.put(
        "/api/v1/lens/preferences",
        headers=h1,
        json={"default_preset": "exam_preparation", "preferred_detail_level": "comprehensive"},
    )
    assert pref.status_code == 200
    assert pref.json()["default_preset"] == "exam_preparation"

    # 2. Upload document in BLOOM READER and discover via BLOOM LENS
    pdf = make_text_pdf(
        [
            "Page 1: Photosynthesis converts sunlight into chemical energy inside chloroplasts and releases 6 oxygen molecules."
        ]
    )
    up = client.post(
        "/api/v1/reader/documents",
        headers=h1,
        files={"file": ("lens_biology.pdf", pdf, "application/pdf")},
    )
    assert up.status_code == 201
    doc_id = up.json()["document"]["id"]

    sources = client.get("/api/v1/lens/sources", headers=h1)
    assert sources.status_code == 200
    assert any(s["source_id"] == doc_id for s in sources.json()["items"])
    # User 2 cannot inspect User 1's source
    assert (
        client.get(
            f"/api/v1/lens/sources/reader_document/{doc_id}", headers=h2
        ).status_code
        == 403
    )

    # 3. Create and run complete learning pack (plus Voice + Flashcards) from Reader page 1
    job_res = client.post(
        "/api/v1/lens/jobs",
        headers=h1,
        json={
            "source_type": "reader_page",
            "source_id": doc_id,
            "page_number": 1,
            "preset": "complete_learning_pack",
            "transformations": [
                "accessible_reading",
                "simplified_explanation",
                "text_to_speech",
                "visual_mind_map",
                "quiz",
                "vocabulary_explanations",
                "flashcards",
                "structured_study_notes",
            ],
            "auto_start": True,
        },
    )
    assert job_res.status_code == 201, job_res.text
    job = job_res.json()
    job_id = job["id"]
    assert job["status"] == "completed", [
        (r["transformation_type"], r["status"], r["error_code"], r["error_message"])
        for r in job["transformation_runs"]
    ]
    assert job["progress"] == 100
    assert len(job["results"]) == 8

    # Starting completed job again is rejected with 409 LENS_JOB_CONFLICT
    assert (
        client.post(f"/api/v1/lens/jobs/{job_id}/start", headers=h1).status_code == 409
    )

    # Verify real created records & preserved source_document_id + page_number provenance
    by_type = {r["result_type"]: r for r in job["results"]}
    assert by_type["simplified_explanation"]["provenance_metadata"]["source_document_id"] == doc_id
    assert by_type["simplified_explanation"]["provenance_metadata"]["page_number"] == 1

    viz_check = client.get(
        f"/api/v1/visual/visualizations/{by_type['visual_mind_map']['result_reference']}",
        headers=h1,
    )
    assert viz_check.status_code == 200
    assert viz_check.json()["source_document_id"] == doc_id

    quiz_check = client.get(
        f"/api/v1/quiz/quizzes/{by_type['quiz']['result_reference']}",
        headers=h1,
    )
    assert quiz_check.status_code == 200
    assert quiz_check.json()["source_document_id"] == doc_id

    note_check = client.get(
        f"/api/v1/notes/{by_type['structured_study_notes']['result_reference']}",
        headers=h1,
    )
    assert note_check.status_code == 200
    assert note_check.json()["sources"][0]["source_id"] == doc_id

    fc_check = client.get(
        f"/api/v1/words/flashcards/sessions/{by_type['flashcards']['result_reference']}",
        headers=h1,
    )
    assert fc_check.status_code == 200

    # Progress and individual result endpoints + ownership isolation
    prog = client.get(f"/api/v1/lens/jobs/{job_id}/progress", headers=h1)
    assert prog.status_code == 200
    assert prog.json()["completed_runs"] == 8
    assert client.get(f"/api/v1/lens/jobs/{job_id}", headers=h2).status_code == 403
    assert client.get(f"/api/v1/lens/jobs/{job_id}").status_code == 401

    # Exports
    pdf_exp = client.post(
        f"/api/v1/lens/jobs/{job_id}/export",
        headers=h1,
        json={"export_format": "pdf"},
    )
    assert pdf_exp.status_code == 200
    assert len(fitz.open(stream=pdf_exp.content, filetype="pdf")) >= 1

    docx_exp = client.post(
        f"/api/v1/lens/jobs/{job_id}/export",
        headers=h1,
        json={"export_format": "docx"},
    )
    assert docx_exp.status_code == 200
    assert len(docx.Document(io.BytesIO(docx_exp.content)).paragraphs) >= 1


def test_lens_partial_success_retry_and_cancellation(lens_ctx: dict) -> None:
    client: TestClient = lens_ctx["client"]
    h1 = lens_ctx["h1"]
    h2 = lens_ctx["h2"]
    app = lens_ctx["app"]

    # Configure Notes AI provider to fail initially while Visual succeeds -> partial_success
    app.dependency_overrides[get_notes_ai_provider] = lambda: AdapterUnconfigured()

    create = client.post(
        "/api/v1/lens/jobs",
        headers=h1,
        json={
            "source_type": "selected_text",
            "source_title": "Selected Passage",
            "source_text": "Mitochondria generate cellular energy (ATP) through aerobic respiration.",
            "transformations": ["visual_mind_map", "revision_notes"],
            "auto_start": True,
        },
    )
    assert create.status_code == 201
    job = create.json()
    job_id = job["id"]
    assert job["status"] == "partial_success"
    runs_by_type = {r["transformation_type"]: r for r in job["transformation_runs"]}
    assert runs_by_type["visual_mind_map"]["status"] == "completed"
    assert runs_by_type["revision_notes"]["status"] == "failed"
    assert runs_by_type["revision_notes"]["error_code"] == "AI_PROVIDER_NOT_CONFIGURED"

    # Restore Notes AI provider and retry ONLY the failed transformation
    app.dependency_overrides[get_notes_ai_provider] = lambda: ControlledNotesAIProvider()
    retried = client.post(
        f"/api/v1/lens/jobs/{job_id}/retry",
        headers=h1,
        json={"transformation_run_id": runs_by_type["revision_notes"]["id"]},
    )
    assert retried.status_code == 200
    assert retried.json()["status"] == "completed"
    assert len(retried.json()["results"]) == 2
    re_runs = {r["transformation_type"]: r for r in retried.json()["transformation_runs"]}
    assert re_runs["revision_notes"]["retry_count"] == 1

    # Pending job cancellation works and prevents subsequent start
    pending_job = client.post(
        "/api/v1/lens/jobs",
        headers=h1,
        json={
            "source_type": "text",
            "source_title": "Cancel Test",
            "source_text": "Osmosis moves water across a semipermeable membrane toward higher solute concentration.",
            "transformations": ["simplified_explanation"],
            "auto_start": False,
        },
    ).json()
    cancelled = client.post(
        f"/api/v1/lens/jobs/{pending_job['id']}/cancel", headers=h1
    )
    assert cancelled.status_code == 200
    assert cancelled.json()["status"] == "cancelled"
    assert (
        client.post(f"/api/v1/lens/jobs/{pending_job['id']}/start", headers=h1).status_code
        == 409
    )

    # Delete job enforces ownership and removes non-running job
    assert (
        client.delete(f"/api/v1/lens/jobs/{pending_job['id']}", headers=h2).status_code
        == 403
    )
    del_res = client.delete(f"/api/v1/lens/jobs/{pending_job['id']}", headers=h1)
    assert del_res.status_code == 200
    assert del_res.json()["deleted"] is True
    assert client.get(f"/api/v1/lens/jobs/{pending_job['id']}", headers=h1).status_code == 404


def test_lens_visual_summary_vocab_source_long_doc_and_validation(
    lens_ctx: dict,
) -> None:
    client: TestClient = lens_ctx["client"]
    h1 = lens_ctx["h1"]
    h2 = lens_ctx["h2"]
    app = lens_ctx["app"]

    # 1. Verify visual_learning preset contains visual_summary
    presets = {p["id"]: p for p in client.get("/api/v1/lens/presets", headers=h1).json()["items"]}
    assert presets["visual_learning"]["transformations"] == [
        "visual_mind_map",
        "concept_map",
        "flowchart",
        "visual_summary",
    ]

    # 2. Bare URL rejected for webpage_text & whitespace-only rejected for plain text
    url_err = client.post(
        "/api/v1/lens/jobs",
        headers=h1,
        json={
            "source_type": "webpage_text",
            "source_text": "https://example.com/biology-article",
            "transformations": ["learning_summary"],
        },
    )
    assert url_err.status_code == 422

    short_err = client.post(
        "/api/v1/lens/jobs",
        headers=h1,
        json={
            "source_type": "text",
            "source_text": "a   b   c            d",
            "transformations": ["learning_summary"],
        },
    )
    assert short_err.status_code == 422

    # 3. Saved BLOOM WORDS entry appears in /sources and transforms with ownership enforcement
    word_entry = client.post(
        "/api/v1/words/explore",
        headers=h1,
        json={
            "word": "photosynthesis",
            "context_sentence": "Leaves perform photosynthesis using sunlight.",
            "save_to_bank": True,
        },
    )
    assert word_entry.status_code == 201
    entry_id = word_entry.json()["id"]

    sources = client.get("/api/v1/lens/sources", headers=h1).json()["items"]
    assert any(
        s["source_type"] == "vocabulary_entry" and s["source_id"] == entry_id
        for s in sources
    )
    assert (
        client.get(
            f"/api/v1/lens/sources/vocabulary_entry/{entry_id}", headers=h2
        ).status_code
        == 403
    )

    # 4. Run Visual Learning (visual_summary) + Simplify + Quiz with detail/difficulty & check open_route
    visual_pack = client.post(
        "/api/v1/lens/jobs",
        headers=h1,
        json={
            "source_type": "vocabulary_entry",
            "source_id": entry_id,
            "preset": "custom",
            "transformations": ["visual_summary", "simplified_explanation", "quiz"],
            "configuration": {"detail_level": "comprehensive", "quiz_difficulty": "medium"},
            "auto_start": True,
        },
    )
    assert visual_pack.status_code == 201, visual_pack.text
    vjob = visual_pack.json()
    assert vjob["status"] == "completed", [
        (r["transformation_type"], r["status"], r["error_code"], r["error_message"])
        for r in vjob["transformation_runs"]
    ]
    vmap = {r["result_type"]: r for r in vjob["results"]}
    assert vmap["visual_summary"]["result_metadata"]["open_route"].startswith(
        "/visual?visualizationId="
    )
    assert vmap["simplified_explanation"]["result_metadata"]["open_route"].startswith(
        "/simplify?resultId="
    )
    assert vmap["quiz"]["result_metadata"]["open_route"].startswith("/quiz?quizId=")

    # Saved simplify result preview includes original_text & simplified_text
    simp_id = vmap["simplified_explanation"]["result_reference"]
    simp_prev = client.get(
        f"/api/v1/lens/sources/simplify_result/{simp_id}", headers=h1
    )
    assert simp_prev.status_code == 200
    assert simp_prev.json()["metadata"]["original_text"]

    # 5. Long document chunking preserves coverage across > 12,000 chars
    class ChunkAwareLensAI(BaseAIProvider):
        provider_name = "chunk-lens-ai"

        def is_configured(self) -> bool:
            return True

        def generate(self, request: AIRequest) -> AIResponse:
            if "condense one section" in request.system_prompt.lower():
                payload = {
                    "summary": "Condensed section preserving cellular respiration steps.",
                    "key_points": ["Glycolysis produces pyruvate", "Krebs cycle yields NADH"],
                    "page_references": ["Page 1", "Page 2"],
                }
            else:
                payload = {
                    "terms": [
                        {
                            "word": "photosynthesis",
                            "context_sentence": "Photosynthesis converts sunlight into energy.",
                        }
                    ]
                }
            return AIResponse(
                raw_text=json.dumps(payload),
                metadata=AIProviderMetadata(
                    provider=self.provider_name, model="chunk-test", latency_ms=5.0
                ),
            )

    app.dependency_overrides[get_lens_ai_provider] = lambda: ChunkAwareLensAI()
    long_text = "\n\n".join(
        [
            f"[Page {i}]\n" + ("Mitochondria carry out aerobic respiration and synthesize ATP molecules across membranes. " * 18)
            for i in range(1, 12)
        ]
    )
    assert len(long_text) > 12000

    long_job = client.post(
        "/api/v1/lens/jobs",
        headers=h1,
        json={
            "source_type": "text",
            "source_title": "Long Respiration Textbook",
            "source_text": long_text,
            "transformations": ["learning_summary"],
            "auto_start": True,
        },
    )
    assert long_job.status_code == 201, long_job.text
    lj = long_job.json()
    assert lj["status"] == "completed"
    assert lj["source_metadata"]["chunked"] is True
    assert lj["source_metadata"]["chunk_count"] >= 2
