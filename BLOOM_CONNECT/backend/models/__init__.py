"""SQLAlchemy models for BLOOM_CONNECT registered on central Base."""

from datetime import datetime, timezone
import uuid

from sqlalchemy import (
    Boolean,
    DateTime,
    Float,
    ForeignKey,
    Index,
    Integer,
    String,
    Uuid,
)
from sqlalchemy.orm import Mapped, mapped_column

from BACKEND.app.core.database import Base


class ConnectSession(Base):
    """Persistent Chrome extension session backed by hashed opaque refresh tokens."""

    __tablename__ = "connect_sessions"
    __table_args__ = (
        Index("ix_connect_sessions_user_active", "user_id", "revoked_at"),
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
    refresh_token_hash: Mapped[str] = mapped_column(
        String(64), unique=True, nullable=False, index=True
    )
    device_label: Mapped[str] = mapped_column(
        String(120), nullable=False, default="Chrome Extension"
    )
    extension_version: Mapped[str] = mapped_column(
        String(32), nullable=False, default="0.1.0"
    )
    last_active_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        default=lambda: datetime.now(timezone.utc),
        nullable=False,
    )
    expires_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False
    )
    revoked_at: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True), nullable=True
    )
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        default=lambda: datetime.now(timezone.utc),
        nullable=False,
    )


class ConnectPreference(Base):
    """User-owned dyslexia-friendly appearance, speech, and privacy preferences for BLOOM CONNECT."""

    __tablename__ = "connect_preferences"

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
    font_family: Mapped[str] = mapped_column(
        String(64), nullable=False, default="Atkinson Hyperlegible"
    )
    font_size: Mapped[int] = mapped_column(Integer, nullable=False, default=18)
    line_spacing: Mapped[float] = mapped_column(Float, nullable=False, default=1.6)
    letter_spacing: Mapped[float] = mapped_column(Float, nullable=False, default=0.04)
    word_spacing: Mapped[float] = mapped_column(Float, nullable=False, default=0.12)
    theme: Mapped[str] = mapped_column(String(32), nullable=False, default="cream")
    default_simplification_mode: Mapped[str] = mapped_column(
        String(32), nullable=False, default="simple"
    )
    preferred_speech_rate: Mapped[float] = mapped_column(
        Float, nullable=False, default=0.9
    )
    selected_voice_uri: Mapped[str | None] = mapped_column(String(255), nullable=True)
    allow_page_extraction: Mapped[bool] = mapped_column(
        Boolean, nullable=False, default=True
    )
    save_history_in_app: Mapped[bool] = mapped_column(
        Boolean, nullable=False, default=True
    )
    open_links_in_new_tab: Mapped[bool] = mapped_column(
        Boolean, nullable=False, default=True
    )
    web_app_base_url: Mapped[str] = mapped_column(
        String(255), nullable=False, default="http://localhost:5173"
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


__all__ = ["ConnectPreference", "ConnectSession"]
