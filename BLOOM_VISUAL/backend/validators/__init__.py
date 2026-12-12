"""Graph structure and input validation for BLOOM_VISUAL."""

from BLOOM_VISUAL.backend.config import VisualSettings, get_visual_settings
from BLOOM_VISUAL.backend.exceptions import (
    InvalidVisualizationInput,
    VisualizationStructureError,
)
from BLOOM_VISUAL.backend.types import AIEdgePayload, AINodePayload


def validate_generation_text(
    *, source_text: str, settings: VisualSettings | None = None
) -> str:
    cfg = settings or get_visual_settings()
    cleaned = (source_text or "").replace("\r\n", "\n").replace("\r", "\n").strip()
    if len(cleaned) < cfg.min_input_chars:
        raise InvalidVisualizationInput(
            f"Source text must contain at least {cfg.min_input_chars} non-whitespace characters."
        )
    if len(cleaned) > cfg.max_input_chars:
        raise InvalidVisualizationInput(
            f"Source text ({len(cleaned)} chars) exceeds maximum allowed {cfg.max_input_chars} characters."
        )
    return cleaned


def validate_diagram_structure(
    *,
    nodes: list[AINodePayload],
    edges: list[AIEdgePayload],
    settings: VisualSettings | None = None,
) -> None:
    cfg = settings or get_visual_settings()
    if not nodes:
        raise VisualizationStructureError("A diagram must contain at least one node.")
    if len(nodes) > cfg.max_nodes:
        raise VisualizationStructureError(
            f"Diagram contains {len(nodes)} nodes, exceeding limit of {cfg.max_nodes}."
        )
    if len(edges) > cfg.max_edges:
        raise VisualizationStructureError(
            f"Diagram contains {len(edges)} edges, exceeding limit of {cfg.max_edges}."
        )

    seen_nodes: set[str] = set()
    for node in nodes:
        if node.node_identifier in seen_nodes:
            raise VisualizationStructureError(
                f"Duplicate node identifier '{node.node_identifier}'."
            )
        seen_nodes.add(node.node_identifier)

    seen_edges: set[str] = set()
    for edge in edges:
        if edge.edge_identifier in seen_edges:
            raise VisualizationStructureError(
                f"Duplicate edge identifier '{edge.edge_identifier}'."
            )
        seen_edges.add(edge.edge_identifier)
        if edge.source_node_identifier not in seen_nodes:
            raise VisualizationStructureError(
                f"Edge '{edge.edge_identifier}' references missing source node '{edge.source_node_identifier}'."
            )
        if edge.target_node_identifier not in seen_nodes:
            raise VisualizationStructureError(
                f"Edge '{edge.edge_identifier}' references missing target node '{edge.target_node_identifier}'."
            )


__all__ = ["validate_diagram_structure", "validate_generation_text"]
