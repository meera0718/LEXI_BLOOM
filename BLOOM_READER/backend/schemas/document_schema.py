"""Pydantic schemas for BLOOM_READER document upload, listing, and metadata endpoints."""

from datetime import datetime
from typing import Any
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field, model_validator

from SHARED.api_contracts import PaginationMeta


class DocumentMetadataResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    original_filename: str
    original_format: str
    mime_type: str
    file_size: int
    checksum: str
    storage_provider: str
    processing_status: str
    extraction_status: str
    page_count: int
    language: str | None = None
    warnings: list[str] | None = None
    processing_metadata: dict[str, Any] | None = None
    last_opened_at: datetime | None = None
    created_at: datetime
    updated_at: datetime

    @model_validator(mode="after")
    def populate_last_opened_at(self) -> "DocumentMetadataResponse":
        if self.last_opened_at is None and isinstance(self.processing_metadata, dict):
            raw = self.processing_metadata.get("last_opened_at")
            if isinstance(raw, str) and raw:
                try:
                    self.last_opened_at = datetime.fromisoformat(raw)
                except ValueError:
                    pass
        return self


class DocumentRenameRequest(BaseModel):
    filename: str = Field(..., min_length=1, max_length=255)


class DocumentUploadResponse(BaseModel):
    document: DocumentMetadataResponse
    job_id: UUID
    job_status: str
    message: str = "Document accepted and queued for extraction."


class DocumentListResponse(BaseModel):
    items: list[DocumentMetadataResponse]
    pagination: PaginationMeta


class DocumentDeleteResponse(BaseModel):
    document_id: UUID
    deleted: bool
    message: str = "Document and associated data deleted."


__all__ = [
    "DocumentDeleteResponse",
    "DocumentListResponse",
    "DocumentMetadataResponse",
    "DocumentRenameRequest",
    "DocumentUploadResponse",
]
