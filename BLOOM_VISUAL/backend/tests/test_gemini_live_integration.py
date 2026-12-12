"""Live Gemini integration test for PDF -> Reader extraction -> BLOOM VISUAL generation, edit, save, reopen, and export.

Skipped during offline/default CI unless RUN_LIVE_GEMINI_TESTS=1 is explicitly enabled with valid server credentials.
"""

import os
from pathlib import Path

os.environ.setdefault("APP_ENV", "test")
os.environ.setdefault("AUTH_SECRET_KEY", "test-only-signing-secret-key-minimum-32-bytes")

from fastapi.testclient import TestClient
import pymupdf
import pytest
from sqlalchemy.orm import Session, sessionmaker

from AI_ENGINE.adapters import inspect_ai_configuration
from AI_ENGINE.configuration import AISettings, get_ai_settings
from BACKEND.app.core.database import Base, build_engine, get_db
from BACKEND.app.dependencies import get_storage_adapter
from BACKEND.app.main import create_app
from BACKEND.app.middleware import upload_rate_limiter
from BLOOM_READER.backend.dependencies import get_db_session_factory
from FILE_STORAGE.storage_adapters import LocalPrivateStorageAdapter


def _build_educational_pdf() -> bytes:
    doc = pymupdf.open()
    page1 = doc.new_page()
    page1.insert_text(
        (48, 64),
        "\n".join(
            [
                "Unit 1: Problem Solving and Algorithms",
                "1. An algorithm is a step-by-step finite procedure for solving a computational problem.",
                "2. Key properties of algorithms include Input, Output, Definiteness, Finiteness, and Effectiveness.",
                "3. Pseudocode uses plain structured English statements to design algorithms before coding.",
            ]
        ),
    )
    page2 = doc.new_page()
    page2.insert_text(
        (48, 64),
        "\n".join(
            [
                "Unit 1 Page 2: Flowcharts and Iteration",
                "4. Flowcharts use Terminator (oval), Process (rectangle), Decision (diamond), and Flowline symbols.",
                "5. Iteration repeats a block of steps until a stopping condition becomes false.",
            ]
        ),
    )
    raw = doc.tobytes()
    doc.close()
    return raw


@pytest.mark.skipif(
    os.getenv("RUN_LIVE_GEMINI_TESTS") != "1",
    reason="Set RUN_LIVE_GEMINI_TESTS=1 to run live network Gemini generation integration tests.",
)
def test_live_gemini_pdf_to_visual_all_diagram_types_and_persistence(tmp_path: Path) -> None:
    get_ai_settings.cache_clear()
    cfg = get_ai_settings()
    diag = inspect_ai_configuration(cfg)
    assert diag["ai_configured"] is True, diag
    assert diag["ai_provider"] == "gemini"

    upload_rate_limiter.reset()
    engine = build_engine(f"sqlite:///{tmp_path / 'live_gemini.db'}")
    Base.metadata.create_all(bind=engine)
    SessionLocal = sessionmaker(bind=engine, autocommit=False, autoflush=False, expire_on_commit=False)
    storage = LocalPrivateStorageAdapter(root_dir=tmp_path / "uploads", temp_dir=tmp_path / "temp")

    def _db():
        db: Session = SessionLocal()
        try:
            yield db
        finally:
            db.close()

    app = create_app()
    app.dependency_overrides[get_db] = _db
    app.dependency_overrides[get_db_session_factory] = lambda: SessionLocal
    app.dependency_overrides[get_storage_adapter] = lambda: storage

    try:
        with TestClient(app) as client:
            reg = client.post(
                "/api/v1/auth/register",
                json={"email": "live-gemini@example.com", "password": "StrongPassword123!"},
            )
            assert reg.status_code == 201, reg.text
            headers = {"Authorization": f"Bearer {reg.json()['access_token']}"}

            # 1-3. Upload PDF through Reader & confirm extraction completion
            up = client.post(
                "/api/v1/reader/documents",
                headers=headers,
                files={"file": ("unit1_algorithms.pdf", _build_educational_pdf(), "application/pdf")},
            )
            assert up.status_code == 201, up.text
            doc_id = up.json()["document"]["id"]

            status_resp = client.get(f"/api/v1/reader/documents/{doc_id}/status", headers=headers)
            assert status_resp.status_code == 200
            assert status_resp.json()["processing_status"] == "completed"
            assert status_resp.json()["page_count"] == 2

            # 4-6. Generate all 4 visual types using real Gemini
            created_ids: dict[str, str] = {}
            for diagram_type in ("mind_map", "concept_map", "flowchart", "visual_summary"):
                gen = client.post(
                    "/api/v1/visual/generate",
                    headers=headers,
                    json={
                        "source_type": "reader_document",
                        "source_document_id": doc_id,
                        "diagram_type": diagram_type,
                        "complexity": "balanced",
                        "audience": "student",
                        "include_definitions": True,
                        "include_examples": True,
                        "include_relationships": True,
                        "instructions": "Explain major Unit 1 concepts and preserve [Page N] references.",
                    },
                )
                assert gen.status_code == 201, f"{diagram_type} failed: {gen.status_code} {gen.text}"
                body = gen.json()
                assert len(body["nodes"]) >= 3
                assert body["generation_metadata"]["source_document_filename"] == "unit1_algorithms.pdf"
                assert body["generation_metadata"]["pages_covered"] == [1, 2]
                assert body["generation_metadata"]["provider"] == "gemini"
                assert body["generation_metadata"]["model"] == "gemini-3.5-flash-lite"
                print(
                    f"[LIVE GEMINI] {diagram_type}: title={body['title']!r}, "
                    f"nodes={len(body['nodes'])}, edges={len(body['edges'])}, "
                    f"latency_ms={body['generation_metadata'].get('latency_ms')}"
                )
                created_ids[diagram_type] = body["id"]

            # 8-11. Edit a node, save, reopen, confirm persistence, and export SVG/PNG/PDF
            mind_viz = client.get(f"/api/v1/visual/visualizations/{created_ids['mind_map']}", headers=headers).json()
            nodes = mind_viz["nodes"]
            nodes[0]["label"] = "Edited Gemini Root Topic"

            saved = client.put(
                f"/api/v1/visual/visualizations/{mind_viz['id']}",
                headers=headers,
                json={
                    "title": "Verified Live Gemini Mind Map",
                    "diagram_type": "mind_map",
                    "layout_metadata": mind_viz["layout_metadata"],
                    "nodes": nodes,
                    "edges": mind_viz["edges"],
                    "change_summary": "Live Gemini E2E verification edit",
                },
            )
            assert saved.status_code == 200, saved.text

            reopened = client.get(f"/api/v1/visual/visualizations/{mind_viz['id']}", headers=headers)
            assert reopened.status_code == 200
            assert reopened.json()["title"] == "Verified Live Gemini Mind Map"
            assert reopened.json()["nodes"][0]["label"] == "Edited Gemini Root Topic"

            for fmt in ("svg", "png", "pdf"):
                exp = client.post(
                    f"/api/v1/visual/visualizations/{mind_viz['id']}/export",
                    headers=headers,
                    json={"format": fmt},
                )
                assert exp.status_code == 200, f"Export {fmt} failed: {exp.status_code} {exp.text}"
                assert len(exp.content) > 100
    finally:
        app.dependency_overrides.clear()
        engine.dispose()
