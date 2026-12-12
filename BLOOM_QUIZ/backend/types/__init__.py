"""Domain enums and AI output schemas for BLOOM_QUIZ."""

from enum import StrEnum
from typing import Any

from pydantic import BaseModel, Field


class QuestionType(StrEnum):
    MULTIPLE_CHOICE = "multiple_choice"
    TRUE_FALSE = "true_false"
    FILL_IN_THE_BLANK = "fill_in_the_blank"
    SHORT_ANSWER = "short_answer"
    MATCHING = "matching"


class QuizDifficulty(StrEnum):
    EASY = "easy"
    MEDIUM = "medium"
    HARD = "hard"
    ADAPTIVE = "adaptive"


class QuizSourceType(StrEnum):
    TEXT = "text"
    READER_DOCUMENT = "reader_document"
    SIMPLIFY_RESULT = "simplify_result"


class ExplanationTiming(StrEnum):
    AFTER_EACH = "after_each"
    AT_END = "at_end"


class QuizAttemptStatus(StrEnum):
    IN_PROGRESS = "in_progress"
    COMPLETED = "completed"


class AIQuizQuestionPayload(BaseModel):
    question_identifier: str = Field(..., min_length=1, max_length=64)
    question_type: QuestionType
    question_text: str = Field(..., min_length=3, max_length=1200)
    answer_options: Any = None
    correct_answer: Any
    accepted_answers: list[str] = Field(default_factory=list)
    explanation: str = Field(..., min_length=3, max_length=1500)
    difficulty: QuizDifficulty = QuizDifficulty.MEDIUM
    source_reference: str | None = Field(default=None, max_length=255)
    marking_criteria: dict[str, Any] = Field(default_factory=dict)


class StructuredQuizAIOutput(BaseModel):
    title: str = Field(..., min_length=1, max_length=255)
    description: str | None = Field(default=None, max_length=600)
    questions: list[AIQuizQuestionPayload] = Field(..., min_length=1)
    warnings: list[str] = Field(default_factory=list)


class AIShortAnswerEvaluation(BaseModel):
    awarded_score: float = Field(..., ge=0.0, le=1.0)
    is_correct: bool
    feedback: str = Field(..., min_length=1, max_length=1000)
    matched_concepts: list[str] = Field(default_factory=list)
    missing_concepts: list[str] = Field(default_factory=list)


__all__ = [
    "AIQuizQuestionPayload",
    "AIShortAnswerEvaluation",
    "ExplanationTiming",
    "QuestionType",
    "QuizAttemptStatus",
    "QuizDifficulty",
    "QuizSourceType",
    "StructuredQuizAIOutput",
]
