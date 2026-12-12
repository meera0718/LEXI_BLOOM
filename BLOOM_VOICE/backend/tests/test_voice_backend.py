"""Backend unit, API, and security tests for BLOOM_VOICE."""

from collections.abc import Generator
import os
from pathlib import Path
from uuid import uuid4

os.environ.setdefault("APP_ENV", "test")
os.environ.setdefault("AUTH_SECRET_KEY", "test-only-signing-secret-key-minimum-32-bytes")

from fastapi.testclient import TestClient
import pytest
from sqlalchemy import event
from sqlalchemy.orm import Session, sessionmaker

from BACKEND.app.authentication import create_access_token, hash_password
from BACKEND.app.core.config import get_settings
from BACKEND.app.core.database import Base, build_engine
from BACKEND.app.dependencies import get_db
from BACKEND.app.main import create_app
from BACKEND.app.models import User
import BLOOM_READER.backend.models  # noqa: F401
import BLOOM_SIMPLIFY.backend.models  # noqa: F401
import BLOOM_VOICE.backend.models  # noqa: F401


@pytest.fixture()
def voice_ctx(tmp_path: Path) -> Generator[dict, None, None]:
    get_settings.cache_clear()
    engine = build_engine(f"sqlite:///{tmp_path / 'voice_test.db'}")

    @event.listens_for(engine, "connect")
    def _fk(conn, _rec):
        cur = conn.cursor()
        cur.execute("PRAGMA foreign_keys=ON")
        cur.close()

    Base.metadata.create_all(bind=engine)
    factory = sessionmaker(bind=engine, autocommit=False, autoflush=False, expire_on_commit=False)
    db: Session = factory()
    ua = User(id=uuid4(), email="va@test.local", password_hash=hash_password("Pass1234!"), is_active=True)
    ub = User(id=uuid4(), email="vb@test.local", password_hash=hash_password("Pass1234!"), is_active=True)
    db.add_all([ua, ub])
    db.commit()

    app = create_app()
    app.dependency_overrides[get_db] = lambda: db
    with TestClient(app) as client:
        yield {
            "client": client,
            "ha": {"Authorization": f"Bearer {create_access_token(user_id=ua.id, email=ua.email)}"},
            "hb": {"Authorization": f"Bearer {create_access_token(user_id=ub.id, email=ub.email)}"},
        }
    db.close()
    engine.dispose()


def test_voice_preferences_and_validation(voice_ctx):
    c, ha = voice_ctx["client"], voice_ctx["ha"]
    assert c.get("/api/v1/voice/preferences").status_code == 401

    g = c.get("/api/v1/voice/preferences", headers=ha)
    assert g.status_code == 200
    assert g.json()["speech_rate"] == 1.0

    p = c.put(
        "/api/v1/voice/preferences",
        headers=ha,
        json={"speech_rate": 0.75, "pitch": 1.1, "volume": 0.9, "auto_scroll": False},
    )
    assert p.status_code == 200
    assert p.json()["speech_rate"] == 0.75
    assert p.json()["auto_scroll"] is False

    bad = c.put("/api/v1/voice/preferences", headers=ha, json={"speech_rate": 9.0})
    assert bad.status_code == 422


def test_voice_session_lifecycle_ownership_and_progress(voice_ctx):
    c, ha, hb = voice_ctx["client"], voice_ctx["ha"], voice_ctx["hb"]

    created = c.post(
        "/api/v1/voice/sessions",
        headers=ha,
        json={"source_type": "text", "session_title": "Chapter 1 Audio", "total_sentences": 4},
    )
    assert created.status_code == 201
    sid = created.json()["id"]

    # List & Get
    assert c.get("/api/v1/voice/sessions", headers=ha).json()["pagination"]["total_items"] == 1
    assert c.get(f"/api/v1/voice/sessions/{sid}", headers=ha).status_code == 200

    # Progress update
    prog = c.put(
        f"/api/v1/voice/sessions/{sid}/progress",
        headers=ha,
        json={"current_sentence_index": 2, "playback_status": "playing"},
    )
    assert prog.status_code == 200
    assert prog.json()["progress_percentage"] == 75.0

    # Invalid sentence index rejected
    assert (
        c.put(
            f"/api/v1/voice/sessions/{sid}/progress",
            headers=ha,
            json={"current_sentence_index": 99},
        ).status_code
        == 422
    )

    # Patch title & Complete
    assert c.patch(f"/api/v1/voice/sessions/{sid}", headers=ha, json={"session_title": "Updated Title"}).json()["session_title"] == "Updated Title"
    comp = c.post(f"/api/v1/voice/sessions/{sid}/complete", headers=ha)
    assert comp.status_code == 200
    assert comp.json()["playback_status"] == "completed"
    assert comp.json()["progress_percentage"] == 100.0

    # Cross-user ownership enforcement (403) & non-existent ID (404)
    assert c.get(f"/api/v1/voice/sessions/{sid}", headers=hb).status_code == 403
    assert c.put(f"/api/v1/voice/sessions/{sid}/progress", headers=hb, json={"current_sentence_index": 0}).status_code == 403
    assert c.delete(f"/api/v1/voice/sessions/{sid}", headers=hb).status_code == 403
    assert c.get(f"/api/v1/voice/sessions/{uuid4()}", headers=ha).status_code == 404

    # Delete by owner
    assert c.delete(f"/api/v1/voice/sessions/{sid}", headers=ha).status_code == 200
    assert c.get(f"/api/v1/voice/sessions/{sid}", headers=ha).status_code == 404
