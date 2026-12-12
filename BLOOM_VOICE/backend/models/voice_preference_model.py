"""SQLAlchemy model for per-user BLOOM_VOICE listening preferences."""

from datetime import datetime, timezone
import uuid

from sqlalchemy import Boolean, DateTime, Float, ForeignKey, String, Uuid
from sqlalchemy.orm import Mapped, mapped_column

from BACKEND.app.core.database import Base


class VoicePreference(Base):
    __tablename__ = "voice_preferences"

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
    preferred_voice_identifier: Mapped[str | None] = mapped_column(
        String(255), nullable=True
    )
    preferred_language: Mapped[str] = mapped_column(
        String(32), nullable=False, default="en-US"
    )
    speech_rate: Mapped[float] = mapped_column(Float, nullable=False, default=1.0)
    pitch: Mapped[float] = mapped_column(Float, nullable=False, default=1.0)
    volume: Mapped[float] = mapped_column(Float, nullable=False, default=1.0)
    auto_scroll: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True)
    sentence_highlighting: Mapped[bool] = mapped_column(
        Boolean, nullable=False, default=True
    )
    auto_continue: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True)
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


__all__ = ["VoicePreference"]
