"""Backend unit, API, export, and security tests for BLOOM_VISUAL."""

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

from AI_ENGINE.providers import BaseAIProvider
from AI_ENGINE.types import AIProviderMetadata, AIRequest, AIResponse
from BACKEND.app.authentication import create_access_token, hash_password
from BACKEND.app.core.config import get_settings
from BACKEND.app.core.database import Base, build_engine
from BACKEND.app.dependencies import get_db, get_storage_adapter
from BACKEND.app.main import create_app
from BACKEND.app.middleware import upload_rate_limiter
from BACKEND.app.models import User
import BLOOM_READER.backend.models  # noqa: F401
import BLOOM_SIMPLIFY.backend.models  # noqa: F401
import BLOOM_VISUAL.backend.models  # noqa: F401
from BLOOM_VISUAL.backend.dependencies import get_visual_ai_provider
from BLOOM_VISUAL.backend.exceptions import VisualizationStructureError
from BLOOM_VISUAL.backend.types import AIEdgePayload, AINodePayload, DiagramNodeType
from BLOOM_VISUAL.backend.validators import validate_diagram_structure
from FILE_STORAGE.storage_adapters import LocalPrivateStorageAdapter


class ControlledVisualAIProvider(BaseAIProvider):
    provider_name = "controlled-visual-ai"

    def __init__(self, *, invalid_graph: bool = False) -> None:
        self._invalid_graph = invalid_graph

    def is_configured(self) -> bool:
        return True

    def generate(self, request: AIRequest) -> AIResponse:
        if self._invalid_graph:
            payload = {
                "title": "Broken Diagram",
                "nodes": [
                    {"node_identifier": "n1", "node_type": "central", "label": "Root", "position_x": 0, "position_y": 0},
                    {"node_identifier": "n1", "node_type": "main_topic", "label": "Duplicate", "position_x": 100, "position_y": 100},
                ],
                "edges": [],
            }
        else:
            payload = {
                "title": "Photosynthesis Mind Map",
                "nodes": [
                    {"node_identifier": "n1", "node_type": "central", "label": "Photosynthesis", "description": "Light to sugar", "position_x": 200, "position_y": 80},
                    {"node_identifier": "n2", "node_type": "main_topic", "label": "Chloroplast", "description": "Site of reaction", "position_x": 80, "position_y": 240},
                    {"node_identifier": "n3", "node_type": "main_topic", "label": "Oxygen Output", "description": "Byproduct", "position_x": 340, "position_y": 240},
                ],
                "edges": [
                    {"edge_identifier": "e1", "source_node_identifier": "n1", "target_node_identifier": "n2", "relationship_label": "occurs in"},
                    {"edge_identifier": "e2", "source_node_identifier": "n1", "target_node_identifier": "n3", "relationship_label": "releases"},
                ],
                "layout_metadata": {"direction": "TB"},
                "warnings": [],
            }
        return AIResponse(
            raw_text=json.dumps(payload),
            metadata=AIProviderMetadata(provider=self.provider_name, model="viz-test", latency_ms=25.0),
        )


@pytest.fixture()
def visual_ctx(tmp_path: Path) -> Generator[dict, None, None]:
    get_settings.cache_clear()
    upload_rate_limiter.reset()
    engine = build_engine(f"sqlite:///{tmp_path / 'visual_test.db'}")

    @event.listens_for(engine, "connect")
    def _fk(conn, _rec):
        cur = conn.cursor()
        cur.execute("PRAGMA foreign_keys=ON")
        cur.close()

    Base.metadata.create_all(bind=engine)
    factory = sessionmaker(bind=engine, autocommit=False, autoflush=False, expire_on_commit=False)
    db: Session = factory()
    ua = User(id=uuid4(), email="viza@test.local", password_hash=hash_password("Pass1234!"), is_active=True)
    ub = User(id=uuid4(), email="vizb@test.local", password_hash=hash_password("Pass1234!"), is_active=True)
    db.add_all([ua, ub])
    db.commit()

    storage = LocalPrivateStorageAdapter(root_dir=tmp_path / "uploads", temp_dir=tmp_path / "temp")
    app = create_app()
    app.dependency_overrides[get_db] = lambda: db
    app.dependency_overrides[get_storage_adapter] = lambda: storage
    app.dependency_overrides[get_visual_ai_provider] = lambda: ControlledVisualAIProvider()

    with TestClient(app) as client:
        yield {
            "client": client,
            "app": app,
            "ha": {"Authorization": f"Bearer {create_access_token(user_id=ua.id, email=ua.email)}"},
            "hb": {"Authorization": f"Bearer {create_access_token(user_id=ub.id, email=ub.email)}"},
        }
    db.close()
    engine.dispose()


def test_diagram_validator_rejects_duplicate_nodes_and_dangling_edges():
    with pytest.raises(VisualizationStructureError):
        validate_diagram_structure(
            nodes=[
                AINodePayload(node_identifier="n1", node_type=DiagramNodeType.CENTRAL, label="A"),
                AINodePayload(node_identifier="n1", node_type=DiagramNodeType.CONCEPT, label="B"),
            ],
            edges=[],
        )

    with pytest.raises(VisualizationStructureError):
        validate_diagram_structure(
            nodes=[AINodePayload(node_identifier="n1", node_type=DiagramNodeType.CENTRAL, label="A")],
            edges=[AIEdgePayload(edge_identifier="e1", source_node_identifier="n1", target_node_identifier="missing")],
        )


def test_visual_generate_edit_revisions_duplicate_export_and_ownership(visual_ctx):
    c, ha, hb = visual_ctx["client"], visual_ctx["ha"], visual_ctx["hb"]
    assert c.get("/api/v1/visual/visualizations").status_code == 401

    # Preferences
    assert c.get("/api/v1/visual/preferences", headers=ha).json()["default_diagram_type"] == "mind_map"
    assert c.put("/api/v1/visual/preferences", headers=ha, json={"default_diagram_type": "flowchart"}).json()["default_diagram_type"] == "flowchart"

    # Generate
    gen = c.post(
        "/api/v1/visual/generate",
        headers=ha,
        json={"source_text": "Photosynthesis occurs in chloroplasts and releases oxygen.", "diagram_type": "mind_map"},
    )
    assert gen.status_code == 201, gen.text
    viz = gen.json()
    vid = viz["id"]
    assert len(viz["nodes"]) == 3
    assert len(viz["edges"]) == 2

    # Edit via PUT (does NOT invoke AI)
    edited_nodes = viz["nodes"] + [
        {
            "node_identifier": "n4",
            "node_type": "detail",
            "label": "Sunlight Energy",
            "description": "Drives reaction",
            "position_x": 500,
            "position_y": 240,
            "styling_metadata": {},
        }
    ]
    put_res = c.put(
        f"/api/v1/visual/visualizations/{vid}",
        headers=ha,
        json={
            "title": "Updated Photosynthesis Map",
            "diagram_type": "mind_map",
            "nodes": edited_nodes,
            "edges": viz["edges"],
        },
    )
    assert put_res.status_code == 200
    assert len(put_res.json()["nodes"]) == 4

    # Patch title
    patch_res = c.patch(f"/api/v1/visual/visualizations/{vid}", headers=ha, json={"title": "Renamed Map"})
    assert patch_res.status_code == 200
    assert patch_res.json()["title"] == "Renamed Map"

    # Revisions
    revs = c.get(f"/api/v1/visual/visualizations/{vid}/revisions", headers=ha)
    assert revs.status_code == 200
    assert len(revs.json()) == 3

    # Real Exports: SVG, PNG, PDF
    svg_exp = c.post(f"/api/v1/visual/visualizations/{vid}/export", headers=ha, json={"format": "svg"})
    assert svg_exp.status_code == 200
    assert svg_exp.content.startswith(b"<svg")

    png_exp = c.post(f"/api/v1/visual/visualizations/{vid}/export", headers=ha, json={"format": "png"})
    assert png_exp.status_code == 200
    assert png_exp.content.startswith(b"\x89PNG\r\n\x1a\n")

    pdf_exp = c.post(f"/api/v1/visual/visualizations/{vid}/export", headers=ha, json={"format": "pdf"})
    assert pdf_exp.status_code == 200
    assert pdf_exp.content.startswith(b"%PDF-")

    # Duplicate & list filter
    dup = c.post(f"/api/v1/visual/visualizations/{vid}/duplicate", headers=ha)
    assert dup.status_code == 201
    assert "(Copy)" in dup.json()["title"]
    assert c.get("/api/v1/visual/visualizations?search=Renamed", headers=ha).json()["pagination"]["total_items"] == 2

    # Ownership check (User B -> 403)
    assert c.get(f"/api/v1/visual/visualizations/{vid}", headers=hb).status_code == 403
    assert c.put(f"/api/v1/visual/visualizations/{vid}", headers=hb, json={"title": "Hacked", "diagram_type": "mind_map", "nodes": edited_nodes, "edges": []}).status_code == 403
    assert c.delete(f"/api/v1/visual/visualizations/{vid}", headers=hb).status_code == 403

    # Delete
    assert c.delete(f"/api/v1/visual/visualizations/{vid}", headers=ha).status_code == 200


def test_visual_rejects_malformed_ai_graph(visual_ctx):
    visual_ctx["app"].dependency_overrides[get_visual_ai_provider] = (
        lambda: ControlledVisualAIProvider(invalid_graph=True)
    )
    res = visual_ctx["client"].post(
        "/api/v1/visual/generate",
        headers=visual_ctx["ha"],
        json={"source_text": "Photosynthesis turns sunlight into energy."},
    )
    assert res.status_code == 502
    assert res.json()["error_code"] == "INVALID_DIAGRAM_STRUCTURE"
