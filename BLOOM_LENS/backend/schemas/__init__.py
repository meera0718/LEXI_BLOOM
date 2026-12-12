"""Pydantic schemas for BLOOM_LENS REST API."""

from datetime import datetime
from typing import Any
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field

from BLOOM_LENS.backend.types import (
    LensExportFormat,
    LensPresetType,
    LensSourceType,
    LensTransformationType,
)
from SHARED.api_contracts import PaginationMeta


class LensSourceItemResponse(BaseModel):
    source_type: str
    source_id: str
    title: str
    subtitle: str
    page_count: int | None = None
    created_at: str


class LensSourceListResponse(BaseModel):
    items: list[LensSourceItemResponse]


class LensSourcePreviewResponse(BaseModel):
    source_type: str
    source_id: str
    source_document_id: str | None = None
    title: str
    page_count: int | None = None
    page_number: int | None = None
    preview_text: str
    metadata: dict[str, Any] = Field(default_factory=dict)


class LensPresetResponse(BaseModel):
    id: str
    name: str
    description: str
    transformations: list[str]


class LensPresetListResponse(BaseModel):
    items: list[LensPresetResponse]


class LensJobCreateRequest(BaseModel):
    source_type: LensSourceType
    source_id: UUID | None = None
    page_number: int | None = Field(default=None, ge=1)
    source_title: str | None = Field(default=None, max_length=255)
    source_text: str | None = None
    selection_boundaries: dict[str, Any] | None = None
    preset: LensPresetType | None = None
    transformations: list[LensTransformationType] = Field(default_factory=list)
    configuration: dict[str, Any] = Field(default_factory=dict)
    auto_start: bool = False
    async_execution: bool = False


class LensTransformationRunResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    lens_job_id: UUID
    transformation_type: str
    status: str
    progress: int
    input_reference: dict[str, Any]
    output_feature: str | None = None
    output_reference: str | None = None
    error_code: str | None = None
    error_message: str | None = None
    retry_count: int
    started_at: datetime | None = None
    completed_at: datetime | None = None


class LensResultResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    lens_job_id: UUID
    transformation_run_id: UUID
    result_type: str
    result_reference: str
    result_metadata: dict[str, Any]
    provenance_metadata: dict[str, Any]
    created_at: datetime


class LensJobResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    user_id: UUID
    source_type: str
    source_id: UUID | None = None
    source_title: str
    source_metadata: dict[str, Any]
    source_snapshot_reference: str
    selected_transformations: list[str]
    preset: str | None = None
    configuration: dict[str, Any]
    status: str
    progress: int
    created_at: datetime
    started_at: datetime | None = None
    completed_at: datetime | None = None
    cancelled_at: datetime | None = None
    error_message: str | None = None
    transformation_runs: list[LensTransformationRunResponse] = Field(default_factory=list)
    results: list[LensResultResponse] = Field(default_factory=list)


class LensJobSummaryResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    user_id: UUID
    source_type: str
    source_id: UUID | None = None
    source_title: str
    selected_transformations: list[str]
    preset: str | None = None
    status: str
    progress: int
    created_at: datetime
    completed_at: datetime | None = None


class LensJobListResponse(BaseModel):
    items: list[LensJobSummaryResponse]
    pagination: PaginationMeta


class LensJobProgressResponse(BaseModel):
    job_id: UUID
    status: str
    progress: int
    total_runs: int
    completed_runs: int
    failed_runs: int
    running_runs: int
    pending_runs: int
    cancelled_runs: int
    runs: list[LensTransformationRunResponse]


class LensJobStartRequest(BaseModel):
    async_execution: bool = False


class LensJobRetryRequest(BaseModel):
    transformation_run_id: UUID | None = None
    async_execution: bool = False


class LensExportRequest(BaseModel):
    export_format: LensExportFormat = LensExportFormat.PDF


class LensJobDeleteResponse(BaseModel):
    deleted: bool = True
    job_id: UUID


class LensPreferenceResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    user_id: UUID
    default_preset: str
    default_transformations: list[str]
    preferred_detail_level: str
    updated_at: datetime


class LensPreferenceUpdateRequest(BaseModel):
    default_preset: LensPresetType | None = None
    default_transformations: list[LensTransformationType] | None = None
    preferred_detail_level: str | None = Field(default=None, min_length=3, max_length=32)


__all__ = [
    "LensExportRequest",
    "LensJobCreateRequest",
    "LensJobDeleteResponse",
    "LensJobListResponse",
    "LensJobProgressResponse",
    "LensJobResponse",
    "LensJobRetryRequest",
    "LensJobStartRequest",
    "LensJobSummaryResponse",
    "LensPreferenceResponse",
    "LensPreferenceUpdateRequest",
    "LensPresetListResponse",
    "LensPresetResponse",
    "LensResultResponse",
    "LensSourceItemResponse",
    "LensSourceListResponse",
    "LensSourcePreviewResponse",
    "LensTransformationRunResponse",
]
