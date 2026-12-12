"""Comprehensive backend unit, API, security, and integration tests for BLOOM_CONNECT."""

from collections.abc import Generator
import os
from pathlib import Path
from uuid import UUID

os.environ.setdefault("APP_ENV", "test")
os.environ.setdefault("AUTH_SECRET_KEY", "test-only-signing-secret-key-minimum-32-bytes")

from fastapi.testclient import TestClient
import pytest
from sqlalchemy import event, select
from sqlalchemy.orm import Session, sessionmaker

from BACKEND.app.core.config import get_settings
from BACKEND.app.core.database import Base, build_engine
from BACKEND.app.dependencies import get_db, get_storage_adapter
from BACKEND.app.main import create_app
from BACKEND.app.middleware import upload_rate_limiter
import BLOOM_CONNECT.backend.models  # noqa: F401
from BLOOM_CONNECT.backend.models import ConnectSession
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
from BLOOM_READER.backend.tests.conftest import ControlledTestOCRProvider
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
def connect_client(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> Generator[dict[str, object], None, None]:
    monkeypatch.setenv("APP_ENV", "test")
    get_settings.cache_clear()
    upload_rate_limiter.reset()

    db_path = tmp_path / "connect_test.db"
    engine = build_engine(f"sqlite:///{db_path}")

    @event.listens_for(engine, "connect")
    def _fk(conn, _rec):
        cur = conn.cursor()
        cur.execute("PRAGMA foreign_keys=ON")
        cur.close()

    Base.metadata.create_all(bind=engine)
    SessionLocal = sessionmaker(
        bind=engine, autocommit=False, autoflush=False, expire_on_commit=False
    )
    storage = LocalPrivateStorageAdapter(
        root_dir=tmp_path / "private_storage",
        temp_dir=tmp_path / "temp",
    )
    app = create_app()

    def override_db() -> Generator[Session, None, None]:
        db = SessionLocal()
        try:
            yield db
        finally:
            db.close()

    app.dependency_overrides[get_db] = override_db
    app.dependency_overrides[get_db_session_factory] = lambda: SessionLocal
    app.dependency_overrides[get_simplify_db_session_factory] = lambda: SessionLocal
    app.dependency_overrides[get_lens_db_session_factory] = lambda: SessionLocal
    app.dependency_overrides[get_storage_adapter] = lambda: storage
    app.dependency_overrides[get_ocr_provider] = lambda: ControlledTestOCRProvider()
    app.dependency_overrides[get_ai_provider_dep] = lambda: ControlledTestAIProvider()
    app.dependency_overrides[get_visual_ai_provider] = lambda: ControlledVisualAIProvider()
    app.dependency_overrides[get_quiz_ai_provider] = lambda: ControlledQuizAIProvider()
    app.dependency_overrides[get_words_ai_provider] = lambda: ControlledWordsAIProvider()
    app.dependency_overrides[get_notes_ai_provider] = lambda: ControlledNotesAIProvider()
    app.dependency_overrides[get_lens_ai_provider] = lambda: ControlledLensAIProvider()

    try:
        with TestClient(app) as client:
            yield {"client": client, "session_factory": SessionLocal}
    finally:
        app.dependency_overrides.clear()
        engine.dispose()


def _register_headers(client: TestClient, email: str) -> tuple[dict[str, str], str]:
    resp = client.post(
        "/api/v1/auth/register",
        json={"email": email, "password": "StrongPassword123!"},
    )
    assert resp.status_code == 201, resp.text
    data = resp.json()
    return {"Authorization": f"Bearer {data['access_token']}"}, data["user"]["id"]


def test_connect_auth_sessions_refresh_logout_and_cors(
    connect_client: dict[str, object],
) -> None:
    client: TestClient = connect_client["client"]  # type: ignore[assignment]
    session_factory = connect_client["session_factory"]  # type: ignore[assignment]

    health = client.get("/health")
    assert health.status_code == 200
    assert "bloom_connect" in health.json()["features"]

    caps = client.get("/api/v1/connect/capabilities")
    assert caps.status_code == 200
    assert caps.json()["min_chrome_version"] == "114"

    # CORS check: allow valid unpacked Chrome extension origin, reject arbitrary external origin
    valid_ext_origin = "chrome-extension://abcdefghijklmnopabcdefghijklmnop"
    preflight_ok = client.options(
        "/api/v1/connect/capabilities",
        headers={
            "Origin": valid_ext_origin,
            "Access-Control-Request-Method": "GET",
        },
    )
    assert preflight_ok.headers.get("access-control-allow-origin") == valid_ext_origin

    preflight_bad = client.options(
        "/api/v1/connect/capabilities",
        headers={
            "Origin": "https://evil.example.com",
            "Access-Control-Request-Method": "GET",
        },
    )
    assert preflight_bad.headers.get("access-control-allow-origin") is None

    # Register central account & sign into extension
    headers_a, user_a_id = _register_headers(client, "ext-student@example.com")
    headers_b, _ = _register_headers(client, "ext-other@example.com")

    login = client.post(
        "/api/v1/connect/auth/login",
        json={
            "email": "ext-student@example.com",
            "password": "StrongPassword123!",
            "device_label": "Study Chromebook",
            "extension_version": "0.1.0",
        },
    )
    assert login.status_code == 200, login.text
    login_data = login.json()
    assert login_data["user"]["id"] == user_a_id
    assert "password" not in str(login_data).lower()
    first_refresh = login_data["refresh_token"]
    session_id = login_data["session"]["id"]

    # Token exchange from already authenticated web user works too
    exchanged = client.post(
        "/api/v1/connect/auth/exchange",
        headers=headers_a,
        json={"device_label": "Web Handoff", "extension_version": "0.1.0"},
    )
    assert exchanged.status_code == 200, exchanged.text

    # Refresh token stored SHA-256 hashed only, never plaintext
    with session_factory() as db:
        row = db.scalar(select(ConnectSession).where(ConnectSession.id == UUID(session_id)))
        assert row is not None
        assert row.refresh_token_hash != first_refresh
        assert len(row.refresh_token_hash) == 64

    # Rotate refresh token
    refreshed = client.post(
        "/api/v1/connect/auth/refresh",
        json={"refresh_token": first_refresh},
    )
    assert refreshed.status_code == 200, refreshed.text
    second_refresh = refreshed.json()["refresh_token"]
    assert second_refresh != first_refresh

    # Old refresh token rejected after rotation
    replay = client.post(
        "/api/v1/connect/auth/refresh",
        json={"refresh_token": first_refresh},
    )
    assert replay.status_code == 401

    ext_headers = {"Authorization": f"Bearer {refreshed.json()['access_token']}"}
    sessions_list = client.get("/api/v1/connect/auth/session", headers=ext_headers)
    assert sessions_list.status_code == 200
    assert len(sessions_list.json()["items"]) == 2

    # User B cannot revoke User A's session
    cross_logout = client.post(
        "/api/v1/connect/auth/logout",
        headers=headers_b,
        json={"session_id": session_id},
    )
    assert cross_logout.status_code == 200

    # Session still active for User A until User A revokes it
    still_ok = client.post(
        "/api/v1/connect/auth/refresh",
        json={"refresh_token": second_refresh},
    )
    assert still_ok.status_code == 200
    third_refresh = still_ok.json()["refresh_token"]

    logout = client.post(
        "/api/v1/connect/auth/logout",
        headers=ext_headers,
        json={"session_id": session_id},
    )
    assert logout.status_code == 200

    after_logout = client.post(
        "/api/v1/connect/auth/refresh",
        json={"refresh_token": third_refresh},
    )
    assert after_logout.status_code == 401


def test_connect_preferences_reader_ingest_and_cross_feature_activity(
    connect_client: dict[str, object],
) -> None:
    client: TestClient = connect_client["client"]  # type: ignore[assignment]
    headers_a, _ = _register_headers(client, "bridge-a@example.com")
    headers_b, _ = _register_headers(client, "bridge-b@example.com")

    # 1. Preferences persistence & validation
    pref_get = client.get("/api/v1/connect/preferences", headers=headers_a)
    assert pref_get.status_code == 200
    assert pref_get.json()["theme"] == "cream"

    pref_put = client.put(
        "/api/v1/connect/preferences",
        headers=headers_a,
        json={
            "font_size": 22,
            "line_spacing": 1.8,
            "theme": "high_contrast",
            "default_simplification_mode": "very_simple",
            "preferred_speech_rate": 0.8,
            "allow_page_extraction": True,
        },
    )
    assert pref_put.status_code == 200, pref_put.text
    assert pref_put.json()["font_size"] == 22
    assert pref_put.json()["theme"] == "high_contrast"

    # Reject disallowed internal URLs on Reader webpage ingest
    bad_scheme = client.post(
        "/api/v1/connect/sources/ingest-reader",
        headers=headers_a,
        json={
            "title": "Browser Settings",
            "source_url": "chrome://settings",
            "content": "Attempted restricted internal browser URL ingestion.",
            "source_mode": "selected_text",
        },
    )
    assert bad_scheme.status_code == 422

    # 2. Real Reader webpage ingest (persisted Document owned by User A)
    passage = (
        "Photosynthesis is the natural process through which green plants capture sunlight "
        "in chlorophyll and convert water and carbon dioxide into glucose energy."
    )
    ingest = client.post(
        "/api/v1/connect/sources/ingest-reader",
        headers=headers_a,
        json={
            "title": "Photosynthesis Overview",
            "source_url": "https://en.wikipedia.org/wiki/Photosynthesis",
            "content": passage,
            "source_mode": "full_page",
        },
    )
    assert ingest.status_code == 201, ingest.text
    doc_id = ingest.json()["document"]["id"]
    assert ingest.json()["document"]["processing_metadata"]["connect_source"]["source_url"] == (
        "https://en.wikipedia.org/wiki/Photosynthesis"
    )

    # User B cannot read User A's ingested Reader document
    forbidden = client.get(
        f"/api/v1/reader/documents/{doc_id}/content",
        headers=headers_b,
    )
    assert forbidden.status_code in (403, 404)

    # 3. Real cross-feature API calls representing BLOOM CONNECT actions
    simp = client.post(
        "/api/v1/simplify/requests",
        headers=headers_a,
        json={"source_text": passage, "simplification_mode": "simple", "source_type": "text"},
    )
    assert simp.status_code == 201, simp.text

    voice = client.post(
        "/api/v1/voice/sessions",
        headers=headers_a,
        json={
            "source_type": "text",
            "session_title": "Webpage Read Aloud",
            "total_sentences": 1,
        },
    )
    assert voice.status_code == 201, voice.text

    visual = client.post(
        "/api/v1/visual/generate",
        headers=headers_a,
        json={
            "source_text": passage,
            "title": "Photosynthesis Visual",
            "diagram_type": "concept_map",
            "source_type": "text",
        },
    )
    assert visual.status_code == 201, visual.text

    quiz = client.post(
        "/api/v1/quiz/generate",
        headers=headers_a,
        json={
            "source_text": passage,
            "title": "Photosynthesis Check",
            "question_count": 5,
            "question_types": [
                "multiple_choice",
                "true_false",
                "fill_in_the_blank",
                "short_answer",
                "matching",
            ],
            "difficulty": "easy",
            "source_type": "text",
        },
    )
    assert quiz.status_code == 201, quiz.text

    words = client.post(
        "/api/v1/words/explore",
        headers=headers_a,
        json={
            "word": "photosynthesis",
            "context_sentence": passage,
            "source_type": "manual",
            "save_to_bank": True,
        },
    )
    assert words.status_code == 201, words.text

    notes = client.post(
        "/api/v1/notes/",
        headers=headers_a,
        json={
            "title": "Web Note: Photosynthesis",
            "content": f"<p>{passage}</p>",
            "content_format": "html",
            "template_type": "summary",
            "sources": [
                {
                    "source_type": "manual",
                    "source_reference": "https://en.wikipedia.org/wiki/Photosynthesis",
                }
            ],
        },
    )
    assert notes.status_code == 201, notes.text

    lens = client.post(
        "/api/v1/lens/jobs",
        headers=headers_a,
        json={
            "source_type": "webpage_text",
            "source_title": "Wikipedia · Photosynthesis",
            "source_text": passage,
            "preset": "quick_understanding",
            "selection_boundaries": {
                "source_url": "https://en.wikipedia.org/wiki/Photosynthesis"
            },
            "auto_start": True,
        },
    )
    assert lens.status_code == 201, lens.text
    assert lens.json()["status"] == "completed"

    # 4. Real aggregated recent activity across all features (isolated to User A)
    act_a = client.get("/api/v1/connect/activity?limit=20", headers=headers_a)
    assert act_a.status_code == 200, act_a.text
    features_seen = {item["feature"] for item in act_a.json()["items"]}
    assert {
        "reader",
        "simplify",
        "voice",
        "visual",
        "quiz",
        "words",
        "notes",
        "lens",
    }.issubset(features_seen)

    act_b = client.get("/api/v1/connect/activity?limit=20", headers=headers_b)
    assert act_b.status_code == 200
    assert act_b.json()["items"] == []


def test_connect_captured_sources_fetch_url_ssrf_and_library(
    connect_client: dict[str, object],
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    client: TestClient = connect_client["client"]  # type: ignore[assignment]
    headers_a, _ = _register_headers(client, "connect_lib_a@example.com")
    headers_b, _ = _register_headers(client, "connect_lib_b@example.com")

    # 1. Ingest a webpage synchronously into Reader
    ingest_resp = client.post(
        "/api/v1/connect/sources/ingest-reader",
        headers=headers_a,
        json={
            "title": "Cellular Respiration Lesson",
            "source_url": "https://en.wikipedia.org/wiki/Cellular_respiration",
            "content": (
                "Cellular respiration is the process by which cells convert glucose "
                "and oxygen into usable ATP energy for biological functions."
            ),
            "source_mode": "full_page",
            "source_type": "lms_lesson",
            "adapter_id": "lms_wikipedia_lms",
        },
    )
    assert ingest_resp.status_code == 201, ingest_resp.text
    ingest_data = ingest_resp.json()
    assert ingest_data["document"]["processing_status"] == "completed"
    assert ingest_data["document"]["id"]

    # 2. Verify captured sources listing is user-scoped
    captured_a = client.get("/api/v1/connect/sources/captured", headers=headers_a)
    assert captured_a.status_code == 200, captured_a.text
    captured_items = captured_a.json()["items"]
    assert len(captured_items) >= 1
    assert captured_items[0]["domain"] == "en.wikipedia.org"
    assert captured_items[0]["capture_status"] == "completed"
    assert "glucose" in captured_items[0]["extracted_text"]

    captured_b = client.get("/api/v1/connect/sources/captured", headers=headers_b)
    assert captured_b.status_code == 200
    assert captured_b.json()["items"] == []

    # 3. SSRF blocking on localhost/loopback/private URLs
    for blocked_url in ("http://127.0.0.1:8000/health", "http://localhost:5173/"):
        blocked_resp = client.post(
            "/api/v1/connect/sources/fetch-url",
            headers=headers_a,
            json={"url": blocked_url},
        )
        assert blocked_resp.status_code == 422, blocked_resp.text

    # 4. Safe public URL fetch succeeds with mocked HTTP response
    class _FakeHttpResponse:
        status_code = 200
        headers = {"content-type": "text/html; charset=utf-8"}
        content = (
            b"<html><head><title>Mitosis Overview</title></head>"
            b"<body><nav>Skip me</nav><main><h1>Mitosis Stages</h1>"
            b"<p>Mitosis divides a single eukaryotic cell nucleus into two identical daughter nuclei.</p>"
            b"</main><script>alert(1)</script></body></html>"
        )
        url = "https://93.184.216.34/biology/mitosis"

        def raise_for_status(self) -> None:
            return None

    with monkeypatch.context() as m:
        m.setattr("socket.getaddrinfo", lambda *a, **kw: [(2, 1, 6, "", ("93.184.216.34", 443))])
        m.setattr("httpx.Client.get", lambda self, url: _FakeHttpResponse())
        fetch_resp = client.post(
            "/api/v1/connect/sources/fetch-url",
            headers=headers_a,
            json={"url": "https://biology.example.org/mitosis"},
        )
    assert fetch_resp.status_code == 200, fetch_resp.text
    fetched = fetch_resp.json()
    assert fetched["title"] == "Mitosis Overview"
    assert "two identical daughter nuclei" in fetched["content"]
    assert "Skip me" not in fetched["content"]
    assert "alert(1)" not in fetched["content"]

    # 5. Create a Note and verify My Learning Library + ownership-checked Delete
    note_resp = client.post(
        "/api/v1/notes/",
        headers=headers_a,
        json={
            "title": "ATP Summary Note",
            "content": "<p>ATP is the primary energy currency of cells.</p>",
            "content_format": "html",
            "template_type": "summary",
            "sources": [],
        },
    )
    assert note_resp.status_code == 201, note_resp.text
    note_id = note_resp.json()["id"]

    lib_a = client.get("/api/v1/connect/library?limit=25", headers=headers_a)
    assert lib_a.status_code == 200, lib_a.text
    lib_items = lib_a.json()["items"]
    assert any(item["category"] == "captured_webpages" for item in lib_items)
    assert any(item["category"] == "notes" and item["item_id"] == note_id for item in lib_items)

    # User B cannot delete User A's note through Connect library
    del_forbidden = client.delete(f"/api/v1/connect/library/notes/{note_id}", headers=headers_b)
    assert del_forbidden.status_code in (403, 404), del_forbidden.text

    del_ok = client.delete(f"/api/v1/connect/library/notes/{note_id}", headers=headers_a)
    assert del_ok.status_code == 200, del_ok.text
    assert del_ok.json()["deleted"] is True

