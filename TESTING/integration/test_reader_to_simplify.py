"""Cross-feature integration tests: Auth -> BLOOM_READER -> BLOOM_SIMPLIFY."""

from collections.abc import Generator
import os
from pathlib import Path

os.environ.setdefault("APP_ENV", "test")
os.environ.setdefault("AUTH_SECRET_KEY", "test-only-signing-secret-key-minimum-32-bytes")

from fastapi.testclient import TestClient
import pytest
from sqlalchemy import event
from sqlalchemy.orm import Session, sessionmaker

from BACKEND.app.core.config import get_settings
from BACKEND.app.core.database import Base, build_engine
from BACKEND.app.dependencies import get_db, get_storage_adapter
from BACKEND.app.main import create_app
from BACKEND.app.middleware import upload_rate_limiter
import BLOOM_READER.backend.models  # noqa: F401
from BLOOM_READER.backend.dependencies import (
    get_db_session_factory,
    get_ocr_provider,
)
from BLOOM_READER.backend.tests.conftest import ControlledTestOCRProvider, make_text_pdf
import BLOOM_SIMPLIFY.backend.models  # noqa: F401
from BLOOM_SIMPLIFY.backend.dependencies import (
    get_ai_provider_dep,
    get_simplify_db_session_factory,
)
from BLOOM_SIMPLIFY.backend.tests.conftest import ControlledTestAIProvider
from FILE_STORAGE.storage_adapters import LocalPrivateStorageAdapter


@pytest.fixture()
def full_client(tmp_path: Path) -> Generator[TestClient, None, None]:
    get_settings.cache_clear()
    upload_rate_limiter.reset()
    db_file = tmp_path / "full_ecosystem.db"
    engine = build_engine(f"sqlite:///{db_file}")

    @event.listens_for(engine, "connect")
    def _enable_fks(dbapi_conn, _conn_record):
        cursor = dbapi_conn.cursor()
        cursor.execute("PRAGMA foreign_keys=ON")
        cursor.close()

    Base.metadata.create_all(bind=engine)
    factory = sessionmaker(
        bind=engine, autocommit=False, autoflush=False, expire_on_commit=False
    )
    storage = LocalPrivateStorageAdapter(
        root_dir=tmp_path / "uploads", temp_dir=tmp_path / "temp"
    )
    app = create_app()

    def _override_db():
        s = factory()
        try:
            yield s
        finally:
            s.close()

    app.dependency_overrides[get_db] = _override_db
    app.dependency_overrides[get_db_session_factory] = lambda: factory
    app.dependency_overrides[get_simplify_db_session_factory] = lambda: factory
    app.dependency_overrides[get_storage_adapter] = lambda: storage
    app.dependency_overrides[get_ocr_provider] = lambda: ControlledTestOCRProvider()
    app.dependency_overrides[get_ai_provider_dep] = lambda: ControlledTestAIProvider()

    with TestClient(app) as tc:
        yield tc
    engine.dispose()


def test_full_auth_reader_to_simplify_workflow(full_client: TestClient):
    # 1. Register User A & User B via shared /api/v1/auth/register
    reg_a = full_client.post(
        "/api/v1/auth/register",
        json={"email": "alice.student@lexibloom.test", "password": "SecurePassword123!"},
    )
    assert reg_a.status_code == 201, reg_a.text
    token_a = reg_a.json()["access_token"]
    headers_a = {"Authorization": f"Bearer {token_a}"}

    reg_b = full_client.post(
        "/api/v1/auth/register",
        json={"email": "bob.student@lexibloom.test", "password": "SecurePassword123!"},
    )
    assert reg_b.status_code == 201
    headers_b = {"Authorization": f"Bearer {reg_b.json()['access_token']}"}

    # Verify /me and login work
    me_a = full_client.get("/api/v1/auth/me", headers=headers_a)
    assert me_a.status_code == 200
    assert me_a.json()["email"] == "alice.student@lexibloom.test"

    login_a = full_client.post(
        "/api/v1/auth/login",
        json={"email": "alice.student@lexibloom.test", "password": "SecurePassword123!"},
    )
    assert login_a.status_code == 200

    # 2. Upload & extract a multi-page PDF in BLOOM READER
    pdf_bytes = make_text_pdf([
        "Page 1: Photosynthesis converts solar energy into chemical energy inside chloroplasts.",
        "Page 2: Six molecules of carbon dioxide react with water to produce glucose and 6 oxygen molecules.",
    ])
    up = full_client.post(
        "/api/v1/reader/documents",
        headers=headers_a,
        files={"file": ("biology_chapter1.pdf", pdf_bytes, "application/pdf")},
    )
    assert up.status_code == 201, up.text
    doc_id = up.json()["document"]["id"]

    # 3. Retrieve extracted content
    content = full_client.get(
        f"/api/v1/reader/documents/{doc_id}/content", headers=headers_a
    )
    assert content.status_code == 200
    page2 = content.json()["pages"][1]
    assert page2["page_number"] == 2
    selected_passage = page2["extracted_text"]

    # 4. Send passage from Reader to BLOOM SIMPLIFY preserving source references
    simp = full_client.post(
        "/api/v1/simplify/requests",
        headers=headers_a,
        json={
            "source_text": selected_passage,
            "simplification_mode": "simple",
            "source_type": "reader_passage",
            "source_document_id": doc_id,
            "source_page_number": page2["page_number"],
            "source_section_id": page2["section_id"],
        },
    )
    assert simp.status_code == 201, simp.text
    result = simp.json()["result"]
    result_id = result["id"]
    assert result["source_document_id"] == doc_id
    assert result["source_page_number"] == 2
    assert result["source_section_id"] == "page-2"
    assert result["original_text"] == selected_passage

    # 5. Original Reader document content remains completely unmodified
    content_after = full_client.get(
        f"/api/v1/reader/documents/{doc_id}/content", headers=headers_a
    )
    assert content_after.json()["pages"][1]["extracted_text"] == selected_passage

    # 6. Compare original and simplified versions
    comp = full_client.post(
        "/api/v1/simplify/compare",
        headers=headers_a,
        json={"result_id": result_id},
    )
    assert comp.status_code == 200
    assert comp.json()["original_text"] == selected_passage

    # 7. Retrieve saved result from history
    hist = full_client.get("/api/v1/simplify/history", headers=headers_a)
    assert hist.status_code == 200
    assert hist.json()["items"][0]["id"] == result_id
    assert hist.json()["items"][0]["source_document_id"] == doc_id

    # 8. User B cannot access User A's document or simplification result
    assert full_client.get(f"/api/v1/reader/documents/{doc_id}", headers=headers_b).status_code == 403
    assert full_client.get(f"/api/v1/simplify/results/{result_id}", headers=headers_b).status_code == 403
