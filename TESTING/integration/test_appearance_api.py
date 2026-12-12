"""API & persistence tests for /api/v1/preferences/appearance."""

from collections.abc import Generator
import os
from pathlib import Path

os.environ.setdefault("APP_ENV", "test")
os.environ.setdefault("AUTH_SECRET_KEY", "test-only-signing-secret-key-minimum-32-bytes")

from fastapi.testclient import TestClient
import pytest
from sqlalchemy.orm import Session, sessionmaker

from BACKEND.app.core.database import Base, build_engine, get_db
from BACKEND.app.main import create_app
from BACKEND.app.middleware import upload_rate_limiter


@pytest.fixture()
def appearance_client(tmp_path: Path) -> Generator[TestClient, None, None]:
    upload_rate_limiter.reset()
    engine = build_engine(f"sqlite:///{tmp_path / 'appearance.db'}")
    Base.metadata.create_all(bind=engine)
    SessionLocal = sessionmaker(bind=engine, autocommit=False, autoflush=False, expire_on_commit=False)
    app = create_app()

    def _override() -> Generator[Session, None, None]:
        db = SessionLocal()
        try:
            yield db
        finally:
            db.close()

    app.dependency_overrides[get_db] = _override
    with TestClient(app) as tc:
        yield tc
    app.dependency_overrides.clear()
    engine.dispose()


def test_appearance_preferences_crud_hex_validation_and_reset(appearance_client: TestClient) -> None:
    reg = appearance_client.post(
        "/api/v1/auth/register",
        json={"email": "theme-student@example.com", "password": "StrongPassword123!"},
    )
    assert reg.status_code == 201
    headers = {"Authorization": f"Bearer {reg.json()['access_token']}"}

    initial = appearance_client.get("/api/v1/preferences/appearance", headers=headers)
    assert initial.status_code == 200
    assert initial.json()["active_preset"] == "pastel_bloom"

    bad_hex = appearance_client.put(
        "/api/v1/preferences/appearance",
        headers=headers,
        json={
            "global_colors": {
                "app_background": "not-a-hex",
                "reading_surface_background": "#FFFDF8",
                "text_color": "#1F2937",
                "heading_color": "#145352",
                "link_color": "#1D6F6E",
                "card_background": "#FFFDF8",
                "sidebar_background": "#F3ECE0",
                "border_color": "#D9D2C5",
                "highlight_color": "#FEF08A",
            }
        },
    )
    assert bad_hex.status_code == 422

    updated = appearance_client.put(
        "/api/v1/preferences/appearance",
        headers=headers,
        json={
            "active_preset": "pale_lavender",
            "global_colors": {
                "app_background": "#F3EEFA",
                "reading_surface_background": "#FAF7FD",
                "text_color": "#1E1B2E",
                "heading_color": "#4C1D95",
                "link_color": "#5B21B6",
                "card_background": "#FFFFFF",
                "sidebar_background": "#EAE2F8",
                "border_color": "#C4B5FD",
                "highlight_color": "#FDE68A",
            },
            "feature_overrides": {
                "reader": {
                    "enabled": True,
                    "preset_id": "soft_mint",
                    "colors": {
                        "app_background": "#ECFDF5",
                        "reading_surface_background": "#F0FDF9",
                        "text_color": "#112A24",
                        "heading_color": "#065F46",
                        "link_color": "#047857",
                        "card_background": "#FFFFFF",
                        "sidebar_background": "#D1FAE5",
                        "border_color": "#A7F3D0",
                        "highlight_color": "#FEF08A",
                    },
                }
            },
        },
    )
    assert updated.status_code == 200, updated.text
    assert updated.json()["active_preset"] == "pale_lavender"
    assert updated.json()["feature_overrides"]["reader"]["enabled"] is True

    reset = appearance_client.post("/api/v1/preferences/appearance/reset", headers=headers)
    assert reset.status_code == 200
    assert reset.json()["active_preset"] == "pastel_bloom"
    assert reset.json()["feature_overrides"] == {}

    # Verify independent Dashboard Customisation endpoints
    dash_get = appearance_client.get("/api/v1/preferences/dashboards", headers=headers)
    assert dash_get.status_code == 200
    assert dash_get.json() == {}

    dash_put = appearance_client.put(
        "/api/v1/preferences/dashboards",
        headers=headers,
        json={
            "dashboard_layouts": {
                "home": {
                    "layout_mode": "spacious",
                    "section_order": ["welcome", "quick_tools", "continue_learning", "recent_activity"],
                    "hidden_sections": ["recent_activity"],
                }
            }
        },
    )
    assert dash_put.status_code == 200
    assert dash_put.json()["home"]["layout_mode"] == "spacious"
    assert dash_put.json()["home"]["hidden_sections"] == ["recent_activity"]

    dash_reset = appearance_client.post("/api/v1/preferences/dashboards/reset?dashboard_id=home", headers=headers)
    assert dash_reset.status_code == 200
    assert "home" not in dash_reset.json()
