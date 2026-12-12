"""AI diagram generation prompt construction for BLOOM_VISUAL."""

from AI_ENGINE.safety import SAFETY_SYSTEM_PREAMBLE, wrap_untrusted_source_text
from BLOOM_VISUAL.backend.types import (
    DiagramComplexity,
    DiagramDetailLevel,
    DiagramType,
)

_DIAGRAM_INSTRUCTIONS: dict[DiagramType, str] = {
    DiagramType.MIND_MAP: (
        "DIAGRAM TYPE: MIND MAP — Use one 'central' root node for the core topic, "
        "'main_topic' nodes for major branches, and 'sub_topic' / 'detail' nodes radiating outward."
    ),
    DiagramType.CONCEPT_MAP: (
        "DIAGRAM TYPE: CONCEPT MAP — Represent ideas as 'concept' / 'main_topic' nodes "
        "connected by meaningful labeled edges (relationship_label such as 'causes', 'requires', 'produces')."
    ),
    DiagramType.FLOWCHART: (
        "DIAGRAM TYPE: FLOWCHART — Use 'start' and 'end' nodes, ordered 'process' nodes, "
        "and 'decision' nodes with directional labeled conditional paths ('Yes', 'No', etc.)."
    ),
    DiagramType.VISUAL_SUMMARY: (
        "DIAGRAM TYPE: VISUAL SUMMARY — Use a 'central' topic node linked to 'summary_group' "
        "categories and concise 'detail' nodes capturing key takeaways."
    ),
}


def build_diagram_prompts(
    *,
    source_text: str,
    diagram_type: DiagramType,
    complexity: DiagramComplexity,
    detail_level: DiagramDetailLevel,
    language: str = "English",
    instructions: str | None = None,
    audience: str = "student",
    include_definitions: bool = True,
    include_examples: bool = True,
    include_formulas: bool = False,
    include_relationships: bool = True,
    document_title: str | None = None,
) -> tuple[str, str]:
    extra_instructions = (
        f"\nUser focus instruction: {instructions.strip()}" if instructions and instructions.strip() else ""
    )
    feature_toggles = [
        f"Target audience: {audience}",
        f"Include key definitions: {'yes' if include_definitions else 'no'}",
        f"Include concrete examples from source: {'yes' if include_examples else 'no'}",
        f"Include formulas/equations if present in source: {'yes' if include_formulas else 'no'}",
        f"Emphasize explicit labeled relationships between concepts: {'yes' if include_relationships else 'no'}",
    ]
    if document_title:
        feature_toggles.append(f"Source document title: {document_title}")

    system_prompt = (
        f"{SAFETY_SYSTEM_PREAMBLE}\n\n"
        "You are LEXI BLOOM's structured educational diagram generator.\n"
        "NON-NEGOTIABLE MEANING PRESERVATION RULES:\n"
        "1. Every node and relationship must be grounded in <SOURCE_TEXT>.\n"
        "2. Do not invent unsupported facts, definitions, examples, or formulas. When [Page N] markers appear in <SOURCE_TEXT>, cite the page reference in node descriptions (e.g. '(Page 3)').\n"
        "3. Assign clean 2D coordinates (position_x, position_y) spaced roughly 220px horizontally and 150px vertically so nodes do not overlap.\n"
        "4. Ensure every edge references valid node_identifier values from nodes[] and all identifiers are unique.\n"
        "5. Output ONLY valid JSON matching this schema:\n"
        "{\n"
        '  "title": string,\n'
        '  "nodes": [{"node_identifier": string, "node_type": "central|main_topic|sub_topic|concept|detail|start|end|process|decision|summary_group", "label": string, "description": string | null, "position_x": number, "position_y": number, "styling_metadata": {}}],\n'
        '  "edges": [{"edge_identifier": string, "source_node_identifier": string, "target_node_identifier": string, "relationship_label": string | null, "edge_type": "default", "styling_metadata": {}}],\n'
        '  "layout_metadata": {"direction": "TB|LR|RADIAL"},\n'
        '  "warnings": [string]\n'
        "}\n\n"
        f"{_DIAGRAM_INSTRUCTIONS[diagram_type]}\n"
        f"Complexity: {complexity.value}. Detail level: {detail_level.value}. Output language: {language}.\n"
        + "\n".join(feature_toggles)
        + f"{extra_instructions}"
    )

    user_prompt = (
        "Generate a structured, editable educational diagram from the following source content "
        "and return JSON only:\n\n"
        f"{wrap_untrusted_source_text(source_text)}"
    )
    return system_prompt, user_prompt


__all__ = ["build_diagram_prompts"]
