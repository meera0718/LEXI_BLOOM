"""SQLAlchemy model for meaningful BLOOM_VOICE playback events."""

from datetime import datetime, timezone
from typing import TYPE_CHECKING, Any
import uuid

from sqlalchemy import DateTime, ForeignKey, Integer, JSON, String, Uuid
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.orm import Mapped, mapped_column, relationship

from BACKEND.app.core.database import Base

if TYPE_CHECKING:
    from BLOOM_VOICE.backend.models.voice_session_model import VoiceSession


class VoiceSessionEvent(Base):
    __tablename__ = "voice_session_events"

    id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True), primary_key=True, default=uuid.uuid4
    )
    session_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("voice_sessions.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    event_type: Mapped[str] = mapped_column(String(32), nullable=False)
    sentence_index: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    event_metadata: Mapped[dict[str, Any] | None] = mapped_column(
        JSON().with_variant(JSONB(), "postgresql"), nullable=True
    )
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        default=lambda: datetime.now(timezone.utc),
        nullable=False,
    )

    session: Mapped["VoiceSession"] = relationship(back_populates="events")


__all__ = ["VoiceSessionEvent"]
