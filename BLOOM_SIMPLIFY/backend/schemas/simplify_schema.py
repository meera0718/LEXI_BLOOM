"""Pydantic schemas for BLOOM_SIMPLIFY requests, jobs, results, comparison, and history."""

from datetime import datetime
from typing import Any
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field

from BLOOM_SIMPLIFY.backend.types import (
    ConceptExplanationItem,
    DifficultTermItem,
    SimplificationMode,
    SimplifySourceType,
)
from SHARED.api_contracts import PaginationMeta


class SimplificationCreateRequest(BaseModel):
    source_text: str = Field(..., min_length=1)
    simplification_mode: SimplificationMode | None = Field(
        default=None,
        description="Target mode ('simple', 'very_simple', 'balanced'). Uses saved preference if omitted.",
    )
    source_type: SimplifySourceType = Field(default=SimplifySourceType.TEXT)
    source_document_id: UUID | None = Field(default=None)
    source_page_number: int | None = Field(default=None, ge=1)
    source_section_id: str | None = Field(default=None, max_length=64)
    async_mode: bool = Field(
        default=False,
        description="When true, queues background execution and returns 202 with job_id for polling.",
    )


class SimplificationJobResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    status: str
    simplification_mode: str
    source_type: str
    source_document_id: UUID | None = None
    source_page_number: int | None = None
    source_section_id: str | None = None
    input_character_count: int
    processing_stage: str
    error_code: str | None = None
    error_message: str | None = None
    created_at: datetime
    started_at: datetime | None = None
    completed_at: datetime | None = None


class SimplificationResultResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    job_id: UUID
    source_document_id: UUID | None = None
    source_page_number: int | None = None
    source_section_id: str | None = None
    original_text: str
    simplified_text: str
    simplification_mode: str
    key_concepts: list[str]
    difficult_terms: list[DifficultTermItem]
    explanation_notes: list[ConceptExplanationItem]
    warnings: list[str]
    provider_metadata: dict[str, Any]
    created_at: datetime
    updated_at: datetime


class SimplificationSubmitResponse(BaseModel):
    job: SimplificationJobResponse
    result: SimplificationResultResponse | None = None


class SimplificationHistoryItem(BaseModel):
    id: UUID
    job_id: UUID
    simplification_mode: str
    source_document_id: UUID | None = None
    source_page_number: int | None = None
    source_section_id: str | None = None
    original_preview: str
    simplified_preview: str
    created_at: datetime


class SimplificationHistoryListResponse(BaseModel):
    items: list[SimplificationHistoryItem]
    pagination: PaginationMeta


class CompareRequest(BaseModel):
    result_id: UUID


class AlignedParagraphPair(BaseModel):
    index: int
    original: str
    simplified: str


class SimplificationCompareResponse(BaseModel):
    result_id: UUID
    simplification_mode: str
    original_text: str
    simplified_text: str
    paragraph_pairs: list[AlignedParagraphPair]
    key_concepts: list[str]
    warnings: list[str]


class RegenerateRequest(BaseModel):
    simplification_mode: SimplificationMode | None = None


class DeleteHistoryResponse(BaseModel):
    result_id: UUID
    deleted: bool = True
    message: str = "Simplification result deleted."


__all__ = [
    "AlignedParagraphPair",
    "CompareRequest",
    "DeleteHistoryResponse",
    "RegenerateRequest",
    "SimplificationCompareResponse",
    "SimplificationCreateRequest",
    "SimplificationHistoryItem",
    "SimplificationHistoryListResponse",
    "SimplificationJobResponse",
    "SimplificationResultResponse",
    "SimplificationSubmitResponse",
]
