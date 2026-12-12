"""Domain enums and AI structured diagram contracts for BLOOM_VISUAL."""

from enum import StrEnum
from typing import Any

from pydantic import BaseModel, Field


class DiagramType(StrEnum):
    MIND_MAP = "mind_map"
    CONCEPT_MAP = "concept_map"
    FLOWCHART = "flowchart"
    VISUAL_SUMMARY = "visual_summary"


class DiagramNodeType(StrEnum):
    CENTRAL = "central"
    MAIN_TOPIC = "main_topic"
    SUB_TOPIC = "sub_topic"
    CONCEPT = "concept"
    DETAIL = "detail"
    START = "start"
    END = "end"
    PROCESS = "process"
    DECISION = "decision"
    SUMMARY_GROUP = "summary_group"


class DiagramComplexity(StrEnum):
    SIMPLE = "simple"
    STANDARD = "standard"
    DETAILED = "detailed"


class DiagramDetailLevel(StrEnum):
    CONCISE = "concise"
    BALANCED = "balanced"
    COMPREHENSIVE = "comprehensive"


class VisualSourceType(StrEnum):
    TEXT = "text"
    READER_DOCUMENT = "reader_document"
    SIMPLIFY_RESULT = "simplify_result"


class DiagramExportFormat(StrEnum):
    PNG = "png"
    SVG = "svg"
    PDF = "pdf"


class AINodePayload(BaseModel):
    node_identifier: str = Field(..., min_length=1, max_length=64)
    node_type: DiagramNodeType
    label: str = Field(..., min_length=1, max_length=200)
    description: str | None = Field(default=None, max_length=1000)
    position_x: float = 0.0
    position_y: float = 0.0
    styling_metadata: dict[str, Any] = Field(default_factory=dict)


class AIEdgePayload(BaseModel):
    edge_identifier: str = Field(..., min_length=1, max_length=64)
    source_node_identifier: str = Field(..., min_length=1, max_length=64)
    target_node_identifier: str = Field(..., min_length=1, max_length=64)
    relationship_label: str | None = Field(default=None, max_length=160)
    edge_type: str = Field(default="default", max_length=32)
    styling_metadata: dict[str, Any] = Field(default_factory=dict)


class StructuredDiagramAIOutput(BaseModel):
    title: str = Field(..., min_length=1, max_length=200)
    nodes: list[AINodePayload] = Field(..., min_length=1)
    edges: list[AIEdgePayload] = Field(default_factory=list)
    layout_metadata: dict[str, Any] = Field(default_factory=dict)
    warnings: list[str] = Field(default_factory=list)


__all__ = [
    "AIEdgePayload",
    "AINodePayload",
    "DiagramComplexity",
    "DiagramDetailLevel",
    "DiagramExportFormat",
    "DiagramNodeType",
    "DiagramType",
    "StructuredDiagramAIOutput",
    "VisualSourceType",
]
