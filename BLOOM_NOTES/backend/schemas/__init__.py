"""Pydantic schemas for BLOOM_NOTES REST API."""

from datetime import datetime
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field

from BLOOM_NOTES.backend.types import (
    NoteAnnotationType,
    NoteContentFormat,
    NoteDetailLevel,
    NoteExportFormat,
    NoteGenerationMode,
    NoteSourceType,
    NoteTemplateType,
)
from SHARED.api_contracts import PaginationMeta


class NoteTagCreateRequest(BaseModel):
    name: str = Field(..., min_length=1, max_length=64)


class NoteTagUpdateRequest(BaseModel):
    name: str = Field(..., min_length=1, max_length=64)


class NoteTagResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    user_id: UUID
    name: str
    created_at: datetime


class NoteFolderCreateRequest(BaseModel):
    name: str = Field(..., min_length=1, max_length=120)
    description: str | None = Field(default=None, max_length=500)
    parent_folder_id: UUID | None = None


class NoteFolderUpdateRequest(BaseModel):
    name: str | None = Field(default=None, min_length=1, max_length=120)
    description: str | None = Field(default=None, max_length=500)
    parent_folder_id: UUID | None = None


class NoteFolderResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    user_id: UUID
    name: str
    description: str | None = None
    parent_folder_id: UUID | None = None
    created_at: datetime
    updated_at: datetime


class NoteFolderListResponse(BaseModel):
    items: list[NoteFolderResponse]


class NoteTagListResponse(BaseModel):
    items: list[NoteTagResponse]


class NoteAnnotationCreateRequest(BaseModel):
    selected_text: str = Field(..., min_length=1, max_length=2000)
    annotation_type: NoteAnnotationType = NoteAnnotationType.HIGHLIGHT
    annotation_content: str = Field(default="", max_length=3000)
    start_position: int | None = Field(default=None, ge=0)
    end_position: int | None = Field(default=None, ge=0)
    source_document_id: UUID | None = None
    source_page_number: int | None = Field(default=None, ge=1)


class NoteAnnotationUpdateRequest(BaseModel):
    selected_text: str | None = Field(default=None, min_length=1, max_length=2000)
    annotation_type: NoteAnnotationType | None = None
    annotation_content: str | None = Field(default=None, max_length=3000)
    start_position: int | None = Field(default=None, ge=0)
    end_position: int | None = Field(default=None, ge=0)


class NoteAnnotationResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    note_id: UUID
    user_id: UUID
    selected_text: str
    annotation_type: str
    annotation_content: str
    start_position: int | None = None
    end_position: int | None = None
    source_document_id: UUID | None = None
    source_page_number: int | None = None
    created_at: datetime
    updated_at: datetime


class NoteSourceInput(BaseModel):
    source_type: NoteSourceType = NoteSourceType.MANUAL
    source_id: UUID | None = None
    source_page_number: int | None = Field(default=None, ge=1)
    source_reference: str | None = Field(default=None, max_length=500)


class NoteSourceResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    note_id: UUID
    source_type: str
    source_id: UUID | None = None
    source_page_number: int | None = None
    source_reference: str | None = None
    created_at: datetime


class NoteCreateRequest(BaseModel):
    title: str = Field(..., min_length=1, max_length=255)
    content: str = ""
    content_format: NoteContentFormat = NoteContentFormat.HTML
    template_type: NoteTemplateType = NoteTemplateType.GENERAL
    description: str | None = Field(default=None, max_length=600)
    folder_id: UUID | None = None
    tag_ids: list[UUID] = Field(default_factory=list)
    is_pinned: bool = False
    is_favourite: bool = False
    sources: list[NoteSourceInput] = Field(default_factory=list)


class NoteUpdateRequest(BaseModel):
    title: str | None = Field(default=None, min_length=1, max_length=255)
    content: str | None = None
    content_format: NoteContentFormat | None = None
    template_type: NoteTemplateType | None = None
    description: str | None = Field(default=None, max_length=600)
    folder_id: UUID | None = None
    clear_folder: bool = False
    tag_ids: list[UUID] | None = None
    expected_version: int | None = Field(default=None, ge=1)
    is_pinned: bool | None = None
    is_favourite: bool | None = None
    is_archived: bool | None = None


class NoteToggleFlagRequest(BaseModel):
    value: bool | None = None


class NoteResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    user_id: UUID
    folder_id: UUID | None = None
    title: str
    content: str
    content_format: str
    template_type: str
    description: str | None = None
    version: int
    is_pinned: bool
    is_favourite: bool
    is_archived: bool
    tags: list[NoteTagResponse] = Field(default_factory=list)
    annotations: list[NoteAnnotationResponse] = Field(default_factory=list)
    sources: list[NoteSourceResponse] = Field(default_factory=list)
    created_at: datetime
    updated_at: datetime


class NoteSummaryResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    user_id: UUID
    folder_id: UUID | None = None
    title: str
    content_format: str
    template_type: str
    description: str | None = None
    version: int
    is_pinned: bool
    is_favourite: bool
    is_archived: bool
    tags: list[NoteTagResponse] = Field(default_factory=list)
    created_at: datetime
    updated_at: datetime


class NoteListResponse(BaseModel):
    items: list[NoteSummaryResponse]
    pagination: PaginationMeta


class NoteDeleteResponse(BaseModel):
    note_id: UUID
    deleted: bool = True


class NoteGenerateRequest(BaseModel):
    title: str | None = Field(default=None, max_length=255)
    source_type: NoteSourceType = NoteSourceType.TEXT
    source_id: UUID | None = None
    source_page_number: int | None = Field(default=None, ge=1)
    source_text: str | None = None
    generation_mode: NoteGenerationMode = NoteGenerationMode.DETAILED
    detail_level: NoteDetailLevel = NoteDetailLevel.STANDARD
    template_type: NoteTemplateType | None = None
    folder_id: UUID | None = None
    language: str = Field(default="English", min_length=2, max_length=32)
    instructions: str | None = Field(default=None, max_length=500)


class NoteGenerationJobResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    user_id: UUID
    note_id: UUID | None = None
    source_type: str
    source_reference: str | None = None
    generation_mode: str
    detail_level: str
    status: str
    error_message: str | None = None
    created_at: datetime
    completed_at: datetime | None = None


class NoteGenerateResponse(BaseModel):
    job: NoteGenerationJobResponse
    note: NoteResponse | None = None


class NoteExportRequest(BaseModel):
    export_format: NoteExportFormat = NoteExportFormat.PDF


class NotePreferenceResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    user_id: UUID
    font_family: str
    font_size: int
    line_spacing: float
    letter_spacing: float
    paragraph_spacing: float
    reading_width: int
    theme: str
    focus_mode: bool
    updated_at: datetime


class NotePreferenceUpdateRequest(BaseModel):
    font_family: str | None = Field(default=None, min_length=2, max_length=80)
    font_size: int | None = Field(default=None, ge=12, le=34)
    line_spacing: float | None = Field(default=None, ge=1.1, le=3.0)
    letter_spacing: float | None = Field(default=None, ge=0.0, le=0.25)
    paragraph_spacing: float | None = Field(default=None, ge=0.4, le=2.5)
    reading_width: int | None = Field(default=None, ge=45, le=120)
    theme: str | None = Field(default=None, min_length=2, max_length=32)
    focus_mode: bool | None = None


__all__ = [
    "NoteAnnotationCreateRequest",
    "NoteAnnotationResponse",
    "NoteAnnotationUpdateRequest",
    "NoteCreateRequest",
    "NoteDeleteResponse",
    "NoteExportRequest",
    "NoteFolderCreateRequest",
    "NoteFolderListResponse",
    "NoteFolderResponse",
    "NoteFolderUpdateRequest",
    "NoteGenerateRequest",
    "NoteGenerateResponse",
    "NoteGenerationJobResponse",
    "NoteListResponse",
    "NotePreferenceResponse",
    "NotePreferenceUpdateRequest",
    "NoteResponse",
    "NoteSourceInput",
    "NoteSourceResponse",
    "NoteSummaryResponse",
    "NoteTagCreateRequest",
    "NoteTagListResponse",
    "NoteTagResponse",
    "NoteTagUpdateRequest",
    "NoteToggleFlagRequest",
    "NoteUpdateRequest",
]
