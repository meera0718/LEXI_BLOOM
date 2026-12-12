"""SQLAlchemy models for BLOOM_LENS jobs, transformation runs, results, and preferences."""

from datetime import datetime, timezone
from typing import Any
import uuid

from sqlalchemy import (
    DateTime,
    ForeignKey,
    Index,
    Integer,
    JSON,
    String,
    Text,
    Uuid,
)
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.orm import Mapped, mapped_column, relationship

from BACKEND.app.core.database import Base
from BLOOM_LENS.backend.types import LensJobStatus, LensRunStatus


class LensJob(Base):
    __tablename__ = "lens_jobs"
    __table_args__ = (
        Index("ix_lens_jobs_user_created", "user_id", "created_at"),
        Index("ix_lens_jobs_user_status", "user_id", "status"),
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
    source_type: Mapped[str] = mapped_column(String(32), nullable=False)
    source_id: Mapped[uuid.UUID | None] = mapped_column(
        Uuid(as_uuid=True), nullable=True, index=True
    )
    source_title: Mapped[str] = mapped_column(String(255), nullable=False)
    source_metadata: Mapped[dict[str, Any]] = mapped_column(
        JSON().with_variant(JSONB(), "postgresql"), nullable=False, default=dict
    )
    source_snapshot_reference: Mapped[str] = mapped_column(Text, nullable=False, default="")
    selected_transformations: Mapped[list[str]] = mapped_column(
        JSON().with_variant(JSONB(), "postgresql"), nullable=False, default=list
    )
    preset: Mapped[str | None] = mapped_column(String(64), nullable=True)
    configuration: Mapped[dict[str, Any]] = mapped_column(
        JSON().with_variant(JSONB(), "postgresql"), nullable=False, default=dict
    )
    status: Mapped[str] = mapped_column(
        String(32), nullable=False, default=LensJobStatus.PENDING.value
    )
    progress: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=lambda: datetime.now(timezone.utc), nullable=False
    )
    started_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    completed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    cancelled_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    error_message: Mapped[str | None] = mapped_column(Text, nullable=True)

    transformation_runs: Mapped[list["LensTransformationRun"]] = relationship(
        back_populates="job",
        cascade="all, delete-orphan",
        order_by="LensTransformationRun.id.asc()",
    )
    results: Mapped[list["LensResult"]] = relationship(
        back_populates="job",
        cascade="all, delete-orphan",
        order_by="LensResult.created_at.asc()",
    )


class LensTransformationRun(Base):
    __tablename__ = "lens_transformation_runs"
    __table_args__ = (
        Index("ix_lens_runs_job_id", "lens_job_id"),
    )

    id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True), primary_key=True, default=uuid.uuid4
    )
    lens_job_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("lens_jobs.id", ondelete="CASCADE"),
        nullable=False,
    )
    transformation_type: Mapped[str] = mapped_column(String(64), nullable=False)
    status: Mapped[str] = mapped_column(
        String(32), nullable=False, default=LensRunStatus.PENDING.value
    )
    progress: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    input_reference: Mapped[dict[str, Any]] = mapped_column(
        JSON().with_variant(JSONB(), "postgresql"), nullable=False, default=dict
    )
    output_feature: Mapped[str | None] = mapped_column(String(64), nullable=True)
    output_reference: Mapped[str | None] = mapped_column(String(255), nullable=True)
    error_code: Mapped[str | None] = mapped_column(String(64), nullable=True)
    error_message: Mapped[str | None] = mapped_column(Text, nullable=True)
    retry_count: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    started_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    completed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)

    job: Mapped["LensJob"] = relationship(back_populates="transformation_runs")
    result: Mapped["LensResult | None"] = relationship(
        back_populates="transformation_run",
        uselist=False,
    )


class LensResult(Base):
    __tablename__ = "lens_results"
    __table_args__ = (Index("ix_lens_results_job_id", "lens_job_id"),)

    id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True), primary_key=True, default=uuid.uuid4
    )
    lens_job_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("lens_jobs.id", ondelete="CASCADE"),
        nullable=False,
    )
    transformation_run_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("lens_transformation_runs.id", ondelete="CASCADE"),
        nullable=False,
        unique=True,
    )
    result_type: Mapped[str] = mapped_column(String(64), nullable=False)
    result_reference: Mapped[str] = mapped_column(String(255), nullable=False)
    result_metadata: Mapped[dict[str, Any]] = mapped_column(
        JSON().with_variant(JSONB(), "postgresql"), nullable=False, default=dict
    )
    provenance_metadata: Mapped[dict[str, Any]] = mapped_column(
        JSON().with_variant(JSONB(), "postgresql"), nullable=False, default=dict
    )
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=lambda: datetime.now(timezone.utc), nullable=False
    )

    job: Mapped["LensJob"] = relationship(back_populates="results")
    transformation_run: Mapped["LensTransformationRun"] = relationship(
        back_populates="result"
    )


class LensPreference(Base):
    __tablename__ = "lens_preferences"

    id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True), primary_key=True, default=uuid.uuid4
    )
    user_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("users.id", ondelete="CASCADE"),
        nullable=False,
        unique=True,
    )
    default_preset: Mapped[str] = mapped_column(
        String(64), nullable=False, default="complete_learning_pack"
    )
    default_transformations: Mapped[list[str]] = mapped_column(
        JSON().with_variant(JSONB(), "postgresql"), nullable=False, default=list
    )
    preferred_detail_level: Mapped[str] = mapped_column(
        String(32), nullable=False, default="standard"
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        default=lambda: datetime.now(timezone.utc),
        onupdate=lambda: datetime.now(timezone.utc),
        nullable=False,
    )


__all__ = [
    "LensJob",
    "LensPreference",
    "LensResult",
    "LensTransformationRun",
]
