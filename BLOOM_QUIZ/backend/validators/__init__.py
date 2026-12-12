"""Validation for quiz generation inputs and structured AI question outputs."""

from BLOOM_QUIZ.backend.config import QuizSettings, get_quiz_settings
from BLOOM_QUIZ.backend.exceptions import InvalidQuizInput, QuizStructureError
from BLOOM_QUIZ.backend.types import AIQuizQuestionPayload, QuestionType


def validate_quiz_source_text(
    *, source_text: str, settings: QuizSettings | None = None
) -> str:
    cfg = settings or get_quiz_settings()
    cleaned = (source_text or "").replace("\r\n", "\n").replace("\r", "\n").strip()
    if len(cleaned) < cfg.min_input_chars:
        raise InvalidQuizInput(
            f"Source text must contain at least {cfg.min_input_chars} non-whitespace characters."
        )
    if len(cleaned) > cfg.max_input_chars:
        raise InvalidQuizInput(
            f"Source text ({len(cleaned)} chars) exceeds maximum allowed {cfg.max_input_chars} characters."
        )
    return cleaned


def validate_generated_questions(
    *,
    questions: list[AIQuizQuestionPayload],
    expected_count: int,
    allowed_types: set[QuestionType],
) -> None:
    if not questions:
        raise QuizStructureError("Quiz generation returned zero questions.")
    if len(questions) != expected_count:
        raise QuizStructureError(
            f"Expected {expected_count} questions, received {len(questions)}."
        )

    seen_ids: set[str] = set()
    for q in questions:
        if q.question_identifier in seen_ids:
            raise QuizStructureError(
                f"Duplicate question identifier '{q.question_identifier}'."
            )
        seen_ids.add(q.question_identifier)

        if q.question_type not in allowed_types:
            raise QuizStructureError(
                f"Question '{q.question_identifier}' has unrequested type '{q.question_type.value}'."
            )

        if q.question_type == QuestionType.MULTIPLE_CHOICE:
            if not isinstance(q.answer_options, list) or len(q.answer_options) < 2:
                raise QuizStructureError(
                    f"MCQ '{q.question_identifier}' must provide at least 2 answer options."
                )
            opts = [str(o).strip() for o in q.answer_options if str(o).strip()]
            if len(opts) != len(q.answer_options) or len(set(opts)) != len(opts):
                raise QuizStructureError(
                    f"MCQ '{q.question_identifier}' contains empty or duplicate answer options."
                )
            if str(q.correct_answer).strip() not in opts:
                raise QuizStructureError(
                    f"MCQ '{q.question_identifier}' correct_answer does not match answer_options."
                )

        elif q.question_type == QuestionType.TRUE_FALSE:
            if not isinstance(q.correct_answer, bool) and str(q.correct_answer).strip().lower() not in {"true", "false"}:
                raise QuizStructureError(
                    f"True/False question '{q.question_identifier}' must have boolean/true/false correct_answer."
                )

        elif q.question_type == QuestionType.FILL_IN_THE_BLANK:
            if not str(q.correct_answer or "").strip():
                raise QuizStructureError(
                    f"Fill-in-the-blank '{q.question_identifier}' requires a non-empty correct_answer."
                )

        elif q.question_type == QuestionType.SHORT_ANSWER:
            if not str(q.correct_answer or "").strip():
                raise QuizStructureError(
                    f"Short answer '{q.question_identifier}' requires an expected answer."
                )
            concepts = q.marking_criteria.get("essential_concepts")
            if not isinstance(concepts, list) or not concepts:
                raise QuizStructureError(
                    f"Short answer '{q.question_identifier}' requires marking_criteria.essential_concepts."
                )

        elif q.question_type == QuestionType.MATCHING:
            if not isinstance(q.correct_answer, dict) or len(q.correct_answer) < 2:
                raise QuizStructureError(
                    f"Matching question '{q.question_identifier}' requires at least 2 key-value pairs in correct_answer."
                )
            if not isinstance(q.answer_options, dict) or "left_items" not in q.answer_options or "right_items" not in q.answer_options:
                raise QuizStructureError(
                    f"Matching question '{q.question_identifier}' requires answer_options.left_items and right_items."
                )


__all__ = ["validate_generated_questions", "validate_quiz_source_text"]
