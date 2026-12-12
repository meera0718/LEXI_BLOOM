"""Pydantic schemas for dyslexia-friendly reading preferences."""

from datetime import datetime
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field, model_validator

from BLOOM_READER.backend.validators.content_validator import (
    validate_reading_preference_values,
)


class ReadingPreferenceResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    user_id: UUID
    preferred_font_family: str
    font_size: int
    font_weight: int
    line_spacing: float
    letter_spacing: float
    word_spacing: float
    text_alignment: str
    paragraph_width: int
    text_color: str
    background_color: str
    reading_ruler_enabled: bool
    reading_focus_mode: str
    keyword_highlighting_enabled: bool
    updated_at: datetime


class ReadingPreferenceUpdateRequest(BaseModel):
    preferred_font_family: str | None = Field(default=None, max_length=64)
    font_size: int | None = None
    font_weight: int | None = None
    line_spacing: float | None = None
    letter_spacing: float | None = None
    word_spacing: float | None = None
    text_alignment: str | None = Field(default=None, max_length=16)
    paragraph_width: int | None = None
    text_color: str | None = Field(default=None, max_length=16)
    background_color: str | None = Field(default=None, max_length=16)
    reading_ruler_enabled: bool | None = None
    reading_focus_mode: str | None = Field(default=None, max_length=32)
    keyword_highlighting_enabled: bool | None = None

    @model_validator(mode="after")
    def validate_bounds_and_allowlists(self) -> "ReadingPreferenceUpdateRequest":
        provided = self.model_dump(exclude_none=True)
        validate_reading_preference_values(provided)
        return self


__all__ = ["ReadingPreferenceResponse", "ReadingPreferenceUpdateRequest"]
