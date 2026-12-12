"""Services for BLOOM_QUIZ generation, evaluation, adaptive difficulty, scoring, and history."""

from datetime import datetime, timezone
import re
from typing import Any
from uuid import UUID

from sqlalchemy.orm import Session

from AI_ENGINE.adapters import create_ai_provider
from AI_ENGINE.configuration import AISettings, get_ai_settings
from AI_ENGINE.error_handling import AIProviderResponseError
from AI_ENGINE.orchestration import AIOrchestrator
from AI_ENGINE.providers import BaseAIProvider
from AI_ENGINE.types import AIRequest
from BLOOM_QUIZ.backend.config import QuizSettings, get_quiz_settings
from BLOOM_QUIZ.backend.exceptions import (
    InvalidQuizInput,
    QuizAttemptConflict,
    QuizResultsNotAvailable,
    QuizStructureError,
)
from BLOOM_QUIZ.backend.models import (
    Quiz,
    QuizAttempt,
    QuizPreference,
    QuizQuestion,
    QuizResponse,
)
from BLOOM_QUIZ.backend.prompts import (
    build_quiz_generation_prompts,
    build_short_answer_eval_prompts,
)
from BLOOM_QUIZ.backend.repositories import (
    QuizAttemptRepository,
    QuizPreferenceRepository,
    QuizRepository,
)
from BLOOM_QUIZ.backend.schemas import (
    QuizAttemptResultsResponse,
    QuizGenerateRequest,
    QuizHistoryAttemptSummary,
    QuizHistoryResponse,
    QuizPreferenceUpdateRequest,
    QuizQuestionResultDetail,
    QuizResponseLearnerState,
    QuizResponseSaveRequest,
)
from BLOOM_QUIZ.backend.types import (
    AIShortAnswerEvaluation,
    ExplanationTiming,
    QuestionType,
    QuizAttemptStatus,
    QuizDifficulty,
    QuizSourceType,
    StructuredQuizAIOutput,
)
from BLOOM_QUIZ.backend.validators import (
    validate_generated_questions,
    validate_quiz_source_text,
)
from BLOOM_READER.backend.services import ReadingService
from BLOOM_SIMPLIFY.backend.services import SimplifyHistoryService

_DIFFICULTY_ORDER = [
    QuizDifficulty.EASY.value,
    QuizDifficulty.MEDIUM.value,
    QuizDifficulty.HARD.value,
]


def compute_next_adaptive_difficulty(
    *,
    current_difficulty: str,
    recent_outcomes: list[bool],
) -> str:
    """
    Bounded adaptive difficulty adjustment:
    - Levels: easy (0) -> medium (1) -> hard (2).
    - Step up +1 after 2 consecutive correct answers.
    - Step down -1 after 2 consecutive incorrect answers.
    """
    idx = (
        _DIFFICULTY_ORDER.index(current_difficulty)
        if current_difficulty in _DIFFICULTY_ORDER
        else 1
    )
    if len(recent_outcomes) >= 2:
        if recent_outcomes[-1] and recent_outcomes[-2]:
            idx = min(2, idx + 1)
        elif not recent_outcomes[-1] and not recent_outcomes[-2]:
            idx = max(0, idx - 1)
    return _DIFFICULTY_ORDER[idx]


class AnswerEvaluationService:
    """Evaluates all five question types accurately and transparently."""

    def __init__(
        self,
        *,
        ai_provider: BaseAIProvider | None = None,
        ai_settings: AISettings | None = None,
    ) -> None:
        self._ai_settings = ai_settings or get_ai_settings()
        self._ai_provider = ai_provider or create_ai_provider(self._ai_settings)

    def evaluate(
        self,
        *,
        question: QuizQuestion,
        user_answer: Any,
        is_skipped: bool,
    ) -> tuple[bool, float, str, dict[str, Any]]:
        if is_skipped or user_answer is None or (isinstance(user_answer, str) and not user_answer.strip()):
            return False, 0.0, "Question was skipped.", {"evaluation_method": "skipped"}

        q_type = QuestionType(question.question_type)

        if q_type == QuestionType.MULTIPLE_CHOICE:
            correct = str(question.correct_answer).strip()
            actual = str(user_answer).strip()
            is_ok = actual == correct
            return (
                is_ok,
                1.0 if is_ok else 0.0,
                "Correct answer selected." if is_ok else f"Expected '{correct}'.",
                {"evaluation_method": "exact_option"},
            )

        if q_type == QuestionType.TRUE_FALSE:
            correct_bool = str(question.correct_answer).strip().lower() == "true"
            actual_bool = (
                user_answer
                if isinstance(user_answer, bool)
                else str(user_answer).strip().lower() == "true"
            )
            is_ok = actual_bool == correct_bool
            return (
                is_ok,
                1.0 if is_ok else 0.0,
                "Correct." if is_ok else f"The correct answer is {correct_bool}.",
                {"evaluation_method": "boolean"},
            )

        if q_type == QuestionType.FILL_IN_THE_BLANK:
            norm_actual = " ".join(str(user_answer).strip().lower().split())
            candidates = [str(question.correct_answer), *[str(a) for a in (question.accepted_answers or [])]]
            norm_candidates = {" ".join(c.strip().lower().split()) for c in candidates if c.strip()}
            is_ok = norm_actual in norm_candidates
            return (
                is_ok,
                1.0 if is_ok else 0.0,
                "Correct answer." if is_ok else f"Accepted answer: {question.correct_answer}",
                {"evaluation_method": "case_insensitive_blank"},
            )

        if q_type == QuestionType.MATCHING:
            if not isinstance(user_answer, dict) or not isinstance(question.correct_answer, dict):
                return False, 0.0, "Matching answer must map each term to its match.", {"evaluation_method": "matching"}
            expected_map = {str(k): str(v).strip() for k, v in question.correct_answer.items()}
            actual_map = {str(k): str(v).strip() for k, v in user_answer.items()}
            total_pairs = max(len(expected_map), 1)
            matched = sum(1 for k, v in expected_map.items() if actual_map.get(k) == v)
            score = round(matched / total_pairs, 2)
            is_ok = matched == total_pairs
            return (
                is_ok,
                score,
                f"Matched {matched} of {total_pairs} pairs correctly.",
                {"evaluation_method": "pair_matching", "matched_pairs": matched, "total_pairs": total_pairs},
            )

        if q_type == QuestionType.SHORT_ANSWER:
            return self._evaluate_short_answer(question=question, user_answer=str(user_answer))

        raise InvalidQuizInput(f"Unsupported question type '{question.question_type}'.")

    def _evaluate_short_answer(
        self, *, question: QuizQuestion, user_answer: str
    ) -> tuple[bool, float, str, dict[str, Any]]:
        essential = list((question.marking_criteria or {}).get("essential_concepts") or [])
        expected = str(question.correct_answer)

        if self._ai_provider.is_configured():
            try:
                sys_p, usr_p = build_short_answer_eval_prompts(
                    question_text=question.question_text,
                    expected_answer=expected,
                    essential_concepts=essential,
                    user_answer=user_answer,
                )
                orch = AIOrchestrator(provider=self._ai_provider, settings=self._ai_settings)
                parsed, meta = orch.run_structured(
                    request=AIRequest(
                        system_prompt=sys_p,
                        user_prompt=usr_p,
                        temperature=0.1,
                        max_output_tokens=600,
                        json_mode=True,
                    ),
                    schema=AIShortAnswerEvaluation,
                )
                return (
                    parsed.is_correct,
                    round(parsed.awarded_score, 2),
                    parsed.feedback,
                    {
                        "evaluation_method": "ai_assisted",
                        "matched_concepts": parsed.matched_concepts,
                        "missing_concepts": parsed.missing_concepts,
                        **meta.to_safe_dict(),
                    },
                )
            except Exception:
                # Fall through transparently to concept rubric matching
                pass

        # Transparent concept-coverage rubric fallback (not mere single-word similarity)
        lowered = user_answer.lower()
        tokens = set(re.findall(r"[a-z0-9]+", lowered))
        matched_concepts: list[str] = []
        missing_concepts: list[str] = []

        for concept in essential:
            c_clean = str(concept).strip().lower()
            c_words = [w for w in re.findall(r"[a-z0-9]+", c_clean) if len(w) > 2]
            if c_clean in lowered or (c_words and all(w in tokens for w in c_words)):
                matched_concepts.append(str(concept))
            else:
                missing_concepts.append(str(concept))

        if not essential:
            is_ok = " ".join(lowered.split()) == " ".join(expected.lower().split())
            score = 1.0 if is_ok else 0.0
        else:
            score = round(len(matched_concepts) / len(essential), 2)
            is_ok = score >= 0.7

        feedback = (
            f"Covered {len(matched_concepts)}/{len(essential)} essential concepts."
            if essential
            else ("Matches expected answer." if is_ok else "Answer does not match expected key points.")
        )
        if missing_concepts:
            feedback += f" Missing concepts to review: {', '.join(missing_concepts)}."

        return (
            is_ok,
            score,
            feedback,
            {
                "evaluation_method": "concept_rubric_fallback",
                "matched_concepts": matched_concepts,
                "missing_concepts": missing_concepts,
            },
        )


class QuizPreferenceService:
    def __init__(self, db: Session) -> None:
        self._db = db
        self._repo = QuizPreferenceRepository(db)

    def get_preferences(self, *, user_id: UUID) -> QuizPreference:
        pref = self._repo.get_or_create_default(user_id)
        self._db.commit()
        self._db.refresh(pref)
        return pref

    def update_preferences(
        self, *, user_id: UUID, payload: QuizPreferenceUpdateRequest
    ) -> QuizPreference:
        pref = self._repo.get_or_create_default(user_id)
        raw = payload.model_dump(exclude_unset=True)
        updates: dict[str, object] = {}
        for k, v in raw.items():
            if isinstance(v, list):
                updates[k] = [item.value if hasattr(item, "value") else item for item in v]
            else:
                updates[k] = v.value if hasattr(v, "value") else v
        if updates:
            self._repo.update_fields(pref, updates)
        self._db.commit()
        self._db.refresh(pref)
        return pref


class QuizService:
    def __init__(
        self,
        *,
        db: Session,
        settings: QuizSettings | None = None,
        ai_provider: BaseAIProvider | None = None,
        ai_settings: AISettings | None = None,
    ) -> None:
        self._db = db
        self._settings = settings or get_quiz_settings()
        self._ai_settings = ai_settings or get_ai_settings()
        self._ai_provider = ai_provider or create_ai_provider(self._ai_settings)
        self._repo = QuizRepository(db)

    def _resolve_source_text(
        self, *, user_id: UUID, payload: QuizGenerateRequest
    ) -> tuple[str, dict[str, Any]]:
        if payload.source_text and payload.source_text.strip():
            text = validate_quiz_source_text(
                source_text=payload.source_text, settings=self._settings
            )
            return text, {"excerpt": text[:280]}

        if (
            payload.source_type == QuizSourceType.READER_DOCUMENT
            and payload.source_document_id
        ):
            reader = ReadingService(self._db)
            if payload.source_page_number is not None:
                page = reader.get_document_page(
                    document_id=payload.source_document_id,
                    page_number=payload.source_page_number,
                    user_id=user_id,
                )
                text = validate_quiz_source_text(
                    source_text=page.extracted_text, settings=self._settings
                )
                return text, {
                    "page_number": payload.source_page_number,
                    "section_id": page.section_id,
                }
            doc, pages = reader.get_document_content(
                document_id=payload.source_document_id, user_id=user_id
            )
            combined = "\n\n".join(p.extracted_text for p in pages if p.extracted_text)
            text = validate_quiz_source_text(
                source_text=combined, settings=self._settings
            )
            return text, {"filename": doc.original_filename, "page_count": doc.page_count}

        if (
            payload.source_type == QuizSourceType.SIMPLIFY_RESULT
            and payload.source_result_id
        ):
            simplify = SimplifyHistoryService(self._db)
            res = simplify.get_result(
                result_id=payload.source_result_id, user_id=user_id
            )
            text = validate_quiz_source_text(
                source_text=res.simplified_text, settings=self._settings
            )
            return text, {
                "simplification_mode": res.simplification_mode,
                "source_document_id": str(res.source_document_id) if res.source_document_id else None,
            }

        raise InvalidQuizInput(
            "Provide source_text or a valid source_document_id / source_result_id."
        )

    def generate_quiz(
        self, *, user_id: UUID, payload: QuizGenerateRequest
    ) -> Quiz:
        source_text, source_meta = self._resolve_source_text(
            user_id=user_id, payload=payload
        )
        system_prompt, user_prompt = build_quiz_generation_prompts(
            source_text=source_text,
            question_count=payload.question_count,
            question_types=payload.question_types,
            difficulty=payload.difficulty,
            language=payload.language,
            simplified_wording=payload.simplified_wording,
            instructions=payload.instructions,
        )

        orchestrator = AIOrchestrator(
            provider=self._ai_provider, settings=self._ai_settings
        )
        allowed_types = set(payload.question_types)

        parsed: StructuredQuizAIOutput | None = None
        safe_meta: dict[str, Any] = {}
        last_err: Exception | None = None

        for attempt in range(2):
            prompt_text = user_prompt
            if attempt == 1 and last_err is not None:
                prompt_text = (
                    f"{user_prompt}\n\n"
                    f"CORRECTION REQUIRED: Previous JSON failed validation ({last_err}). "
                    "Ensure exact question_count, unique question_identifier values, and valid answer structures."
                )
            try:
                candidate, meta = orchestrator.run_structured(
                    request=AIRequest(
                        system_prompt=system_prompt,
                        user_prompt=prompt_text,
                        temperature=0.2,
                        max_output_tokens=self._ai_settings.ai_max_output_tokens,
                        json_mode=True,
                    ),
                    schema=StructuredQuizAIOutput,
                )
                validate_generated_questions(
                    questions=candidate.questions,
                    expected_count=payload.question_count,
                    allowed_types=allowed_types,
                )
                parsed = candidate
                safe_meta = meta.to_safe_dict()
                break
            except (AIProviderResponseError, QuizStructureError) as exc:
                last_err = exc
                continue

        if parsed is None:
            raise QuizStructureError(f"AI quiz generation failed validation: {last_err}")

        quiz = Quiz(
            user_id=user_id,
            title=(payload.title or parsed.title).strip()[:255],
            description=parsed.description,
            source_type=payload.source_type.value,
            source_document_id=payload.source_document_id,
            source_result_id=payload.source_result_id,
            source_reference_metadata=source_meta,
            difficulty=payload.difficulty.value,
            language=payload.language,
            question_count=len(parsed.questions),
            show_explanations_mode=payload.show_explanations_mode.value,
            read_aloud_enabled=payload.read_aloud_enabled,
            simplified_wording=payload.simplified_wording,
            status="ready",
            generation_metadata={**safe_meta, "warnings": parsed.warnings},
        )
        self._repo.create(quiz)

        for idx, q in enumerate(parsed.questions, start=1):
            q_diff = (
                q.difficulty.value
                if payload.difficulty == QuizDifficulty.ADAPTIVE
                and q.difficulty != QuizDifficulty.ADAPTIVE
                else payload.difficulty.value
            )
            self._db.add(
                QuizQuestion(
                    quiz_id=quiz.id,
                    question_identifier=q.question_identifier,
                    question_type=q.question_type.value,
                    question_text=q.question_text,
                    answer_options=q.answer_options,
                    correct_answer=q.correct_answer,
                    accepted_answers=q.accepted_answers,
                    explanation=q.explanation,
                    difficulty=q_diff,
                    source_reference=q.source_reference,
                    marking_criteria=q.marking_criteria,
                    display_order=idx,
                )
            )
        self._db.commit()
        return self._repo.get_owned_or_raise(quiz.id, user_id)

    def list_quizzes(
        self,
        *,
        user_id: UUID,
        page: int = 1,
        page_size: int = 20,
        difficulty: str | None = None,
        status: str | None = None,
        search: str | None = None,
    ) -> tuple[list[Quiz], int]:
        return self._repo.list_for_user(
            user_id=user_id,
            page=page,
            page_size=page_size,
            difficulty=difficulty,
            status=status,
            search=search,
        )

    def get_quiz(self, *, quiz_id: UUID, user_id: UUID) -> Quiz:
        return self._repo.get_owned_or_raise(quiz_id, user_id)

    def delete_quiz(self, *, quiz_id: UUID, user_id: UUID) -> None:
        quiz = self._repo.get_owned_or_raise(quiz_id, user_id)
        self._repo.delete(quiz)
        self._db.commit()


class QuizAttemptService:
    def __init__(
        self,
        *,
        db: Session,
        ai_provider: BaseAIProvider | None = None,
        ai_settings: AISettings | None = None,
    ) -> None:
        self._db = db
        self._quizzes = QuizRepository(db)
        self._attempts = QuizAttemptRepository(db)
        self._evaluator = AnswerEvaluationService(
            ai_provider=ai_provider, ai_settings=ai_settings
        )

    def start_attempt(self, *, quiz_id: UUID, user_id: UUID) -> QuizAttempt:
        quiz = self._quizzes.get_owned_or_raise(quiz_id, user_id)
        initial_diff = (
            QuizDifficulty.MEDIUM.value
            if quiz.difficulty == QuizDifficulty.ADAPTIVE.value
            else quiz.difficulty
        )
        attempt = QuizAttempt(
            quiz_id=quiz.id,
            user_id=user_id,
            status=QuizAttemptStatus.IN_PROGRESS.value,
            total_questions=len(quiz.questions),
            current_question_index=0,
            current_adaptive_difficulty=initial_diff,
        )
        self._attempts.create(attempt)
        self._db.commit()
        return self._attempts.get_owned_or_raise(attempt.id, user_id)

    def list_attempts(
        self,
        *,
        user_id: UUID,
        page: int = 1,
        page_size: int = 20,
        status: str | None = None,
    ) -> tuple[list[QuizAttempt], int]:
        return self._attempts.list_for_user(
            user_id=user_id, page=page, page_size=page_size, status=status
        )

    def get_attempt(self, *, attempt_id: UUID, user_id: UUID) -> QuizAttempt:
        return self._attempts.get_owned_or_raise(attempt_id, user_id)

    def save_response(
        self,
        *,
        attempt_id: UUID,
        question_id: UUID,
        user_id: UUID,
        payload: QuizResponseSaveRequest,
    ) -> QuizResponseLearnerState:
        attempt = self._attempts.get_owned_or_raise(attempt_id, user_id)
        if attempt.status == QuizAttemptStatus.COMPLETED.value:
            raise QuizAttemptConflict()

        question = self._quizzes.get_question_for_quiz(attempt.quiz_id, question_id)
        resp = self._attempts.upsert_response(
            attempt_id=attempt.id, question_id=question.id
        )
        resp.user_answer = payload.user_answer
        resp.is_skipped = payload.is_skipped
        resp.marked_for_review = payload.marked_for_review
        resp.answered_at = datetime.now(timezone.utc)

        # Track marked_for_review list on attempt
        marked_set = set(attempt.marked_for_review or [])
        qid_str = str(question.id)
        if payload.marked_for_review:
            marked_set.add(qid_str)
        else:
            marked_set.discard(qid_str)
        attempt.marked_for_review = sorted(marked_set)

        if payload.current_question_index is not None:
            attempt.current_question_index = min(
                payload.current_question_index, max(0, attempt.total_questions - 1)
            )

        immediate_feedback: dict[str, Any] | None = None
        is_ok, awarded, feedback_text, eval_meta = self._evaluator.evaluate(
            question=question,
            user_answer=payload.user_answer,
            is_skipped=payload.is_skipped,
        )
        resp.is_correct = is_ok
        resp.awarded_score = awarded
        resp.feedback = feedback_text

        # Adaptive progression update
        if attempt.quiz.difficulty == QuizDifficulty.ADAPTIVE.value and not payload.is_skipped:
            recent = [
                bool(r.is_correct)
                for r in attempt.responses
                if not r.is_skipped and r.is_correct is not None
            ]
            if not recent or resp not in attempt.responses:
                recent.append(is_ok)
            next_diff = compute_next_adaptive_difficulty(
                current_difficulty=attempt.current_adaptive_difficulty,
                recent_outcomes=recent,
            )
            attempt.current_adaptive_difficulty = next_diff
            eval_meta = {**eval_meta, "adaptive_difficulty_after": next_diff}

        resp.evaluation_metadata = eval_meta
        attempt.updated_at = datetime.now(timezone.utc)
        self._db.commit()
        self._db.refresh(resp)

        if (
            attempt.quiz.show_explanations_mode == ExplanationTiming.AFTER_EACH.value
            and not payload.is_skipped
        ):
            immediate_feedback = {
                "is_correct": resp.is_correct,
                "awarded_score": resp.awarded_score,
                "feedback": resp.feedback,
                "explanation": question.explanation,
                "correct_answer": question.correct_answer,
                "adaptive_difficulty_after": attempt.current_adaptive_difficulty,
            }

        out = QuizResponseLearnerState.model_validate(resp)
        out.immediate_feedback = immediate_feedback
        return out

    def resume_attempt(self, *, attempt_id: UUID, user_id: UUID) -> QuizAttempt:
        attempt = self._attempts.get_owned_or_raise(attempt_id, user_id)
        if attempt.status == QuizAttemptStatus.COMPLETED.value:
            raise QuizAttemptConflict("Completed attempts cannot be resumed.")
        return attempt

    def submit_attempt(
        self, *, attempt_id: UUID, user_id: UUID
    ) -> QuizAttemptResultsResponse:
        attempt = self._attempts.get_owned_or_raise(attempt_id, user_id)
        if attempt.status == QuizAttemptStatus.COMPLETED.value:
            return self.get_results(attempt_id=attempt_id, user_id=user_id)

        response_by_qid = {r.question_id: r for r in attempt.responses}
        correct_count = 0
        incorrect_count = 0
        skipped_count = 0
        total_score = 0.0

        for question in attempt.quiz.questions:
            resp = response_by_qid.get(question.id)
            if resp is None:
                resp = self._attempts.upsert_response(
                    attempt_id=attempt.id, question_id=question.id
                )
                resp.user_answer = None
                resp.is_skipped = True
                resp.is_correct = False
                resp.awarded_score = 0.0
                resp.feedback = "Question was not answered."
                resp.evaluation_metadata = {"evaluation_method": "skipped"}
            elif resp.is_correct is None or resp.awarded_score is None:
                is_ok, awarded, feedback_text, eval_meta = self._evaluator.evaluate(
                    question=question,
                    user_answer=resp.user_answer,
                    is_skipped=resp.is_skipped,
                )
                resp.is_correct = is_ok
                resp.awarded_score = awarded
                resp.feedback = feedback_text
                resp.evaluation_metadata = eval_meta

            if resp.is_skipped:
                skipped_count += 1
            elif resp.is_correct:
                correct_count += 1
            else:
                incorrect_count += 1
            total_score += float(resp.awarded_score or 0.0)

        total_q = max(len(attempt.quiz.questions), 1)
        attempt.status = QuizAttemptStatus.COMPLETED.value
        attempt.correct_count = correct_count
        attempt.incorrect_count = incorrect_count
        attempt.skipped_count = skipped_count
        attempt.score = round(total_score, 2)
        attempt.percentage = round((total_score / total_q) * 100.0, 2)
        attempt.completed_at = datetime.now(timezone.utc)
        attempt.updated_at = datetime.now(timezone.utc)
        self._db.commit()
        return self.get_results(attempt_id=attempt.id, user_id=user_id)

    def get_results(
        self, *, attempt_id: UUID, user_id: UUID
    ) -> QuizAttemptResultsResponse:
        attempt = self._attempts.get_owned_or_raise(attempt_id, user_id)
        if attempt.status != QuizAttemptStatus.COMPLETED.value:
            raise QuizResultsNotAvailable()

        resp_map = {r.question_id: r for r in attempt.responses}
        details: list[QuizQuestionResultDetail] = []
        revision_areas: list[str] = []

        for q in attempt.quiz.questions:
            r = resp_map.get(q.id)
            is_ok = bool(r.is_correct) if r else False
            is_skip = bool(r.is_skipped) if r else True
            if not is_ok:
                revision_areas.append(q.source_reference or q.question_text[:80])

            details.append(
                QuizQuestionResultDetail(
                    question_id=q.id,
                    question_identifier=q.question_identifier,
                    question_type=q.question_type,
                    question_text=q.question_text,
                    answer_options=q.answer_options,
                    difficulty=q.difficulty,
                    source_reference=q.source_reference,
                    user_answer=r.user_answer if r else None,
                    is_skipped=is_skip,
                    correct_answer=q.correct_answer,
                    accepted_answers=list(q.accepted_answers or []),
                    is_correct=is_ok,
                    awarded_score=float(r.awarded_score or 0.0) if r else 0.0,
                    feedback=r.feedback if r else "Not answered.",
                    explanation=q.explanation,
                    evaluation_metadata=dict(r.evaluation_metadata or {}) if r else {},
                )
            )

        duration: int | None = None
        if attempt.started_at and attempt.completed_at:
            start = attempt.started_at
            end = attempt.completed_at
            if start.tzinfo is None:
                start = start.replace(tzinfo=timezone.utc)
            if end.tzinfo is None:
                end = end.replace(tzinfo=timezone.utc)
            duration = max(0, int((end - start).total_seconds()))

        return QuizAttemptResultsResponse(
            attempt_id=attempt.id,
            quiz_id=attempt.quiz_id,
            quiz_title=attempt.quiz.title,
            status=attempt.status,
            total_questions=attempt.total_questions,
            correct_count=attempt.correct_count,
            incorrect_count=attempt.incorrect_count,
            skipped_count=attempt.skipped_count,
            score=attempt.score,
            percentage=attempt.percentage,
            duration_seconds=duration,
            areas_for_revision=list(dict.fromkeys(revision_areas)),
            question_results=details,
            started_at=attempt.started_at,
            completed_at=attempt.completed_at,
        )

    def get_history(self, *, user_id: UUID) -> QuizHistoryResponse:
        items, total = self._attempts.list_for_user(
            user_id=user_id, page=1, page_size=100
        )
        summaries = [
            QuizHistoryAttemptSummary(
                attempt_id=a.id,
                quiz_id=a.quiz_id,
                quiz_title=a.quiz.title if a.quiz else "Quiz",
                difficulty=a.quiz.difficulty if a.quiz else "medium",
                status=a.status,
                score=a.score,
                total_questions=a.total_questions,
                percentage=a.percentage,
                started_at=a.started_at,
                completed_at=a.completed_at,
            )
            for a in items
        ]
        completed = [a for a in summaries if a.status == QuizAttemptStatus.COMPLETED.value]
        avg_pct = (
            round(sum(a.percentage for a in completed) / len(completed), 2)
            if completed
            else 0.0
        )
        return QuizHistoryResponse(
            attempts=summaries,
            total_attempts=total,
            completed_attempts=len(completed),
            average_percentage=avg_pct,
        )


__all__ = [
    "AnswerEvaluationService",
    "QuizAttemptService",
    "QuizPreferenceService",
    "QuizService",
    "compute_next_adaptive_difficulty",
]
