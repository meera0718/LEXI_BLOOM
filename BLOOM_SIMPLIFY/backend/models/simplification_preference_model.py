"""SQLAlchemy model for per-user simplification preferences."""

from datetime import datetime, timezone
import uuid

from sqlalchemy import Boolean, DateTime, ForeignKey, String, Uuid
from sqlalchemy.orm import Mapped, mapped_column

from BACKEND.app.core.database import Base
from BLOOM_SIMPLIFY.backend.types import SimplificationMode, SimplifyOutputStyle


class SimplificationPreference(Base):
    __tablename__ = "simplification_preferences"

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
    default_simplification_mode: Mapped[str] = mapped_column(
        String(32), nullable=False, default=SimplificationMode.SIMPLE.value
    )
    preserve_technical_terms: Mapped[bool] = mapped_column(
        Boolean, nullable=False, default=True
    )
    include_vocabulary_support: Mapped[bool] = mapped_column(
        Boolean, nullable=False, default=True
    )
    include_concept_explanations: Mapped[bool] = mapped_column(
        Boolean, nullable=False, default=True
    )
    preferred_output_style: Mapped[str] = mapped_column(
        String(32), nullable=False, default=SimplifyOutputStyle.PARAGRAPHS.value
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        default=lambda: datetime.now(timezone.utc),
        onupdate=lambda: datetime.now(timezone.utc),
        nullable=False,
    )


__all__ = ["SimplificationPreference"]
