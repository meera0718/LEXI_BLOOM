"""Backend unit, API, adaptive difficulty, evaluation, and security tests for BLOOM_QUIZ."""

from collections.abc import Generator
import json
import os
from pathlib import Path
from uuid import uuid4

os.environ.setdefault("APP_ENV", "test")
os.environ.setdefault("AUTH_SECRET_KEY", "test-only-signing-secret-key-minimum-32-bytes")

from fastapi.testclient import TestClient
import pytest
from sqlalchemy import event
from sqlalchemy.orm import Session, sessionmaker

from AI_ENGINE.adapters import UnconfiguredAIProvider
from AI_ENGINE.providers import BaseAIProvider
from AI_ENGINE.types import AIProviderMetadata, AIRequest, AIResponse
from BACKEND.app.authentication import create_access_token, hash_password
from BACKEND.app.core.config import get_settings
from BACKEND.app.core.database import Base, build_engine
from BACKEND.app.dependencies import get_db
from BACKEND.app.main import create_app
from BACKEND.app.middleware import upload_rate_limiter
from BACKEND.app.models import User
import BLOOM_QUIZ.backend.models  # noqa: F401
from BLOOM_QUIZ.backend.dependencies import get_quiz_ai_provider
from BLOOM_QUIZ.backend.exceptions import QuizStructureError
from BLOOM_QUIZ.backend.services import compute_next_adaptive_difficulty
from BLOOM_QUIZ.backend.types import AIQuizQuestionPayload, QuestionType
from BLOOM_QUIZ.backend.validators import validate_generated_questions
import BLOOM_READER.backend.models  # noqa: F401
import BLOOM_SIMPLIFY.backend.models  # noqa: F401


class ControlledQuizAIProvider(BaseAIProvider):
    provider_name = "controlled-quiz-ai"

    def __init__(self, *, invalid_quiz: bool = False) -> None:
        self._invalid_quiz = invalid_quiz

    def is_configured(self) -> bool:
        return True

    def generate(self, request: AIRequest) -> AIResponse:
        if "grading a student's short-answer response" in request.system_prompt.lower():
            eval_payload = {
                "is_correct": True,
                "awarded_score": 1.0,
                "feedback": "Captured the key concepts of light energy and sugar production.",
                "matched_concepts": ["sunlight", "glucose"],
                "missing_concepts": [],
            }
            return AIResponse(
                raw_text=json.dumps(eval_payload),
                metadata=AIProviderMetadata(
                    provider=self.provider_name, model="quiz-eval-test", latency_ms=15.0
                ),
            )

        if self._invalid_quiz:
            bad_payload = {
                "questions": [
                    {
                        "question_identifier": "q1",
                        "question_type": "multiple_choice",
                        "question_text": "Duplicate ID test?",
                        "answer_options": ["A", "B"],
                        "correct_answer": "Z",
                        "explanation": "Invalid option match.",
                        "difficulty": "easy",
                    }
                ]
            }
            return AIResponse(
                raw_text=json.dumps(bad_payload),
                metadata=AIProviderMetadata(
                    provider=self.provider_name, model="quiz-test", latency_ms=10.0
                ),
            )

        payload = {
            "title": "Photosynthesis Check",
            "description": "Practice quiz grounded in your source reading.",
            "questions": [
                {
                    "question_identifier": "q1",
                    "question_type": "multiple_choice",
                    "question_text": "Where does photosynthesis primarily take place inside plant cells?",
                    "answer_options": [
                        "Mitochondria",
                        "Chloroplasts",
                        "Nucleus",
                        "Vacuole",
                    ],
                    "correct_answer": "Chloroplasts",
                    "explanation": "Chloroplasts contain chlorophyll, which captures light energy.",
                    "difficulty": "easy",
                    "source_reference": "Paragraph 1",
                },
                {
                    "question_identifier": "q2",
                    "question_type": "true_false",
                    "question_text": "Plants release oxygen as a byproduct of photosynthesis.",
                    "answer_options": ["True", "False"],
                    "correct_answer": "True",
                    "explanation": "Oxygen is released when water molecules are split during light reactions.",
                    "difficulty": "easy",
                    "source_reference": "Paragraph 2",
                },
                {
                    "question_identifier": "q3",
                    "question_type": "fill_in_the_blank",
                    "question_text": "Plants use ____ to absorb light energy.",
                    "correct_answer": "chlorophyll",
                    "accepted_answers": ["chlorophyll", "green pigment chlorophyll"],
                    "explanation": "Chlorophyll absorbs red and blue wavelengths of sunlight.",
                    "difficulty": "medium",
                    "source_reference": "Paragraph 1",
                },
                {
                    "question_identifier": "q4",
                    "question_type": "short_answer",
                    "question_text": "Briefly explain what photosynthesis produces from sunlight, water, and carbon dioxide.",
                    "correct_answer": "It produces glucose (sugar) and oxygen.",
                    "accepted_answers": ["glucose and oxygen", "sugar and oxygen"],
                    "marking_criteria": {
                        "essential_concepts": ["sunlight", "glucose"],
                        "rubric": "Mention sugar/glucose production powered by sunlight.",
                    },
                    "explanation": "Plants convert light energy into glucose and release oxygen.",
                    "difficulty": "medium",
                    "source_reference": "Paragraph 2",
                },
                {
                    "question_identifier": "q5",
                    "question_type": "matching",
                    "question_text": "Match each part of photosynthesis to its role.",
                    "answer_options": {
                        "left_items": ["Sunlight", "Chloroplast"],
                        "right_items": ["Energy source", "Cell site of reaction"],
                    },
                    "correct_answer": {
                        "Sunlight": "Energy source",
                        "Chloroplast": "Cell site of reaction",
                    },
                    "explanation": "Sunlight supplies energy while chloroplasts host the reaction.",
                    "difficulty": "hard",
                    "source_reference": "Paragraph 1-2",
                },
            ],
        }
        return AIResponse(
            raw_text=json.dumps(payload),
            metadata=AIProviderMetadata(
                provider=self.provider_name, model="quiz-test", latency_ms=25.0
            ),
        )


@pytest.fixture()
def quiz_ctx(tmp_path: Path) -> Generator[dict, None, None]:
    get_settings.cache_clear()
    upload_rate_limiter.reset()
    engine = build_engine(f"sqlite:///{tmp_path / 'quiz_test.db'}")

    @event.listens_for(engine, "connect")
    def _enable_fk(dbapi_connection, _connection_record):
        cursor = dbapi_connection.cursor()
        cursor.execute("PRAGMA foreign_keys=ON")
        cursor.close()

    Base.metadata.create_all(bind=engine)
    TestingSession = sessionmaker(bind=engine, autoflush=False, autocommit=False)
    app = create_app()

    def _override_db() -> Generator[Session, None, None]:
        db = TestingSession()
        try:
            yield db
        finally:
            db.close()

    app.dependency_overrides[get_db] = _override_db
    app.dependency_overrides[get_quiz_ai_provider] = lambda: ControlledQuizAIProvider()

    with TestingSession() as db:
        u1 = User(
            id=uuid4(),
            email="quiz1@example.com",
            password_hash=hash_password("QuizPass123!"),
        )
        u2 = User(
            id=uuid4(),
            email="quiz2@example.com",
            password_hash=hash_password("QuizPass123!"),
        )
        db.add_all([u1, u2])
        db.commit()
        db.refresh(u1)
        db.refresh(u2)

    t1 = create_access_token(user_id=u1.id, email=u1.email)
    t2 = create_access_token(user_id=u2.id, email=u2.email)

    with TestClient(app) as client:
        yield {
            "app": app,
            "client": client,
            "u1": u1,
            "u2": u2,
            "h1": {"Authorization": f"Bearer {t1}"},
            "h2": {"Authorization": f"Bearer {t2}"},
        }

    app.dependency_overrides.clear()
    engine.dispose()


def test_adaptive_difficulty_helper_bounds_and_transitions() -> None:
    assert compute_next_adaptive_difficulty(current_difficulty="easy", recent_outcomes=[True]) == "easy"
    assert compute_next_adaptive_difficulty(current_difficulty="easy", recent_outcomes=[True, True]) == "medium"
    assert compute_next_adaptive_difficulty(current_difficulty="hard", recent_outcomes=[True, True]) == "hard"
    assert compute_next_adaptive_difficulty(current_difficulty="medium", recent_outcomes=[False, False]) == "easy"
    assert compute_next_adaptive_difficulty(current_difficulty="easy", recent_outcomes=[False, False]) == "easy"


def test_validator_rejects_malformed_questions() -> None:
    bad_mcq = AIQuizQuestionPayload(
        question_identifier="q1",
        question_type=QuestionType.MULTIPLE_CHOICE,
        question_text="Broken MCQ?",
        answer_options=["Alpha", "Beta"],
        correct_answer="Gamma",
        explanation="Does not match options.",
        difficulty="easy",
    )
    with pytest.raises(QuizStructureError):
        validate_generated_questions(
            questions=[bad_mcq],
            expected_count=1,
            allowed_types={QuestionType.MULTIPLE_CHOICE},
        )


def test_unconfigured_ai_provider_returns_503(quiz_ctx: dict) -> None:
    quiz_ctx["app"].dependency_overrides[get_quiz_ai_provider] = lambda: UnconfiguredAIProvider()
    res = quiz_ctx["client"].post(
        "/api/v1/quiz/generate",
        headers=quiz_ctx["h1"],
        json={
            "source_type": "text",
            "source_text": "Photosynthesis lets plants turn sunlight and water into glucose.",
            "question_count": 3,
            "difficulty": "medium",
            "question_types": ["multiple_choice"],
        },
    )
    assert res.status_code == 503
    assert res.json()["error_code"] == "AI_PROVIDER_NOT_CONFIGURED"


def test_end_to_end_quiz_generation_hides_answers_saves_resumes_scores_and_history(
    quiz_ctx: dict,
) -> None:
    client: TestClient = quiz_ctx["client"]
    h1 = quiz_ctx["h1"]
    h2 = quiz_ctx["h2"]

    # 1. Generate quiz with all 5 question types
    gen_res = client.post(
        "/api/v1/quiz/generate",
        headers=h1,
        json={
            "title": "Biology Revision",
            "source_type": "text",
            "source_text": (
                "Photosynthesis happens inside chloroplasts using chlorophyll, sunlight, water, "
                "and carbon dioxide to produce glucose and release oxygen."
            ),
            "question_count": 5,
            "difficulty": "adaptive",
            "question_types": [
                "multiple_choice",
                "true_false",
                "fill_in_the_blank",
                "short_answer",
                "matching",
            ],
            "show_explanations_mode": "after_each",
            "read_aloud_enabled": True,
        },
    )
    assert gen_res.status_code == 201
    quiz = gen_res.json()
    quiz_id = quiz["id"]
    assert quiz["question_count"] == 5
    # Verify learner response hides correct answers & explanations prior to submission
    for q in quiz["questions"]:
        assert "correct_answer" not in q
        assert "accepted_answers" not in q
        assert "explanation" not in q

    # 2. Ownership enforcement
    assert client.get("/api/v1/quiz/quizzes").status_code == 401
    assert client.get(f"/api/v1/quiz/quizzes/{quiz_id}", headers=h2).status_code == 403

    # 3. Start attempt
    att_res = client.post(f"/api/v1/quiz/quizzes/{quiz_id}/attempts", headers=h1)
    assert att_res.status_code == 201
    attempt = att_res.json()
    attempt_id = attempt["id"]
    assert attempt["status"] == "in_progress"
    assert attempt["current_adaptive_difficulty"] == "medium"

    # Results cannot be viewed prior to submission
    early_results = client.get(f"/api/v1/quiz/attempts/{attempt_id}/results", headers=h1)
    assert early_results.status_code == 409

    questions_by_type = {q["question_type"]: q for q in quiz["questions"]}

    # 4. Submit responses incrementally (1 MCQ correct, 2 TF correct -> adaptive steps up to hard!)
    r1 = client.put(
        f"/api/v1/quiz/attempts/{attempt_id}/responses/{questions_by_type['multiple_choice']['id']}",
        headers=h1,
        json={"user_answer": "Chloroplasts", "current_question_index": 1},
    )
    assert r1.status_code == 200
    assert r1.json()["immediate_feedback"]["is_correct"] is True

    r2 = client.put(
        f"/api/v1/quiz/attempts/{attempt_id}/responses/{questions_by_type['true_false']['id']}",
        headers=h1,
        json={"user_answer": "True", "current_question_index": 2},
    )
    assert r2.status_code == 200
    assert r2.json()["immediate_feedback"]["is_correct"] is True

    # Resume unfinished attempt and verify adaptive difficulty progressed + state persisted
    resumed = client.post(f"/api/v1/quiz/attempts/{attempt_id}/resume", headers=h1)
    assert resumed.status_code == 200
    assert resumed.json()["current_adaptive_difficulty"] == "hard"
    assert resumed.json()["current_question_index"] == 2

    # Answer fill_in_the_blank (case-insensitive) + short_answer (AI eval) + matching
    r3 = client.put(
        f"/api/v1/quiz/attempts/{attempt_id}/responses/{questions_by_type['fill_in_the_blank']['id']}",
        headers=h1,
        json={"user_answer": "CHLOROPHYLL", "marked_for_review": True},
    )
    assert r3.status_code == 200
    assert r3.json()["immediate_feedback"]["is_correct"] is True

    r4 = client.put(
        f"/api/v1/quiz/attempts/{attempt_id}/responses/{questions_by_type['short_answer']['id']}",
        headers=h1,
        json={"user_answer": "Plants convert sunlight into glucose sugar and release oxygen."},
    )
    assert r4.status_code == 200
    assert r4.json()["immediate_feedback"]["is_correct"] is True
    assert r4.json()["immediate_feedback"]["awarded_score"] == 1.0

    r5 = client.put(
        f"/api/v1/quiz/attempts/{attempt_id}/responses/{questions_by_type['matching']['id']}",
        headers=h1,
        json={
            "user_answer": {
                "Sunlight": "Energy source",
                "Chloroplast": "Cell site of reaction",
            }
        },
    )
    assert r5.status_code == 200
    assert r5.json()["immediate_feedback"]["is_correct"] is True

    # 5. Final submit & check results
    sub_res = client.post(f"/api/v1/quiz/attempts/{attempt_id}/submit", headers=h1)
    assert sub_res.status_code == 200
    results = sub_res.json()
    assert results["status"] == "completed"
    assert results["correct_count"] == 5
    assert results["percentage"] == 100.0
    assert len(results["question_results"]) == 5
    assert all("correct_answer" in q and q["explanation"] for q in results["question_results"])

    # Resubmitting is idempotent (200), while resuming completed attempt raises 409
    assert client.post(f"/api/v1/quiz/attempts/{attempt_id}/submit", headers=h1).status_code == 200
    assert client.post(f"/api/v1/quiz/attempts/{attempt_id}/resume", headers=h1).status_code == 409

    # 6. History & Preferences
    hist = client.get("/api/v1/quiz/history", headers=h1)
    assert hist.status_code == 200
    assert hist.json()["completed_attempts"] == 1
    assert hist.json()["average_percentage"] == 100.0

    pref_put = client.put(
        "/api/v1/quiz/preferences",
        headers=h1,
        json={"default_difficulty": "easy", "read_aloud_enabled": True, "font_size": 21},
    )
    assert pref_put.status_code == 200
    assert pref_put.json()["font_size"] == 21
    assert client.get("/api/v1/quiz/preferences", headers=h1).json()["default_difficulty"] == "easy"

    # Delete quiz
    assert client.delete(f"/api/v1/quiz/quizzes/{quiz_id}", headers=h1).status_code == 200
