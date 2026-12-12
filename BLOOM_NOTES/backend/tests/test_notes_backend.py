"""Backend unit, API, export, autosave conflict, and security tests for BLOOM_NOTES."""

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
import BLOOM_NOTES.backend.models  # noqa: F401
from BLOOM_NOTES.backend.dependencies import get_notes_ai_provider
from BLOOM_NOTES.backend.validators import sanitize_rich_html
import BLOOM_QUIZ.backend.models  # noqa: F401
import BLOOM_READER.backend.models  # noqa: F401
import BLOOM_SIMPLIFY.backend.models  # noqa: F401


class ControlledNotesAIProvider(BaseAIProvider):
    provider_name = "controlled-notes-ai"

    def is_configured(self) -> bool:
        return True

    def generate(self, request: AIRequest) -> AIResponse:
        payload = {
            "title": "Photosynthesis Study Notes",
            "description": "AI-generated Cornell notes grounded in your study text.",
            "content_html": (
                "<h2>Cue Questions &amp; Keywords</h2>"
                "<ul><li>Where does photosynthesis happen?</li><li>What gas is released?</li></ul>"
                "<h2>Detailed Study Notes</h2>"
                "<p><strong>Chloroplasts</strong> use light energy and <em>chlorophyll</em> to produce glucose.</p>"
                "<ol><li>Light reactions capture photons.</li><li>Sugar synthesis stores energy.</li></ol>"
                "<blockquote>AI-generated notes grounded in the referenced source.</blockquote>"
            ),
            "key_points": ["Chloroplasts host photosynthesis", "Oxygen is released"],
            "vocabulary_explanations": ["Chlorophyll: green pigment that captures light."],
            "warnings": [],
        }
        return AIResponse(
            raw_text=json.dumps(payload),
            metadata=AIProviderMetadata(
                provider=self.provider_name, model="notes-test", latency_ms=14.0
            ),
        )


@pytest.fixture()
def notes_ctx(tmp_path: Path) -> Generator[dict, None, None]:
    get_settings.cache_clear()
    upload_rate_limiter.reset()
    engine = build_engine(f"sqlite:///{tmp_path / 'notes_test.db'}")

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
    app.dependency_overrides[get_notes_ai_provider] = lambda: ControlledNotesAIProvider()

    with TestingSession() as db:
        u1 = User(
            id=uuid4(),
            email="notes1@example.com",
            password_hash=hash_password("NotesPass123!"),
        )
        u2 = User(
            id=uuid4(),
            email="notes2@example.com",
            password_hash=hash_password("NotesPass123!"),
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


def test_html_sanitization_strips_dangerous_tags() -> None:
    dirty = '<p>Safe text</p><script>alert(1)</script><a href="javascript:evil()">bad</a>'
    cleaned = sanitize_rich_html(dirty)
    assert "<script" not in cleaned
    assert "javascript:" not in cleaned
    assert "<p>Safe text</p>" in cleaned


def test_unconfigured_ai_returns_503_honestly(notes_ctx: dict) -> None:
    notes_ctx["app"].dependency_overrides[get_notes_ai_provider] = lambda: UnconfiguredAIProvider()
    res = notes_ctx["client"].post(
        "/api/v1/notes/generate",
        headers=notes_ctx["h1"],
        json={
            "source_type": "text",
            "source_text": "Photosynthesis converts sunlight inside plant chloroplasts into glucose.",
            "generation_mode": "cornell",
        },
    )
    assert res.status_code == 503
    assert res.json()["error_code"] == "AI_PROVIDER_NOT_CONFIGURED"


def test_notes_crud_folders_tags_annotations_autosave_conflict_ai_and_exports(
    notes_ctx: dict,
) -> None:
    client: TestClient = notes_ctx["client"]
    h1 = notes_ctx["h1"]
    h2 = notes_ctx["h2"]

    # 1. Create folder & tag
    folder = client.post(
        "/api/v1/notes/folders",
        headers=h1,
        json={"name": "Biology 101", "description": "Plant cells and energy"},
    )
    assert folder.status_code == 201
    folder_id = folder.json()["id"]

    tag = client.post("/api/v1/notes/tags", headers=h1, json={"name": "exam-prep"})
    assert tag.status_code == 201
    tag_id = tag.json()["id"]

    # 2. Create note inside folder with tag + optimistic concurrency save + conflict
    note_res = client.post(
        "/api/v1/notes",
        headers=h1,
        json={
            "title": "Cellular Energy",
            "content": "<h2>Overview</h2><p>Chloroplasts capture sunlight.</p><ul><li>Light energy</li></ul>",
            "template_type": "cornell",
            "folder_id": folder_id,
            "tag_ids": [tag_id],
        },
    )
    assert note_res.status_code == 201
    note = note_res.json()
    note_id = note["id"]
    assert note["version"] == 1
    assert len(note["tags"]) == 1

    # Optimistic autosave succeeds with version 1 -> increments to 2
    save_ok = client.put(
        f"/api/v1/notes/{note_id}",
        headers=h1,
        json={"content": "<h2>Overview</h2><p>Updated study text.</p>", "expected_version": 1},
    )
    assert save_ok.status_code == 200
    assert save_ok.json()["version"] == 2

    # Stale version raises 409 NOTE_VERSION_CONFLICT
    stale = client.put(
        f"/api/v1/notes/{note_id}",
        headers=h1,
        json={"content": "<p>Stale overwrite</p>", "expected_version": 1},
    )
    assert stale.status_code == 409
    assert stale.json()["error_code"] == "NOTE_VERSION_CONFLICT"

    # Pin / Favourite / Duplicate / Search
    assert client.post(f"/api/v1/notes/{note_id}/pin", headers=h1).json()["is_pinned"] is True
    assert client.post(f"/api/v1/notes/{note_id}/favourite", headers=h1).json()["is_favourite"] is True
    dup = client.post(f"/api/v1/notes/{note_id}/duplicate", headers=h1)
    assert dup.status_code == 201
    assert "(Copy)" in dup.json()["title"]

    search = client.get("/api/v1/notes/search?q=Cellular", headers=h1)
    assert search.status_code == 200
    assert search.json()["pagination"]["total_items"] == 2

    # 3. Annotations CRUD
    ann_res = client.post(
        f"/api/v1/notes/{note_id}/annotations",
        headers=h1,
        json={
            "selected_text": "Chloroplasts capture sunlight",
            "annotation_type": "question",
            "annotation_content": "Which pigment absorbs photons?",
        },
    )
    assert ann_res.status_code == 201
    ann_id = ann_res.json()["id"]
    assert len(client.get(f"/api/v1/notes/{note_id}/annotations", headers=h1).json()) == 1
    assert (
        client.put(
            f"/api/v1/notes/{note_id}/annotations/{ann_id}",
            headers=h1,
            json={"annotation_content": "Answer: Chlorophyll."},
        ).status_code
        == 200
    )

    # 4. Preferences
    pref = client.put(
        "/api/v1/notes/preferences",
        headers=h1,
        json={"font_size": 21, "line_spacing": 1.9, "focus_mode": True},
    )
    assert pref.status_code == 200
    assert pref.json()["focus_mode"] is True

    # 5. AI note generation
    gen_res = client.post(
        "/api/v1/notes/generate",
        headers=h1,
        json={
            "source_type": "text",
            "source_text": "Photosynthesis converts sunlight and water into glucose inside chloroplasts.",
            "generation_mode": "cornell",
            "detail_level": "standard",
            "folder_id": folder_id,
        },
    )
    assert gen_res.status_code == 201
    gen_data = gen_res.json()
    assert gen_data["job"]["status"] == "completed"
    gen_note_id = gen_data["note"]["id"]
    assert gen_data["note"]["template_type"] == "cornell"
    assert len(gen_data["note"]["sources"]) == 1

    job_status = client.get(
        f"/api/v1/notes/generation-jobs/{gen_data['job']['id']}", headers=h1
    )
    assert job_status.status_code == 200
    assert job_status.json()["status"] == "completed"

    # 6. Real exports (PDF, DOCX, Markdown, TXT)
    pdf_resp = client.post(
        f"/api/v1/notes/{gen_note_id}/export",
        headers=h1,
        json={"export_format": "pdf"},
    )
    assert pdf_resp.status_code == 200
    pdf_doc = fitz.open(stream=pdf_resp.content, filetype="pdf")
    assert len(pdf_doc) >= 1
    assert "Photosynthesis" in pdf_doc[0].get_text()

    docx_resp = client.post(
        f"/api/v1/notes/{gen_note_id}/export",
        headers=h1,
        json={"export_format": "docx"},
    )
    assert docx_resp.status_code == 200
    parsed_docx = docx.Document(io.BytesIO(docx_resp.content))
    assert any("Photosynthesis" in p.text for p in parsed_docx.paragraphs)

    md_resp = client.post(
        f"/api/v1/notes/{gen_note_id}/export",
        headers=h1,
        json={"export_format": "markdown"},
    )
    assert md_resp.status_code == 200
    assert "# Photosynthesis Study Notes" in md_resp.text

    txt_resp = client.post(
        f"/api/v1/notes/{gen_note_id}/export",
        headers=h1,
        json={"export_format": "txt"},
    )
    assert txt_resp.status_code == 200
    assert "Photosynthesis Study Notes" in txt_resp.text

    # 7. Ownership & Auth enforcement
    assert client.get("/api/v1/notes").status_code == 401
    assert client.get(f"/api/v1/notes/{note_id}", headers=h2).status_code == 403
    assert client.get(f"/api/v1/notes/folders/{folder_id}", headers=h2).status_code == 403
    assert client.delete(f"/api/v1/notes/{note_id}", headers=h2).status_code == 403
    assert (
        client.post(
            f"/api/v1/notes/{note_id}/export",
            headers=h2,
            json={"export_format": "pdf"},
        ).status_code
        == 403
    )

    # Delete works for owner
    assert client.delete(f"/api/v1/notes/{dup.json()['id']}", headers=h1).status_code == 200
