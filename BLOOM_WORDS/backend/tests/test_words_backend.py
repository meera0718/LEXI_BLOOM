"""Backend unit, API, syllable analysis, flashcard scheduling, and security tests for BLOOM_WORDS."""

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
import BLOOM_READER.backend.models  # noqa: F401
import BLOOM_SIMPLIFY.backend.models  # noqa: F401
import BLOOM_WORDS.backend.models  # noqa: F401
from BLOOM_WORDS.backend.dependencies import get_words_ai_provider
from BLOOM_WORDS.backend.utils.syllables import analyze_syllables


class ControlledWordsAIProvider(BaseAIProvider):
    provider_name = "controlled-words-ai"

    def is_configured(self) -> bool:
        return True

    def generate(self, request: AIRequest) -> AIResponse:
        payload = {
            "part_of_speech": "noun",
            "simple_definition": "The process plants use to make food from sunlight.",
            "detailed_definition": "A biochemical process in plant chloroplasts converting light energy, water, and carbon dioxide into glucose and oxygen.",
            "context_meaning": "In this sentence, photosynthesis names the energy-making reaction occurring inside green leaves.",
            "context_why_used": "It summarizes how plants produce sugar for growth.",
            "simpler_sentence": "Plants use sunlight inside green leaves to make sugar food.",
            "has_multiple_meanings": False,
            "alternative_meanings": [],
            "example_simple": "Green plants rely on photosynthesis to grow.",
            "example_everyday": "Sunny windows help houseplants carry out photosynthesis.",
            "example_context": "During photosynthesis, leaves capture sunlight to build sugar.",
            "pronunciation_guide": "foh-toh-SIN-thuh-sis",
            "root_word": "synth (put together)",
            "prefix": "photo- (light)",
            "suffix": "-sis (process)",
            "related_forms": ["photosynthetic", "photosynthesize"],
            "inflections": [],
            "synonyms": ["carbon fixation"],
            "antonyms": ["cellular respiration (reverse energy release)"],
            "memory_aid": "Photo means light, synthesis means putting together with light.",
            "word_association": "Sun + Leaf Kitchen",
            "common_usage_mistakes": "Do not confuse photosynthesis with respiration.",
            "related_vocabulary": ["chlorophyll", "chloroplast", "glucose"],
            "category": "science",
            "difficulty_level": "intermediate",
        }
        return AIResponse(
            raw_text=json.dumps(payload),
            metadata=AIProviderMetadata(
                provider=self.provider_name, model="words-test", latency_ms=18.0
            ),
        )


@pytest.fixture()
def words_ctx(tmp_path: Path) -> Generator[dict, None, None]:
    get_settings.cache_clear()
    upload_rate_limiter.reset()
    engine = build_engine(f"sqlite:///{tmp_path / 'words_test.db'}")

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
    app.dependency_overrides[get_words_ai_provider] = lambda: ControlledWordsAIProvider()

    with TestingSession() as db:
        u1 = User(
            id=uuid4(),
            email="words1@example.com",
            password_hash=hash_password("WordsPass123!"),
        )
        u2 = User(
            id=uuid4(),
            email="words2@example.com",
            password_hash=hash_password("WordsPass123!"),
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


def test_syllable_analysis_marks_approximation_and_language_limits() -> None:
    en = analyze_syllables("photosynthesis", language="English")
    assert en["syllable_count"] == 5
    assert en["is_approximation"] is True
    assert "pho" in en["syllables"]

    es = analyze_syllables("fotosintesis", language="Spanish")
    assert es["is_approximation"] is True
    assert es["method"] == "whitespace_token_fallback"


def test_unconfigured_ai_returns_503_honestly(words_ctx: dict) -> None:
    words_ctx["app"].dependency_overrides[get_words_ai_provider] = lambda: UnconfiguredAIProvider()
    res = words_ctx["client"].post(
        "/api/v1/words/explore",
        headers=words_ctx["h1"],
        json={"word": "photosynthesis"},
    )
    assert res.status_code == 503
    assert res.json()["error_code"] == "AI_PROVIDER_NOT_CONFIGURED"


def test_explore_save_collections_flashcards_reviews_statistics_and_ownership(
    words_ctx: dict,
) -> None:
    client: TestClient = words_ctx["client"]
    h1 = words_ctx["h1"]
    h2 = words_ctx["h2"]

    # 1. Contextual word exploration (does NOT invent IPA or fake audio)
    context_sentence = "Leaves perform photosynthesis when exposed to bright sunlight."
    exp_res = client.post(
        "/api/v1/words/explore",
        headers=h1,
        json={
            "word": "photosynthesis",
            "context_sentence": context_sentence,
            "source_type": "manual",
            "save_to_bank": False,
        },
    )
    assert exp_res.status_code == 201
    entry = exp_res.json()
    entry_id = entry["id"]
    assert entry["context_sentence"] == context_sentence
    assert entry["syllable_breakdown"]["is_approximation"] is True
    assert entry["pronunciation_metadata"]["phonetic_transcription"] is None
    assert entry["pronunciation_metadata"]["audio_available"] is False
    assert entry["pronunciation_metadata"]["tts_provider"] == "bloom_voice_client_tts"

    # 2. Save entry, update notes & difficulty flag
    save_res = client.post(
        f"/api/v1/words/entries/{entry_id}/save",
        headers=h1,
        json={"is_saved": True},
    )
    assert save_res.status_code == 200
    assert save_res.json()["is_saved"] is True

    patch_res = client.patch(
        f"/api/v1/words/entries/{entry_id}",
        headers=h1,
        json={"personal_notes": "Remember photo = light", "is_difficult": True},
    )
    assert patch_res.status_code == 200
    assert patch_res.json()["personal_notes"] == "Remember photo = light"
    assert patch_res.json()["is_difficult"] is True

    # 3. Create manual entry + collection + attach entry
    manual_res = client.post(
        "/api/v1/words/entries",
        headers=h1,
        json={
            "word": "chloroplast",
            "simple_definition": "A part inside plant cells where photosynthesis occurs.",
            "category": "science",
            "is_saved": True,
        },
    )
    assert manual_res.status_code == 201
    manual_id = manual_res.json()["id"]

    col_res = client.post(
        "/api/v1/words/collections",
        headers=h1,
        json={"name": "Plant Biology", "description": "Core plant terms"},
    )
    assert col_res.status_code == 201
    col_id = col_res.json()["id"]

    attach_res = client.post(
        f"/api/v1/words/collections/{col_id}/entries",
        headers=h1,
        json={"entry_id": entry_id},
    )
    assert attach_res.status_code == 200
    assert attach_res.json()["entry_count"] == 1

    # 4. Ownership enforcement
    assert client.get("/api/v1/words/entries").status_code == 401
    assert client.get(f"/api/v1/words/entries/{entry_id}", headers=h2).status_code == 403
    assert (
        client.post(
            f"/api/v1/words/collections/{col_id}/entries",
            headers=h2,
            json={"entry_id": entry_id},
        ).status_code
        == 403
    )

    # 5. Flashcard deck & review scheduling
    deck_res = client.get("/api/v1/words/flashcards", headers=h1)
    assert deck_res.status_code == 200
    assert deck_res.json()["total_cards"] == 2

    sess_res = client.post(
        "/api/v1/words/flashcards/sessions",
        headers=h1,
        json={"title": "Biology Deck", "only_saved": True},
    )
    assert sess_res.status_code == 201
    sess_id = sess_res.json()["id"]
    assert client.get(f"/api/v1/words/flashcards/sessions/{sess_id}", headers=h2).status_code == 403

    rev1 = client.post(
        f"/api/v1/words/flashcards/sessions/{sess_id}/review",
        headers=h1,
        json={"entry_id": entry_id, "outcome": "known"},
    )
    assert rev1.status_code == 200
    assert rev1.json()["review"]["new_status"] == "learning"
    assert rev1.json()["review"]["scheduled_interval_days"] == 1

    rev2 = client.post(
        f"/api/v1/words/flashcards/sessions/{sess_id}/review",
        headers=h1,
        json={"entry_id": manual_id, "outcome": "needs_practice"},
    )
    assert rev2.status_code == 200
    assert rev2.json()["session"]["status"] == "completed"
    assert rev2.json()["review"]["new_status"] == "needs_practice"

    # 6. Real database statistics & preferences
    stats = client.get("/api/v1/words/statistics", headers=h1).json()
    assert stats["total_saved"] == 2
    assert stats["total_reviews_completed"] == 2
    assert stats["accuracy_percentage"] == 50.0
    assert stats["total_collections"] == 1

    pref = client.put(
        "/api/v1/words/preferences",
        headers=h1,
        json={"speech_rate": 0.85, "daily_review_goal": 15},
    )
    assert pref.status_code == 200
    assert pref.json()["daily_review_goal"] == 15

    # Search works ("photo" appears in photosynthesis and chloroplast's definition; "photosynthesis" matches both? Let's filter specifically!)
    search = client.get("/api/v1/words/search?q=chloro", headers=h1)
    assert search.status_code == 200
    assert search.json()["pagination"]["total_items"] == 1


def test_irregular_syllables_and_stress() -> None:
    beautiful = analyze_syllables("beautiful")
    assert beautiful["syllables"] == ["beau", "ti", "ful"]
    assert beautiful["syllable_count"] == 3
    assert beautiful["segmented_display"] == "beau · ti · ful"
    assert beautiful["stressed_syllable"] == "beau"
    assert beautiful["stressed_index"] == 0

    colonel = analyze_syllables("colonel")
    assert colonel["syllable_count"] == 2
    assert colonel["segmented_display"] == "colo · nel"

    wednesday = analyze_syllables("Wednesday")
    assert wednesday["syllable_count"] == 2
    assert wednesday["segmented_display"] == "wednes · day"


def test_words_gemini_normalization_retry_and_failure_recovery(
    words_ctx: dict,
) -> None:
    app = words_ctx["app"]
    client = words_ctx["client"]
    h1 = words_ctx["h1"]

    class QuirkyAndRetryProvider(BaseAIProvider):
        provider_name = "gemini"

        def __init__(self) -> None:
            self.calls = 0

        def is_configured(self) -> bool:
            return True

        def generate(self, request: AIRequest) -> AIResponse:
            self.calls += 1
            if self.calls == 1:
                # Simulate truncated/malformed first attempt to verify automatic retry
                return AIResponse(
                    raw_text='{"simple_definition": "Incomplete json',
                    metadata=AIProviderMetadata(
                        provider=self.provider_name,
                        model="gemini-3.5-flash-lite",
                        latency_ms=12.0,
                    ),
                )
            # Simulate real Gemini quirk: nested word_forms & list word_association
            payload = {
                "simple_definition": "Very pleasing to look at, listen to, or experience.",
                "detailed_definition": "Having qualities of beauty that delight the senses or mind.",
                "context_meaning": "Describes something full of loveliness.",
                "context_why_used": "Highlights strong visual appeal.",
                "simpler_sentence": "The garden looks very lovely today.",
                "has_multiple_meanings": False,
                "alternative_meanings": [],
                "example_simple": "She painted a beautiful flower.",
                "example_everyday": "It was a beautiful morning for a walk.",
                "example_context": "We saw a beautiful sunset by the lake.",
                "pronunciation_guide": "BYOO-tih-ful",
                "syllables": ["beau", "ti", "ful"],
                "stressed_syllable": "beau",
                "word_forms": {
                    "root_word": "beauty",
                    "prefix": None,
                    "suffix": "-ful",
                    "related_forms": ["beautify", "beautifully"],
                    "inflections": [],
                    "synonyms": ["lovely", "pretty"],
                    "antonyms": ["ugly"],
                },
                "memory_aid": "Beauty + full = full of beauty.",
                "word_association": ["sunrise", "flower garden"],
                "common_usage_mistakes": None,
                "related_vocabulary": ["lovely", "charming"],
                "category": "descriptive",
                "difficulty_level": "beginner",
            }
            return AIResponse(
                raw_text=json.dumps(payload),
                metadata=AIProviderMetadata(
                    provider=self.provider_name,
                    model="gemini-3.5-flash-lite",
                    latency_ms=25.0,
                ),
            )

    quirky_provider = QuirkyAndRetryProvider()
    app.dependency_overrides[get_words_ai_provider] = lambda: quirky_provider

    res = client.post(
        "/api/v1/words/explore",
        headers=h1,
        json={"word": "beautiful", "language": "English"},
    )
    assert res.status_code == 201, res.text
    body = res.json()
    assert quirky_provider.calls == 2
    assert body["syllable_breakdown"]["syllables"] == ["beau", "ti", "ful"]
    assert body["syllable_breakdown"]["syllable_count"] == 3
    assert body["syllable_breakdown"]["stressed_syllable"] == "beau"
    assert body["word_forms"]["synonyms"] == ["lovely", "pretty"]
    assert body["learning_tips"]["word_association"] == "sunrise, flower garden"

    # Re-creating manual entry with same word updates existing instead of duplicating
    dup_manual = client.post(
        "/api/v1/words/entries",
        headers=h1,
        json={
            "word": "beautiful",
            "simple_definition": "Pleasing to look at.",
            "is_saved": True,
        },
    )
    assert dup_manual.status_code == 201
    assert dup_manual.json()["id"] == body["id"]

    # Unrecoverable malformed provider still returns clean 502 error without crashing
    class AlwaysBrokenProvider(BaseAIProvider):
        provider_name = "gemini"

        def is_configured(self) -> bool:
            return True

        def generate(self, request: AIRequest) -> AIResponse:
            return AIResponse(
                raw_text="not json at all",
                metadata=AIProviderMetadata(
                    provider=self.provider_name,
                    model="gemini-3.5-flash-lite",
                    latency_ms=5.0,
                ),
            )

    app.dependency_overrides[get_words_ai_provider] = lambda: AlwaysBrokenProvider()
    fail_res = client.post(
        "/api/v1/words/explore",
        headers=h1,
        json={"word": "ephemeral", "language": "English"},
    )
    assert fail_res.status_code == 502
    fail_body = fail_res.json()
    msg = (fail_body.get("message") or fail_body.get("detail") or "").lower()
    assert "schema" in msg or "response" in msg or "valid" in msg
