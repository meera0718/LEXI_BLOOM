"""Pydantic schemas for BLOOM_SIMPLIFY user preferences."""

from datetime import datetime
from uuid import UUID

from pydantic import BaseModel, ConfigDict

from BLOOM_SIMPLIFY.backend.types import SimplificationMode, SimplifyOutputStyle


class SimplificationPreferenceResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    user_id: UUID
    default_simplification_mode: str
    preserve_technical_terms: bool
    include_vocabulary_support: bool
    include_concept_explanations: bool
    preferred_output_style: str
    updated_at: datetime


class SimplificationPreferenceUpdateRequest(BaseModel):
    default_simplification_mode: SimplificationMode | None = None
    preserve_technical_terms: bool | None = None
    include_vocabulary_support: bool | None = None
    include_concept_explanations: bool | None = None
    preferred_output_style: SimplifyOutputStyle | None = None


__all__ = [
    "SimplificationPreferenceResponse",
    "SimplificationPreferenceUpdateRequest",
]
