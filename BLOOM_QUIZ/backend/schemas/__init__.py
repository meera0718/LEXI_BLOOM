"""Pydantic schemas for BLOOM_QUIZ (strictly hiding correct answers before submission)."""

from datetime import datetime
from typing import Any
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field, model_validator

from BLOOM_QUIZ.backend.exceptions import InvalidQuizInput
from BLOOM_QUIZ.backend.types import (
    ExplanationTiming,
    QuestionType,
    QuizDifficulty,
    QuizSourceType,
)
from SHARED.api_contracts import PaginationMeta


class QuizGenerateRequest(BaseModel):
    source_text: str | None = None
    title: str | None = Field(default=None, max_length=255)
    question_count: int = Field(default=5, ge=1, le=20)
    question_types: list[QuestionType] = Field(
        default_factory=lambda: [
            QuestionType.MULTIPLE_CHOICE,
            QuestionType.TRUE_FALSE,
            QuestionType.FILL_IN_THE_BLANK,
        ],
        min_length=1,
    )
    difficulty: QuizDifficulty = QuizDifficulty.MEDIUM
    language: str = Field(default="English", min_length=2, max_length=32)
    show_explanations_mode: ExplanationTiming = ExplanationTiming.AFTER_EACH
    read_aloud_enabled: bool = False
    simplified_wording: bool = False
    instructions: str | None = Field(default=None, max_length=500)
    source_type: QuizSourceType = QuizSourceType.TEXT
    source_document_id: UUID | None = None
    source_result_id: UUID | None = None
    source_page_number: int | None = Field(default=None, ge=1)


class QuizQuestionLearnerResponse(BaseModel):
    """Learner-facing question schema during active quiz taking (no correct answers!)."""

    model_config = ConfigDict(from_attributes=True)

    id: UUID
    question_identifier: str
    question_type: str
    question_text: str
    answer_options: Any = None
    difficulty: str
    source_reference: str | None = None
    display_order: int


class QuizResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    user_id: UUID
    title: str
    description: str | None = None
    source_type: str
    source_document_id: UUID | None = None
    source_result_id: UUID | None = None
    source_reference_metadata: dict[str, Any]
    difficulty: str
    language: str
    question_count: int
    show_explanations_mode: str
    read_aloud_enabled: bool
    simplified_wording: bool
    status: str
    generation_metadata: dict[str, Any]
    questions: list[QuizQuestionLearnerResponse]
    created_at: datetime
    updated_at: datetime


class QuizSummaryItem(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    title: str
    difficulty: str
    question_count: int
    source_type: str
    status: str
    created_at: datetime


class QuizListResponse(BaseModel):
    items: list[QuizSummaryItem]
    pagination: PaginationMeta


class QuizResponseSaveRequest(BaseModel):
    user_answer: Any = None
    is_skipped: bool = False
    marked_for_review: bool = False
    current_question_index: int | None = Field(default=None, ge=0)


class QuizResponseLearnerState(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    question_id: UUID
    user_answer: Any = None
    is_skipped: bool
    marked_for_review: bool
    answered_at: datetime
    # Only populated on immediate-feedback mode AFTER the user answers this question
    immediate_feedback: dict[str, Any] | None = None


class QuizAttemptResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    quiz_id: UUID
    user_id: UUID
    status: str
    total_questions: int
    correct_count: int
    incorrect_count: int
    skipped_count: int
    score: float
    percentage: float
    current_question_index: int
    current_adaptive_difficulty: str
    marked_for_review: list[str]
    started_at: datetime
    completed_at: datetime | None = None
    responses: list[QuizResponseLearnerState] = Field(default_factory=list)
    quiz: QuizResponse | None = None


class QuizAttemptListResponse(BaseModel):
    items: list[QuizAttemptResponse]
    pagination: PaginationMeta


class QuizQuestionResultDetail(BaseModel):
    question_id: UUID
    question_identifier: str
    question_type: str
    question_text: str
    answer_options: Any = None
    difficulty: str
    source_reference: str | None = None
    user_answer: Any = None
    is_skipped: bool
    correct_answer: Any
    accepted_answers: list[str]
    is_correct: bool
    awarded_score: float
    feedback: str | None = None
    explanation: str
    evaluation_metadata: dict[str, Any] = Field(default_factory=dict)


class QuizAttemptResultsResponse(BaseModel):
    attempt_id: UUID
    quiz_id: UUID
    quiz_title: str
    status: str
    total_questions: int
    correct_count: int
    incorrect_count: int
    skipped_count: int
    score: float
    percentage: float
    duration_seconds: int | None = None
    areas_for_revision: list[str]
    question_results: list[QuizQuestionResultDetail]
    started_at: datetime
    completed_at: datetime | None = None


class QuizHistoryAttemptSummary(BaseModel):
    attempt_id: UUID
    quiz_id: UUID
    quiz_title: str
    difficulty: str
    status: str
    score: float
    total_questions: int
    percentage: float
    started_at: datetime
    completed_at: datetime | None = None


class QuizHistoryResponse(BaseModel):
    attempts: list[QuizHistoryAttemptSummary]
    total_attempts: int
    completed_attempts: int
    average_percentage: float


class QuizPreferenceResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    user_id: UUID
    default_difficulty: str
    preferred_question_types: list[str]
    preferred_language: str
    default_question_count: int
    show_explanations_mode: str
    read_aloud_enabled: bool
    simplified_question_wording: bool
    font_size: int
    line_spacing: float
    updated_at: datetime


class QuizPreferenceUpdateRequest(BaseModel):
    default_difficulty: QuizDifficulty | None = None
    preferred_question_types: list[QuestionType] | None = Field(default=None, min_length=1)
    preferred_language: str | None = Field(default=None, min_length=2, max_length=32)
    default_question_count: int | None = Field(default=None, ge=1, le=20)
    show_explanations_mode: ExplanationTiming | None = None
    read_aloud_enabled: bool | None = None
    simplified_question_wording: bool | None = None
    font_size: int | None = None
    line_spacing: float | None = None

    @model_validator(mode="after")
    def validate_typography(self) -> "QuizPreferenceUpdateRequest":
        if self.font_size is not None and not (12 <= self.font_size <= 36):
            raise InvalidQuizInput("font_size must be between 12 and 36.")
        if self.line_spacing is not None and not (1.0 <= self.line_spacing <= 3.0):
            raise InvalidQuizInput("line_spacing must be between 1.0 and 3.0.")
        return self


class QuizDeleteResponse(BaseModel):
    quiz_id: UUID
    deleted: bool = True


__all__ = [
    "QuizAttemptListResponse",
    "QuizAttemptResponse",
    "QuizAttemptResultsResponse",
    "QuizDeleteResponse",
    "QuizGenerateRequest",
    "QuizHistoryAttemptSummary",
    "QuizHistoryResponse",
    "QuizListResponse",
    "QuizPreferenceResponse",
    "QuizPreferenceUpdateRequest",
    "QuizQuestionLearnerResponse",
    "QuizQuestionResultDetail",
    "QuizResponse",
    "QuizResponseLearnerState",
    "QuizResponseSaveRequest",
    "QuizSummaryItem",
]
