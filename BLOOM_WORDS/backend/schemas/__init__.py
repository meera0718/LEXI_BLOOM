"""Pydantic schemas for BLOOM_WORDS REST API."""

from datetime import datetime
from typing import Any
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field

from BLOOM_WORDS.backend.types import (
    FlashcardReviewOutcome,
    VocabularyReviewStatus,
    VocabularySourceType,
)
from SHARED.api_contracts import PaginationMeta


class WordExploreRequest(BaseModel):
    word: str = Field(min_length=1, max_length=120)
    context_sentence: str | None = Field(default=None, max_length=2000)
    language: str = Field(default="English", min_length=2, max_length=32)
    source_type: VocabularySourceType = VocabularySourceType.MANUAL
    source_document_id: UUID | None = None
    source_result_id: UUID | None = None
    source_quiz_id: UUID | None = None
    source_page_number: int | None = Field(default=None, ge=1)
    save_to_bank: bool = False


class VocabularyEntryCreateRequest(BaseModel):
    word: str = Field(min_length=1, max_length=120)
    language: str = Field(default="English", min_length=2, max_length=32)
    part_of_speech: str = Field(default="noun", min_length=1, max_length=64)
    simple_definition: str = Field(min_length=2, max_length=500)
    detailed_definition: str | None = Field(default=None, max_length=1200)
    context_sentence: str | None = Field(default=None, max_length=2000)
    context_meaning: str | None = Field(default=None, max_length=700)
    example_simple: str | None = Field(default=None, max_length=400)
    category: str = Field(default="personal", min_length=1, max_length=64)
    personal_notes: str | None = Field(default=None, max_length=2000)
    is_difficult: bool = False
    is_saved: bool = True
    collection_id: UUID | None = None


class VocabularyEntryUpdateRequest(BaseModel):
    personal_notes: str | None = Field(default=None, max_length=2000)
    is_difficult: bool | None = None
    is_saved: bool | None = None
    category: str | None = Field(default=None, min_length=1, max_length=64)
    review_status: VocabularyReviewStatus | None = None


class VocabularySaveRequest(BaseModel):
    is_saved: bool = True
    collection_id: UUID | None = None


class PronunciationMetadataResponse(BaseModel):
    pronunciation_guide: str
    phonetic_transcription: str | None = None
    ipa_available: bool = False
    audio_available: bool = False
    tts_provider: str = "bloom_voice_client_tts"
    tts_text: str
    language: str
    note: str


class VocabularyEntryResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    user_id: UUID
    word: str
    normalized_word: str
    language: str
    part_of_speech: str
    simple_definition: str
    detailed_definition: str
    context_sentence: str | None
    context_meaning: str
    context_explanation: dict[str, Any]
    simpler_sentence: str | None
    alternative_meanings: list[str]
    example_sentences: dict[str, Any]
    pronunciation_metadata: dict[str, Any]
    syllable_breakdown: dict[str, Any]
    word_forms: dict[str, Any]
    learning_tips: dict[str, Any]
    category: str
    difficulty_level: str
    is_saved: bool
    is_difficult: bool
    review_status: str
    personal_notes: str | None
    source_type: str
    source_document_id: UUID | None
    source_result_id: UUID | None
    source_quiz_id: UUID | None
    source_page_number: int | None
    source_reference_metadata: dict[str, Any]
    review_count: int
    correct_streak: int
    next_review_at: datetime | None
    last_reviewed_at: datetime | None
    collection_ids: list[UUID] = Field(default_factory=list)
    created_at: datetime
    updated_at: datetime


class VocabularyEntryListResponse(BaseModel):
    items: list[VocabularyEntryResponse]
    pagination: PaginationMeta


class VocabularyDeleteResponse(BaseModel):
    deleted: bool = True
    entry_id: UUID


class CollectionCreateRequest(BaseModel):
    name: str = Field(min_length=1, max_length=120)
    description: str | None = Field(default=None, max_length=500)
    color_tag: str = Field(default="#2563EB", min_length=4, max_length=32)


class CollectionUpdateRequest(BaseModel):
    name: str | None = Field(default=None, min_length=1, max_length=120)
    description: str | None = Field(default=None, max_length=500)
    color_tag: str | None = Field(default=None, min_length=4, max_length=32)


class CollectionEntryAttachRequest(BaseModel):
    entry_id: UUID


class VocabularyCollectionResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    user_id: UUID
    name: str
    description: str | None
    color_tag: str
    entry_count: int = 0
    created_at: datetime
    updated_at: datetime


class VocabularyCollectionListResponse(BaseModel):
    items: list[VocabularyCollectionResponse]


class CollectionDeleteResponse(BaseModel):
    deleted: bool = True
    collection_id: UUID


class FlashcardSessionCreateRequest(BaseModel):
    title: str | None = Field(default=None, max_length=200)
    collection_id: UUID | None = None
    only_saved: bool = True
    only_due: bool = False
    only_difficult: bool = False
    shuffle: bool = False
    limit: int = Field(default=20, ge=1, le=50)
    entry_ids: list[UUID] | None = None


class FlashcardReviewRequest(BaseModel):
    entry_id: UUID
    outcome: FlashcardReviewOutcome
    response_time_ms: int | None = Field(default=None, ge=0, le=3600000)


class StandaloneReviewRequest(BaseModel):
    entry_id: UUID
    outcome: FlashcardReviewOutcome
    response_time_ms: int | None = Field(default=None, ge=0, le=3600000)


class FlashcardSessionResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    user_id: UUID
    title: str
    collection_id: UUID | None
    entry_ids: list[str]
    cards: list[VocabularyEntryResponse] = Field(default_factory=list)
    current_index: int
    reviewed_count: int
    known_count: int
    needs_practice_count: int
    shuffled: bool
    status: str
    started_at: datetime
    completed_at: datetime | None
    created_at: datetime
    updated_at: datetime


class VocabularyReviewResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    user_id: UUID
    entry_id: UUID
    session_id: UUID | None
    outcome: str
    previous_status: str
    new_status: str
    scheduled_interval_days: int
    next_review_at: datetime
    response_time_ms: int | None
    reviewed_at: datetime
    updated_entry: VocabularyEntryResponse | None = None


class VocabularyStatisticsResponse(BaseModel):
    total_explored: int
    total_saved: int
    difficult_count: int
    new_count: int
    learning_count: int
    needs_practice_count: int
    revisit_count: int
    known_count: int
    mastered_count: int
    due_for_review_count: int
    total_reviews_completed: int
    known_reviews_count: int
    needs_practice_reviews_count: int
    accuracy_percentage: float
    total_collections: int


class VocabularyPreferenceResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    user_id: UUID
    preferred_language: str
    show_syllables_by_default: bool
    auto_pronounce: bool
    speech_rate: float
    font_size: int
    daily_review_goal: int
    updated_at: datetime


class VocabularyPreferenceUpdateRequest(BaseModel):
    preferred_language: str | None = Field(default=None, min_length=2, max_length=32)
    show_syllables_by_default: bool | None = None
    auto_pronounce: bool | None = None
    speech_rate: float | None = Field(default=None, ge=0.5, le=1.75)
    font_size: int | None = Field(default=None, ge=14, le=32)
    daily_review_goal: int | None = Field(default=None, ge=1, le=100)


__all__ = [
    "CollectionCreateRequest",
    "CollectionDeleteResponse",
    "CollectionEntryAttachRequest",
    "CollectionUpdateRequest",
    "FlashcardReviewRequest",
    "FlashcardSessionCreateRequest",
    "FlashcardSessionResponse",
    "PronunciationMetadataResponse",
    "StandaloneReviewRequest",
    "VocabularyCollectionListResponse",
    "VocabularyCollectionResponse",
    "VocabularyDeleteResponse",
    "VocabularyEntryCreateRequest",
    "VocabularyEntryListResponse",
    "VocabularyEntryResponse",
    "VocabularyEntryUpdateRequest",
    "VocabularyPreferenceResponse",
    "VocabularyPreferenceUpdateRequest",
    "VocabularyReviewResponse",
    "VocabularySaveRequest",
    "VocabularyStatisticsResponse",
    "WordExploreRequest",
]
