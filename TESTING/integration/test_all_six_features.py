"""End-to-end 6-feature workflow verification across READER, SIMPLIFY, VOICE, QUIZ, WORDS, and VISUAL."""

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
def all_six_client(tmp_path: Path) -> Generator[TestClient, None, None]:
    get_settings.cache_clear()
    upload_rate_limiter.reset()
    engine = build_engine(f"sqlite:///{tmp_path / 'six_features.db'}")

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
    app.dependency_overrides[get_storage_adapter] = lambda: storage
    app.dependency_overrides[get_ocr_provider] = lambda: ControlledTestOCRProvider()
    app.dependency_overrides[get_ai_provider_dep] = lambda: ControlledTestAIProvider()
    app.dependency_overrides[get_visual_ai_provider] = lambda: ControlledVisualAIProvider()
    app.dependency_overrides[get_quiz_ai_provider] = lambda: ControlledQuizAIProvider()
    app.dependency_overrides[get_words_ai_provider] = lambda: ControlledWordsAIProvider()

    with TestClient(app) as tc:
        yield tc
    app.dependency_overrides.clear()
    engine.dispose()


def test_complete_six_feature_learning_workflow(all_six_client: TestClient) -> None:
    # 1. Authenticate student
    reg = all_six_client.post(
        "/api/v1/auth/register",
        json={"email": "sixfeatures@lexibloom.test", "password": "StrongPassword123!"},
    )
    assert reg.status_code == 201
    token = reg.json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}

    # 2. Upload document in BLOOM READER and retrieve extracted text
    pdf_bytes = make_text_pdf(
        [
            (
                "Photosynthesis converts sunlight into chemical energy inside plant chloroplasts. "
                "Chlorophyll captures light and releases oxygen gas."
            )
        ]
    )
    upload = all_six_client.post(
        "/api/v1/reader/documents",
        headers=headers,
        files={"file": ("plant_lesson.pdf", pdf_bytes, "application/pdf")},
    )
    assert upload.status_code == 201
    doc_id = upload.json()["document"]["id"]
    content_res = all_six_client.get(
        f"/api/v1/reader/documents/{doc_id}/content", headers=headers
    )
    assert content_res.status_code == 200
    extracted = content_res.json()["extracted_text"]
    assert "Photosynthesis" in extracted

    # 3. Simplify extracted content in BLOOM SIMPLIFY
    simp_res = all_six_client.post(
        "/api/v1/simplify/requests",
        headers=headers,
        json={
            "source_type": "reader_passage",
            "source_document_id": doc_id,
            "source_page_number": 1,
            "source_text": extracted,
            "simplification_mode": "simple",
        },
    )
    assert simp_res.status_code == 201
    simplify_result = simp_res.json()["result"]
    simplify_result_id = simplify_result["id"]

    # 4. Create listening session in BLOOM VOICE referencing Reader document
    voice_res = all_six_client.post(
        "/api/v1/voice/sessions",
        headers=headers,
        json={
            "source_type": "reader_document",
            "source_document_id": doc_id,
            "session_title": "Plant Lesson Audio",
            "total_sentences": 2,
        },
    )
    assert voice_res.status_code == 201
    assert voice_res.json()["source_document_id"] == doc_id

    # 5. Generate quiz in BLOOM QUIZ from Reader document
    quiz_res = all_six_client.post(
        "/api/v1/quiz/generate",
        headers=headers,
        json={
            "title": "Plant Lesson Check",
            "source_type": "reader_document",
            "source_document_id": doc_id,
            "question_count": 5,
            "difficulty": "adaptive",
            "question_types": [
                "multiple_choice",
                "true_false",
                "fill_in_the_blank",
                "short_answer",
                "matching",
            ],
        },
    )
    assert quiz_res.status_code == 201
    quiz = quiz_res.json()
    quiz_id = quiz["id"]
    assert quiz["source_document_id"] == doc_id

    # 6. Complete quiz attempt cleanly
    att_res = all_six_client.post(f"/api/v1/quiz/quizzes/{quiz_id}/attempts", headers=headers)
    assert att_res.status_code == 201
    att_id = att_res.json()["id"]
    q_by_type = {q["question_type"]: q for q in quiz["questions"]}

    assert (
        all_six_client.put(
            f"/api/v1/quiz/attempts/{att_id}/responses/{q_by_type['multiple_choice']['id']}",
            headers=headers,
            json={"user_answer": "Chloroplasts"},
        ).status_code
        == 200
    )
    assert (
        all_six_client.put(
            f"/api/v1/quiz/attempts/{att_id}/responses/{q_by_type['true_false']['id']}",
            headers=headers,
            json={"user_answer": "True"},
        ).status_code
        == 200
    )
    assert (
        all_six_client.put(
            f"/api/v1/quiz/attempts/{att_id}/responses/{q_by_type['fill_in_the_blank']['id']}",
            headers=headers,
            json={"user_answer": "chlorophyll"},
        ).status_code
        == 200
    )
    assert (
        all_six_client.put(
            f"/api/v1/quiz/attempts/{att_id}/responses/{q_by_type['short_answer']['id']}",
            headers=headers,
            json={"user_answer": "Plants convert sunlight into glucose."},
        ).status_code
        == 200
    )
    assert (
        all_six_client.put(
            f"/api/v1/quiz/attempts/{att_id}/responses/{q_by_type['matching']['id']}",
            headers=headers,
            json={
                "user_answer": {
                    "Sunlight": "Energy source",
                    "Chloroplast": "Cell site of reaction",
                }
            },
        ).status_code
        == 200
    )

    submit_res = all_six_client.post(
        f"/api/v1/quiz/attempts/{att_id}/submit", headers=headers
    )
    assert submit_res.status_code == 200
    assert submit_res.json()["percentage"] == 100.0

    # 7. Select unfamiliar word from quiz/reader & explore in BLOOM WORDS
    explore_res = all_six_client.post(
        "/api/v1/words/explore",
        headers=headers,
        json={
            "word": "photosynthesis",
            "context_sentence": "Photosynthesis converts sunlight into chemical energy inside plant chloroplasts.",
            "source_type": "quiz",
            "source_document_id": doc_id,
            "source_quiz_id": quiz_id,
            "save_to_bank": True,
        },
    )
    assert explore_res.status_code == 201
    word_entry = explore_res.json()
    word_id = word_entry["id"]
    assert word_entry["source_quiz_id"] == quiz_id
    assert word_entry["source_document_id"] == doc_id
    assert word_entry["syllable_breakdown"]["syllable_count"] == 5
    # Verify honest Voice TTS metadata linkage
    assert word_entry["pronunciation_metadata"]["tts_provider"] == "bloom_voice_client_tts"

    # 8. Practice word in BLOOM WORDS flashcard session & submit review
    fc_sess = all_six_client.post(
        "/api/v1/words/flashcards/sessions",
        headers=headers,
        json={"title": "Plant Review", "only_saved": True},
    )
    assert fc_sess.status_code == 201
    sess_id = fc_sess.json()["id"]
    fc_rev = all_six_client.post(
        f"/api/v1/words/flashcards/sessions/{sess_id}/review",
        headers=headers,
        json={"entry_id": word_id, "outcome": "known"},
    )
    assert fc_rev.status_code == 200
    assert fc_rev.json()["session"]["status"] == "completed"
    assert fc_rev.json()["review"]["new_status"] == "learning"

    # 9. Visualize revision concepts in BLOOM VISUAL preserving Simplify source link
    vis_res = all_six_client.post(
        "/api/v1/visual/generate",
        headers=headers,
        json={
            "source_type": "simplify_result",
            "source_result_id": simplify_result_id,
            "source_document_id": doc_id,
            "title": "Plant Lesson Map",
            "diagram_type": "mind_map",
            "source_text": simplify_result["simplified_text"],
        },
    )
    assert vis_res.status_code == 201
    assert vis_res.json()["source_document_id"] == doc_id
    assert vis_res.json()["source_result_id"] == simplify_result_id

    # 10. Health endpoint verifies all 6 active features registered
    health = all_six_client.get("/health")
    assert health.status_code == 200
    features = set(health.json()["features"].keys())
    assert {
        "bloom_reader",
        "bloom_simplify",
        "bloom_voice",
        "bloom_visual",
        "bloom_quiz",
        "bloom_words",
    }.issubset(features)
