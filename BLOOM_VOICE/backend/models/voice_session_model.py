"""SQLAlchemy model for BLOOM_VOICE listening sessions."""

from datetime import datetime, timezone
from typing import TYPE_CHECKING
import uuid

from sqlalchemy import DateTime, Float, ForeignKey, Index, Integer, String, Uuid
from sqlalchemy.orm import Mapped, mapped_column, relationship

from BACKEND.app.core.database import Base
from BLOOM_VOICE.backend.types import VoicePlaybackStatus

if TYPE_CHECKING:
    from BLOOM_VOICE.backend.models.voice_session_event_model import VoiceSessionEvent


class VoiceSession(Base):
    __tablename__ = "voice_sessions"
    __table_args__ = (
        Index("ix_voice_sessions_user_updated", "user_id", "updated_at"),
    )

    id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True), primary_key=True, default=uuid.uuid4
    )
    user_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("users.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    source_type: Mapped[str] = mapped_column(String(32), nullable=False, default="text")
    source_document_id: Mapped[uuid.UUID | None] = mapped_column(
        Uuid(as_uuid=True), nullable=True, index=True
    )
    source_result_id: Mapped[uuid.UUID | None] = mapped_column(
        Uuid(as_uuid=True), nullable=True, index=True
    )
    source_page_number: Mapped[int | None] = mapped_column(Integer, nullable=True)
    session_title: Mapped[str] = mapped_column(String(255), nullable=False)
    total_sentences: Mapped[int] = mapped_column(Integer, nullable=False, default=1)
    current_sentence_index: Mapped[int] = mapped_column(
        Integer, nullable=False, default=0
    )
    progress_percentage: Mapped[float] = mapped_column(Float, nullable=False, default=0.0)
    playback_status: Mapped[str] = mapped_column(
        String(32), nullable=False, default=VoicePlaybackStatus.READY.value, index=True
    )
    started_at: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True), nullable=True
    )
    last_position_at: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True), nullable=True
    )
    completed_at: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True), nullable=True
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

    events: Mapped[list["VoiceSessionEvent"]] = relationship(
        back_populates="session",
        cascade="all, delete-orphan",
        order_by="VoiceSessionEvent.created_at.desc()",
    )


__all__ = ["VoiceSession"]
