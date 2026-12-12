"""Pydantic schemas for structured document content and page retrieval."""

from datetime import datetime
from typing import Any
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field


class DocumentPageResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    document_id: UUID
    page_number: int
    section_id: str
    extracted_text: str
    extraction_method: str
    ocr_used: bool
    ocr_engine: str | None = None
    ocr_language: str | None = None
    ocr_confidence: float | None = None
    processing_status: str
    page_metadata: dict[str, Any] | None = None
    created_at: datetime


class DocumentContentResponse(BaseModel):
    document_id: UUID
    original_filename: str
    original_format: str
    processing_status: str
    extraction_status: str
    page_count: int
    language: str | None = None
    warnings: list[str] = Field(default_factory=list)
    extracted_text: str
    pages: list[DocumentPageResponse]


__all__ = ["DocumentContentResponse", "DocumentPageResponse"]
