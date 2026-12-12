"""SQLAlchemy model for BLOOM_SIMPLIFY background/tracked simplification jobs."""

from datetime import datetime, timezone
from typing import TYPE_CHECKING
import uuid

from sqlalchemy import DateTime, ForeignKey, Index, Integer, String, Uuid
from sqlalchemy.orm import Mapped, mapped_column, relationship

from BACKEND.app.core.database import Base
from SHARED.constants import ProcessingStage, ProcessingStatus

if TYPE_CHECKING:
    from BLOOM_SIMPLIFY.backend.models.simplification_result_model import (
        SimplificationResult,
    )


class SimplificationJob(Base):
    __tablename__ = "simplification_jobs"
    __table_args__ = (
        Index("ix_simplification_jobs_user_created", "user_id", "created_at"),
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
    status: Mapped[str] = mapped_column(
        String(32), nullable=False, default=ProcessingStatus.QUEUED.value, index=True
    )
    simplification_mode: Mapped[str] = mapped_column(String(32), nullable=False)
    source_type: Mapped[str] = mapped_column(String(32), nullable=False, default="text")
    source_document_id: Mapped[uuid.UUID | None] = mapped_column(
        Uuid(as_uuid=True), nullable=True, index=True
    )
    source_page_number: Mapped[int | None] = mapped_column(Integer, nullable=True)
    source_section_id: Mapped[str | None] = mapped_column(String(64), nullable=True)
    input_character_count: Mapped[int] = mapped_column(Integer, nullable=False)
    processing_stage: Mapped[str] = mapped_column(
        String(64), nullable=False, default=ProcessingStage.UPLOADED.value
    )
    error_code: Mapped[str | None] = mapped_column(String(64), nullable=True)
    error_message: Mapped[str | None] = mapped_column(String(500), nullable=True)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        default=lambda: datetime.now(timezone.utc),
        nullable=False,
    )
    started_at: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True), nullable=True
    )
    completed_at: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True), nullable=True
    )

    result: Mapped["SimplificationResult | None"] = relationship(
        back_populates="job",
        uselist=False,
        cascade="all, delete-orphan",
    )


__all__ = ["SimplificationJob"]
