"""End-to-end 4-feature integration test: Reader -> Voice, Simplify, and Visual."""

from collections.abc import Generator
import os
from pathlib import Path

os.environ.setdefault("APP_ENV", "test")
os.environ.setdefault("AUTH_SECRET_KEY", "test-only-signing-secret-key-minimum-32-bytes")

from fastapi.testclient import TestClient
import pytest
from sqlalchemy import event
from sqlalchemy.orm import sessionmaker

from BACKEND.app.core.config import get_settings
from BACKEND.app.core.database import Base, build_engine
from BACKEND.app.dependencies import get_db, get_storage_adapter
from BACKEND.app.main import create_app
from BACKEND.app.middleware import upload_rate_limiter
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
from FILE_STORAGE.storage_adapters import LocalPrivateStorageAdapter


@pytest.fixture()
def suite_client(tmp_path: Path) -> Generator[TestClient, None, None]:
    get_settings.cache_clear()
    upload_rate_limiter.reset()
    engine = build_engine(f"sqlite:///{tmp_path / 'four_features.db'}")

    @event.listens_for(engine, "connect")
    def _fk(conn, _rec):
        cur = conn.cursor()
        cur.execute("PRAGMA foreign_keys=ON")
        cur.close()

    Base.metadata.create_all(bind=engine)
    factory = sessionmaker(bind=engine, autocommit=False, autoflush=False, expire_on_commit=False)
    storage = LocalPrivateStorageAdapter(root_dir=tmp_path / "uploads", temp_dir=tmp_path / "temp")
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
    app.dependency_overrides[get_storage_adapter] = lambda: storage
    app.dependency_overrides[get_ocr_provider] = lambda: ControlledTestOCRProvider()
    app.dependency_overrides[get_ai_provider_dep] = lambda: ControlledTestAIProvider()
    app.dependency_overrides[get_visual_ai_provider] = lambda: ControlledVisualAIProvider()

    with TestClient(app) as tc:
        yield tc
    engine.dispose()


def test_reader_voice_simplify_visual_cross_feature_flow(suite_client: TestClient):
    # Register user
    reg = suite_client.post(
        "/api/v1/auth/register",
        json={"email": "learner@lexibloom.test", "password": "StrongPassword123!"},
    )
    assert reg.status_code == 201
    headers = {"Authorization": f"Bearer {reg.json()['access_token']}"}

    # 1. Open/upload document in BLOOM READER
    pdf = make_text_pdf([
        "Photosynthesis converts sunlight into energy inside chloroplasts and releases 6 oxygen molecules."
    ])
    up = suite_client.post(
        "/api/v1/reader/documents",
        headers=headers,
        files={"file": ("plants.pdf", pdf, "application/pdf")},
    )
    assert up.status_code == 201
    doc_id = up.json()["document"]["id"]
    content = suite_client.get(f"/api/v1/reader/documents/{doc_id}/content", headers=headers).json()
    doc_text = content["extracted_text"]

    # 2. Send Reader document to BLOOM VOICE & update progress
    vsess = suite_client.post(
        "/api/v1/voice/sessions",
        headers=headers,
        json={
            "source_type": "reader_document",
            "source_document_id": doc_id,
            "source_page_number": 1,
            "session_title": "plants.pdf Page 1",
            "total_sentences": 1,
        },
    )
    assert vsess.status_code == 201
    assert "Photosynthesis" in vsess.json()["resolved_text"]
    prog = suite_client.put(
        f"/api/v1/voice/sessions/{vsess.json()['id']}/progress",
        headers=headers,
        json={"current_sentence_index": 0, "playback_status": "playing"},
    )
    assert prog.status_code == 200
    assert prog.json()["progress_percentage"] == 100.0

    # 3. Generate mind map from Reader document in BLOOM VISUAL, edit node, save, reload
    viz_doc = suite_client.post(
        "/api/v1/visual/generate",
        headers=headers,
        json={
            "source_type": "reader_document",
            "source_document_id": doc_id,
            "source_page_number": 1,
            "diagram_type": "mind_map",
        },
    )
    assert viz_doc.status_code == 201
    vid = viz_doc.json()["id"]
    nodes = viz_doc.json()["nodes"]
    nodes[0]["label"] = "Edited Central Photosynthesis"
    save = suite_client.put(
        f"/api/v1/visual/visualizations/{vid}",
        headers=headers,
        json={
            "title": viz_doc.json()["title"],
            "diagram_type": "mind_map",
            "nodes": nodes,
            "edges": viz_doc.json()["edges"],
        },
    )
    assert save.status_code == 200
    reloaded = suite_client.get(f"/api/v1/visual/visualizations/{vid}", headers=headers)
    assert reloaded.json()["nodes"][0]["label"] == "Edited Central Photosynthesis"

    # 4. Simplify passage & generate visual from BLOOM SIMPLIFY result preserving source reference
    simp = suite_client.post(
        "/api/v1/simplify/requests",
        headers=headers,
        json={
            "source_text": doc_text,
            "simplification_mode": "simple",
            "source_type": "reader_passage",
            "source_document_id": doc_id,
            "source_page_number": 1,
        },
    )
    assert simp.status_code == 201
    simp_id = simp.json()["result"]["id"]

    viz_simp = suite_client.post(
        "/api/v1/visual/generate",
        headers=headers,
        json={
            "source_type": "simplify_result",
            "source_result_id": simp_id,
            "diagram_type": "concept_map",
        },
    )
    assert viz_simp.status_code == 201
    assert viz_simp.json()["source_result_id"] == simp_id
