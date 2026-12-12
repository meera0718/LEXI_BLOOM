"""SQLAlchemy model for per-user dyslexia-friendly reading preferences."""

from datetime import datetime, timezone
import uuid

from sqlalchemy import Boolean, DateTime, Float, ForeignKey, Integer, String, Uuid
from sqlalchemy.orm import Mapped, mapped_column

from BACKEND.app.core.database import Base
from SHARED.preference_schemas import DEFAULT_READING_PREFERENCES


class ReadingPreference(Base):
    __tablename__ = "reading_preferences"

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
    preferred_font_family: Mapped[str] = mapped_column(
        String(64),
        nullable=False,
        default=DEFAULT_READING_PREFERENCES["preferred_font_family"],
    )
    font_size: Mapped[int] = mapped_column(
        Integer, nullable=False, default=DEFAULT_READING_PREFERENCES["font_size"]
    )
    font_weight: Mapped[int] = mapped_column(
        Integer, nullable=False, default=DEFAULT_READING_PREFERENCES["font_weight"]
    )
    line_spacing: Mapped[float] = mapped_column(
        Float, nullable=False, default=DEFAULT_READING_PREFERENCES["line_spacing"]
    )
    letter_spacing: Mapped[float] = mapped_column(
        Float, nullable=False, default=DEFAULT_READING_PREFERENCES["letter_spacing"]
    )
    word_spacing: Mapped[float] = mapped_column(
        Float, nullable=False, default=DEFAULT_READING_PREFERENCES["word_spacing"]
    )
    text_alignment: Mapped[str] = mapped_column(
        String(16),
        nullable=False,
        default=DEFAULT_READING_PREFERENCES["text_alignment"],
    )
    paragraph_width: Mapped[int] = mapped_column(
        Integer, nullable=False, default=DEFAULT_READING_PREFERENCES["paragraph_width"]
    )
    text_color: Mapped[str] = mapped_column(
        String(16), nullable=False, default=DEFAULT_READING_PREFERENCES["text_color"]
    )
    background_color: Mapped[str] = mapped_column(
        String(16),
        nullable=False,
        default=DEFAULT_READING_PREFERENCES["background_color"],
    )
    reading_ruler_enabled: Mapped[bool] = mapped_column(
        Boolean,
        nullable=False,
        default=DEFAULT_READING_PREFERENCES["reading_ruler_enabled"],
    )
    reading_focus_mode: Mapped[str] = mapped_column(
        String(32),
        nullable=False,
        default=DEFAULT_READING_PREFERENCES["reading_focus_mode"],
    )
    keyword_highlighting_enabled: Mapped[bool] = mapped_column(
        Boolean,
        nullable=False,
        default=DEFAULT_READING_PREFERENCES["keyword_highlighting_enabled"],
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        default=lambda: datetime.now(timezone.utc),
        onupdate=lambda: datetime.now(timezone.utc),
        nullable=False,
    )


__all__ = ["ReadingPreference"]
