"""Pydantic schemas for BLOOM_VISUAL generation, editing, revisions, export, and preferences."""

from datetime import datetime
from typing import Any, Literal
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field, field_validator

from BLOOM_VISUAL.backend.types import (
    AIEdgePayload,
    AINodePayload,
    DiagramComplexity,
    DiagramDetailLevel,
    DiagramExportFormat,
    DiagramType,
    VisualSourceType,
)
from SHARED.api_contracts import PaginationMeta


class VisualizationNodeResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    node_identifier: str
    node_type: str
    label: str
    description: str | None = None
    position_x: float
    position_y: float
    styling_metadata: dict[str, Any]


class VisualizationEdgeResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    edge_identifier: str
    source_node_identifier: str
    target_node_identifier: str
    relationship_label: str | None = None
    edge_type: str
    styling_metadata: dict[str, Any]


class VisualizationResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    user_id: UUID
    title: str
    diagram_type: str
    source_type: str
    source_document_id: UUID | None = None
    source_result_id: UUID | None = None
    source_page_number: int | None = None
    source_text_reference: str | None = None
    generation_instructions: str | None = None
    layout_metadata: dict[str, Any]
    generation_metadata: dict[str, Any]
    warnings: list[str]
    status: str
    nodes: list[VisualizationNodeResponse]
    edges: list[VisualizationEdgeResponse]
    created_at: datetime
    updated_at: datetime


class VisualizationSummaryItem(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    title: str
    diagram_type: str
    source_type: str
    source_document_id: UUID | None = None
    source_result_id: UUID | None = None
    status: str
    node_count: int = 0
    edge_count: int = 0
    created_at: datetime
    updated_at: datetime


class VisualizationListResponse(BaseModel):
    items: list[VisualizationSummaryItem]
    pagination: PaginationMeta


class VisualizationGenerateRequest(BaseModel):
    source_text: str | None = Field(default=None)
    title: str | None = Field(default=None, max_length=255)
    diagram_type: DiagramType | None = None
    complexity: DiagramComplexity | Literal["balanced"] | None = None
    detail_level: DiagramDetailLevel | None = None
    language: str | None = Field(default=None, min_length=2, max_length=32)
    instructions: str | None = Field(default=None, max_length=500)
    audience: Literal["beginner", "student", "advanced"] = "student"
    include_definitions: bool = True
    include_examples: bool = True
    include_formulas: bool = False
    include_relationships: bool = True
    page_start: int | None = Field(default=None, ge=1)
    page_end: int | None = Field(default=None, ge=1)
    source_type: VisualSourceType = Field(default=VisualSourceType.TEXT)
    source_document_id: UUID | None = None
    source_result_id: UUID | None = None
    source_page_number: int | None = Field(default=None, ge=1)

    @field_validator("complexity", mode="before")
    @classmethod
    def normalize_complexity(cls, v: Any) -> Any:
        if isinstance(v, str) and v.strip().lower() == "balanced":
            return DiagramComplexity.STANDARD
        return v


class VisualAIStatusResponse(BaseModel):
    ai_configured: bool
    ai_provider: str
    ai_model_default: str
    has_api_key: bool
    supported_providers: list[str]
    missing_variables: list[str]
    setup_message: str


class VisualizationPutRequest(BaseModel):
    title: str = Field(..., min_length=1, max_length=255)
    diagram_type: DiagramType
    layout_metadata: dict[str, Any] = Field(default_factory=dict)
    nodes: list[AINodePayload] = Field(..., min_length=1)
    edges: list[AIEdgePayload] = Field(default_factory=list)
    change_summary: str = Field(default="Updated diagram layout and nodes", max_length=255)


class VisualizationPatchRequest(BaseModel):
    title: str | None = Field(default=None, min_length=1, max_length=255)
    layout_metadata: dict[str, Any] | None = None
    nodes: list[AINodePayload] | None = None
    edges: list[AIEdgePayload] | None = None
    change_summary: str = Field(default="Edited diagram", max_length=255)


class VisualizationRevisionResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    visualization_id: UUID
    revision_number: int
    title: str
    snapshot_json: dict[str, Any]
    change_summary: str
    created_at: datetime


class VisualizationPreferenceResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    user_id: UUID
    default_diagram_type: str
    default_complexity: str
    default_detail_level: str
    preferred_language: str
    created_at: datetime
    updated_at: datetime


class VisualizationPreferenceUpdateRequest(BaseModel):
    default_diagram_type: DiagramType | None = None
    default_complexity: DiagramComplexity | None = None
    default_detail_level: DiagramDetailLevel | None = None
    preferred_language: str | None = Field(default=None, min_length=2, max_length=32)


class VisualizationExportRequest(BaseModel):
    format: DiagramExportFormat


class VisualizationDeleteResponse(BaseModel):
    visualization_id: UUID
    deleted: bool = True


__all__ = [
    "VisualAIStatusResponse",
    "VisualizationDeleteResponse",
    "VisualizationEdgeResponse",
    "VisualizationExportRequest",
    "VisualizationGenerateRequest",
    "VisualizationListResponse",
    "VisualizationNodeResponse",
    "VisualizationPatchRequest",
    "VisualizationPreferenceResponse",
    "VisualizationPreferenceUpdateRequest",
    "VisualizationPutRequest",
    "VisualizationResponse",
    "VisualizationRevisionResponse",
    "VisualizationSummaryItem",
]
