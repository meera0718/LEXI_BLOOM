"""Pydantic schemas for BLOOM_VOICE preferences and listening sessions."""

from datetime import datetime
from typing import Any
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field, model_validator

from BLOOM_VOICE.backend.exceptions import InvalidVoicePreference, InvalidVoiceSession
from BLOOM_VOICE.backend.types import (
    VoiceEventType,
    VoicePlaybackStatus,
    VoiceSourceType,
)
from SHARED.api_contracts import PaginationMeta


class VoicePreferenceResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    user_id: UUID
    preferred_voice_identifier: str | None = None
    preferred_language: str
    speech_rate: float
    pitch: float
    volume: float
    auto_scroll: bool
    sentence_highlighting: bool
    auto_continue: bool
    created_at: datetime
    updated_at: datetime


class VoicePreferenceUpdateRequest(BaseModel):
    preferred_voice_identifier: str | None = Field(default=None, max_length=255)
    preferred_language: str | None = Field(default=None, min_length=2, max_length=32)
    speech_rate: float | None = None
    pitch: float | None = None
    volume: float | None = None
    auto_scroll: bool | None = None
    sentence_highlighting: bool | None = None
    auto_continue: bool | None = None

    @model_validator(mode="after")
    def validate_bounds(self) -> "VoicePreferenceUpdateRequest":
        if self.speech_rate is not None and not (0.25 <= self.speech_rate <= 2.5):
            raise InvalidVoicePreference("speech_rate must be between 0.25 and 2.5.")
        if self.pitch is not None and not (0.5 <= self.pitch <= 2.0):
            raise InvalidVoicePreference("pitch must be between 0.5 and 2.0.")
        if self.volume is not None and not (0.0 <= self.volume <= 1.0):
            raise InvalidVoicePreference("volume must be between 0.0 and 1.0.")
        return self


class VoiceSessionCreateRequest(BaseModel):
    source_type: VoiceSourceType = Field(default=VoiceSourceType.TEXT)
    source_document_id: UUID | None = None
    source_result_id: UUID | None = None
    source_page_number: int | None = Field(default=None, ge=1)
    session_title: str = Field(..., min_length=1, max_length=255)
    total_sentences: int = Field(..., ge=1, le=5000)

    @model_validator(mode="after")
    def validate_source_refs(self) -> "VoiceSessionCreateRequest":
        if (
            self.source_type == VoiceSourceType.READER_DOCUMENT
            and self.source_document_id is None
        ):
            raise InvalidVoiceSession(
                "source_document_id is required when source_type is reader_document."
            )
        if (
            self.source_type == VoiceSourceType.SIMPLIFY_RESULT
            and self.source_result_id is None
        ):
            raise InvalidVoiceSession(
                "source_result_id is required when source_type is simplify_result."
            )
        return self


class VoiceSessionUpdateRequest(BaseModel):
    session_title: str | None = Field(default=None, min_length=1, max_length=255)
    playback_status: VoicePlaybackStatus | None = None


class VoiceSessionProgressRequest(BaseModel):
    current_sentence_index: int = Field(..., ge=0)
    playback_status: VoicePlaybackStatus | None = None
    event_type: VoiceEventType | None = None
    event_metadata: dict[str, Any] | None = None


class VoiceSessionResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    user_id: UUID
    source_type: str
    source_document_id: UUID | None = None
    source_result_id: UUID | None = None
    source_page_number: int | None = None
    session_title: str
    total_sentences: int
    current_sentence_index: int
    progress_percentage: float
    playback_status: str
    started_at: datetime | None = None
    last_position_at: datetime | None = None
    completed_at: datetime | None = None
    created_at: datetime
    updated_at: datetime
    resolved_text: str | None = None


class VoiceSessionListResponse(BaseModel):
    items: list[VoiceSessionResponse]
    pagination: PaginationMeta


class VoiceSessionDeleteResponse(BaseModel):
    session_id: UUID
    deleted: bool = True


__all__ = [
    "VoicePreferenceResponse",
    "VoicePreferenceUpdateRequest",
    "VoiceSessionCreateRequest",
    "VoiceSessionDeleteResponse",
    "VoiceSessionListResponse",
    "VoiceSessionProgressRequest",
    "VoiceSessionResponse",
    "VoiceSessionUpdateRequest",
]
