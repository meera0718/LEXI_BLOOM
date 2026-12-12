"""Pydantic schemas for BLOOM_READER extraction status, jobs, and reprocessing."""

from datetime import datetime
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field


class ExtractionJobResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    document_id: UUID
    status: str
    processing_stage: str
    progress_percentage: int
    attempt_count: int
    error_code: str | None = None
    error_message: str | None = None
    started_at: datetime | None = None
    completed_at: datetime | None = None
    created_at: datetime
    updated_at: datetime


class ExtractionStatusResponse(BaseModel):
    document_id: UUID
    processing_status: str
    extraction_status: str
    page_count: int
    warnings: list[str] = Field(default_factory=list)
    latest_job: ExtractionJobResponse | None = None


class ReprocessRequest(BaseModel):
    ocr_language: str | None = Field(
        default=None,
        min_length=2,
        max_length=16,
        description="Optional ISO 639-2 OCR language code (e.g. 'eng').",
    )


class ReprocessResponse(BaseModel):
    document_id: UUID
    job_id: UUID
    status: str
    message: str = "Document reprocessing has been queued."


__all__ = [
    "ExtractionJobResponse",
    "ExtractionStatusResponse",
    "ReprocessRequest",
    "ReprocessResponse",
]
