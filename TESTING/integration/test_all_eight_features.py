"""Comprehensive cross-feature integration tests covering all 8 implemented LEXI BLOOM features."""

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
import BLOOM_LENS.backend.models  # noqa: F401
from BLOOM_LENS.backend.dependencies import (
    get_lens_ai_provider,
    get_lens_db_session_factory,
)
from BLOOM_LENS.backend.tests.test_lens_backend import ControlledLensAIProvider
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


@pytest.fixture()
def eight_client(tmp_path: Path) -> Generator[TestClient, None, None]:
    get_settings.cache_clear()
    upload_rate_limiter.reset()
    engine = build_engine(f"sqlite:///{tmp_path / 'eight_features.db'}")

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

    with TestClient(app) as tc:
        yield tc
    app.dependency_overrides.clear()
    engine.dispose()


def test_all_eight_features_and_ten_cross_integrations(eight_client: TestClient) -> None:
    reg = eight_client.post(
        "/api/v1/auth/register",
        json={"email": "ecosystem@lexibloom.test", "password": "StrongPassword123!"},
    )
    assert reg.status_code == 201
    headers = {"Authorization": f"Bearer {reg.json()['access_token']}"}

    # Upload document in READER
    pdf = make_text_pdf(
        [
            "Page 1: Photosynthesis turns sunlight and carbon dioxide into glucose inside chloroplasts while releasing 6 oxygen molecules."
        ]
    )
    up = eight_client.post(
        "/api/v1/reader/documents",
        headers=headers,
        files={"file": ("ecosystem_bio.pdf", pdf, "application/pdf")},
    )
    assert up.status_code == 201
    doc_id = up.json()["document"]["id"]

    # 1. Reader page -> Notes
    note_from_reader = eight_client.post(
        "/api/v1/notes/generate",
        headers=headers,
        json={
            "source_type": "reader_page",
            "source_id": doc_id,
            "source_page_number": 1,
            "generation_mode": "cornell",
        },
    )
    assert note_from_reader.status_code == 201
    assert note_from_reader.json()["note"]["sources"][0]["source_id"] == doc_id

    # 2. Simplify -> Notes
    simp = eight_client.post(
        "/api/v1/simplify/requests",
        headers=headers,
        json={
            "source_type": "reader_passage",
            "source_document_id": doc_id,
            "source_page_number": 1,
            "source_text": "Photosynthesis converts solar energy into glucose sugar.",
            "simplification_mode": "simple",
        },
    )
    assert simp.status_code == 201
    simp_id = simp.json()["result"]["id"]

    note_from_simp = eight_client.post(
        "/api/v1/notes/generate",
        headers=headers,
        json={
            "source_type": "simplify_result",
            "source_id": simp_id,
            "generation_mode": "revision",
        },
    )
    assert note_from_simp.status_code == 201
    assert note_from_simp.json()["note"]["sources"][0]["source_id"] == simp_id

    # 3-9. Reader document -> Lens orchestrating Simplify, Voice, Visual, Quiz, Words, Flashcards, Notes
    lens_doc = eight_client.post(
        "/api/v1/lens/jobs",
        headers=headers,
        json={
            "source_type": "reader_document",
            "source_id": doc_id,
            "page_number": 1,
            "transformations": [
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
    assert lens_doc.status_code == 201, lens_doc.text
    job = lens_doc.json()
    assert job["status"] == "completed"
    features_created = {r["result_metadata"]["feature"] for r in job["results"]}
    assert {
        "BLOOM_SIMPLIFY",
        "BLOOM_VOICE",
        "BLOOM_VISUAL",
        "BLOOM_QUIZ",
        "BLOOM_WORDS",
        "BLOOM_NOTES",
    }.issubset(features_created)

    # 10. Notes content -> Lens
    user_note = eight_client.post(
        "/api/v1/notes",
        headers=headers,
        json={
            "title": "My Photosynthesis Notes",
            "content": "<p>Chloroplasts convert light energy into stored sugar molecules.</p>",
        },
    ).json()
    lens_from_note = eight_client.post(
        "/api/v1/lens/jobs",
        headers=headers,
        json={
            "source_type": "note",
            "source_id": user_note["id"],
            "transformations": ["learning_summary", "visual_mind_map"],
            "auto_start": True,
        },
    )
    assert lens_from_note.status_code == 201
    assert lens_from_note.json()["status"] == "completed"
    assert lens_from_note.json()["source_id"] == user_note["id"]

    # OpenAPI schema & all 8 feature health probes
    openapi = eight_client.get("/api/v1/openapi.json")
    assert openapi.status_code == 200
    paths = openapi.json()["paths"]
    assert "/api/v1/notes" in paths
    assert "/api/v1/lens/jobs" in paths

    health = eight_client.get("/health")
    assert health.status_code == 200
    assert {
        "bloom_reader",
        "bloom_simplify",
        "bloom_voice",
        "bloom_visual",
        "bloom_quiz",
        "bloom_words",
        "bloom_notes",
        "bloom_lens",
    }.issubset(set(health.json()["features"].keys()))
