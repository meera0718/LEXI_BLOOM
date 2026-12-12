"""SQLAlchemy model for persisted LEXI BLOOM appearance & dyslexia reading preferences."""

from datetime import datetime, timezone
from typing import Any
import uuid

from sqlalchemy import DateTime, ForeignKey, JSON, String, Uuid
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.orm import Mapped, mapped_column

from BACKEND.app.core.database import Base


def default_global_colors() -> dict[str, str]:
    return {
        "app_background": "#FFF8EE",
        "reading_surface_background": "#FFFDF9",
        "text_color": "#384553",
        "heading_color": "#3D6A60",
        "link_color": "#4F7D72",
        "card_background": "#FFFDF9",
        "sidebar_background": "#EAE2F5",
        "border_color": "#D4DFD9",
        "highlight_color": "#DCECF7",
    }


def default_typography_settings() -> dict[str, Any]:
    return {
        "font_family": "Atkinson Hyperlegible",
        "font_size": 17,
        "font_weight": 400,
        "line_spacing": 1.6,
        "letter_spacing": 0.03,
        "word_spacing": 0.08,
        "paragraph_spacing": 1.0,
        "reading_width": 72,
        "reading_ruler": False,
        "focus_mode": False,
        "reduced_motion": False,
        "high_contrast": False,
    }


class UserAppearancePreference(Base):
    """Per-user global + feature-specific colour palettes and typography settings."""

    __tablename__ = "user_appearance_preferences"

    id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True), primary_key=True, default=uuid.uuid4
    )
    user_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("users.id", ondelete="CASCADE"),
        unique=True,
        nullable=False,
        index=True,
    )
    active_preset: Mapped[str] = mapped_column(
        String(64), nullable=False, default="pastel_bloom"
    )
    global_colors: Mapped[dict[str, str]] = mapped_column(
        JSON().with_variant(JSONB(), "postgresql"),
        nullable=False,
        default=default_global_colors,
    )
    feature_overrides: Mapped[dict[str, Any]] = mapped_column(
        JSON().with_variant(JSONB(), "postgresql"),
        nullable=False,
        default=dict,
    )
    custom_themes: Mapped[list[dict[str, Any]]] = mapped_column(
        JSON().with_variant(JSONB(), "postgresql"),
        nullable=False,
        default=list,
    )
    typography: Mapped[dict[str, Any]] = mapped_column(
        JSON().with_variant(JSONB(), "postgresql"),
        nullable=False,
        default=default_typography_settings,
    )
    dashboard_layouts: Mapped[dict[str, Any]] = mapped_column(
        JSON().with_variant(JSONB(), "postgresql"),
        nullable=False,
        default=dict,
    )
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        default=lambda: datetime.now(timezone.utc),
        nullable=False,
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        default=lambda: datetime.now(timezone.utc),
        onupdate=lambda: datetime.now(timezone.utc),
        nullable=False,
    )


__all__ = [
    "UserAppearancePreference",
    "default_global_colors",
    "default_typography_settings",
]
