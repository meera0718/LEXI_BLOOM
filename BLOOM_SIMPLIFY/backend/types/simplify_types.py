"""Domain types and structured AI payload schemas for BLOOM_SIMPLIFY."""

from enum import StrEnum

from pydantic import BaseModel, Field


class SimplificationMode(StrEnum):
    SIMPLE = "simple"
    VERY_SIMPLE = "very_simple"
    BALANCED = "balanced"


class SimplifySourceType(StrEnum):
    TEXT = "text"
    READER_PASSAGE = "reader_passage"


class SimplifyOutputStyle(StrEnum):
    PARAGRAPHS = "paragraphs"
    BULLET_POINTS = "bullet_points"


class DifficultTermItem(BaseModel):
    word: str = Field(..., min_length=1, max_length=120)
    simple_definition: str = Field(..., min_length=1, max_length=500)
    contextual_meaning: str = Field(..., min_length=1, max_length=600)
    example_sentence: str | None = Field(default=None, max_length=500)


class ConceptExplanationItem(BaseModel):
    concept: str = Field(..., min_length=1, max_length=160)
    explanation: str = Field(..., min_length=1, max_length=800)


class StructuredSimplificationAIOutput(BaseModel):
    """Strict structured JSON schema required from AI_ENGINE for simplification."""

    simplified_text: str = Field(..., min_length=1)
    key_concepts: list[str] = Field(default_factory=list)
    difficult_terms: list[DifficultTermItem] = Field(default_factory=list)
    explanation_notes: list[ConceptExplanationItem] = Field(default_factory=list)
    warnings: list[str] = Field(default_factory=list)


__all__ = [
    "ConceptExplanationItem",
    "DifficultTermItem",
    "SimplificationMode",
    "SimplifyOutputStyle",
    "SimplifySourceType",
    "StructuredSimplificationAIOutput",
]
