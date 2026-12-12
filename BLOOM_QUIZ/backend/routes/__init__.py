"""BLOOM_QUIZ REST API routes under /api/v1/quiz."""

import math
from uuid import UUID

from fastapi import APIRouter, Body, Depends, Query, status

from AI_ENGINE.adapters import create_ai_provider
from AI_ENGINE.configuration import get_ai_settings
from BACKEND.app.core.health import health_registry
from BLOOM_QUIZ.backend.dependencies import (
    AuthenticatedUser,
    get_current_user,
    get_quiz_ai_provider,
    get_quiz_attempt_service,
    get_quiz_preference_service,
    get_quiz_service,
    rate_limit_by_ip,
)
from BLOOM_QUIZ.backend.schemas import (
    QuizAttemptListResponse,
    QuizAttemptResponse,
    QuizAttemptResultsResponse,
    QuizDeleteResponse,
    QuizGenerateRequest,
    QuizHistoryResponse,
    QuizListResponse,
    QuizPreferenceResponse,
    QuizPreferenceUpdateRequest,
    QuizResponse,
    QuizResponseLearnerState,
    QuizResponseSaveRequest,
    QuizSummaryItem,
)
from BLOOM_QUIZ.backend.services import (
    QuizAttemptService,
    QuizPreferenceService,
    QuizService,
)
from BLOOM_QUIZ.backend.types import QuizAttemptStatus, QuizDifficulty
from SHARED.api_contracts import FeatureHealthReport, PaginationMeta

router = APIRouter(tags=["BLOOM QUIZ"])


@router.post(
    "/generate",
    response_model=QuizResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Generate a grounded quiz from text, Reader, or Simplify content",
    dependencies=[Depends(rate_limit_by_ip)],
)
def generate_quiz(
    payload: QuizGenerateRequest,
    current_user: AuthenticatedUser = Depends(get_current_user),
    service: QuizService = Depends(get_quiz_service),
) -> QuizResponse:
    quiz = service.generate_quiz(user_id=current_user.id, payload=payload)
    return QuizResponse.model_validate(quiz)


@router.get(
    "/quizzes",
    response_model=QuizListResponse,
    summary="List authenticated user's quizzes",
)
def list_quizzes(
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
    difficulty: QuizDifficulty | None = Query(default=None),
    quiz_status: str | None = Query(default=None, alias="status"),
    search: str | None = Query(default=None, max_length=120),
    current_user: AuthenticatedUser = Depends(get_current_user),
    service: QuizService = Depends(get_quiz_service),
) -> QuizListResponse:
    items, total = service.list_quizzes(
        user_id=current_user.id,
        page=page,
        page_size=page_size,
        difficulty=difficulty.value if difficulty else None,
        status=quiz_status,
        search=search,
    )
    total_pages = math.ceil(total / page_size) if total > 0 else 0
    return QuizListResponse(
        items=[QuizSummaryItem.model_validate(q) for q in items],
        pagination=PaginationMeta(
            page=page,
            page_size=page_size,
            total_items=total,
            total_pages=total_pages,
        ),
    )


@router.get(
    "/quizzes/{quiz_id}",
    response_model=QuizResponse,
    summary="Get quiz questions (without exposing correct answers)",
)
def get_quiz(
    quiz_id: UUID,
    current_user: AuthenticatedUser = Depends(get_current_user),
    service: QuizService = Depends(get_quiz_service),
) -> QuizResponse:
    quiz = service.get_quiz(quiz_id=quiz_id, user_id=current_user.id)
    return QuizResponse.model_validate(quiz)


@router.delete(
    "/quizzes/{quiz_id}",
    response_model=QuizDeleteResponse,
    summary="Delete an owned quiz and its attempts",
)
def delete_quiz(
    quiz_id: UUID,
    current_user: AuthenticatedUser = Depends(get_current_user),
    service: QuizService = Depends(get_quiz_service),
) -> QuizDeleteResponse:
    service.delete_quiz(quiz_id=quiz_id, user_id=current_user.id)
    return QuizDeleteResponse(quiz_id=quiz_id)


@router.post(
    "/quizzes/{quiz_id}/attempts",
    response_model=QuizAttemptResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Start a new quiz attempt",
)
def create_quiz_attempt(
    quiz_id: UUID,
    current_user: AuthenticatedUser = Depends(get_current_user),
    service: QuizAttemptService = Depends(get_quiz_attempt_service),
) -> QuizAttemptResponse:
    attempt = service.start_attempt(quiz_id=quiz_id, user_id=current_user.id)
    return QuizAttemptResponse.model_validate(attempt)


@router.get(
    "/attempts",
    response_model=QuizAttemptListResponse,
    summary="List user's quiz attempts",
)
def list_quiz_attempts(
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
    attempt_status: QuizAttemptStatus | None = Query(default=None, alias="status"),
    current_user: AuthenticatedUser = Depends(get_current_user),
    service: QuizAttemptService = Depends(get_quiz_attempt_service),
) -> QuizAttemptListResponse:
    items, total = service.list_attempts(
        user_id=current_user.id,
        page=page,
        page_size=page_size,
        status=attempt_status.value if attempt_status else None,
    )
    total_pages = math.ceil(total / page_size) if total > 0 else 0
    return QuizAttemptListResponse(
        items=[QuizAttemptResponse.model_validate(a) for a in items],
        pagination=PaginationMeta(
            page=page,
            page_size=page_size,
            total_items=total,
            total_pages=total_pages,
        ),
    )


@router.get(
    "/attempts/{attempt_id}",
    response_model=QuizAttemptResponse,
    summary="Retrieve an owned quiz attempt",
)
def get_quiz_attempt(
    attempt_id: UUID,
    current_user: AuthenticatedUser = Depends(get_current_user),
    service: QuizAttemptService = Depends(get_quiz_attempt_service),
) -> QuizAttemptResponse:
    attempt = service.get_attempt(attempt_id=attempt_id, user_id=current_user.id)
    return QuizAttemptResponse.model_validate(attempt)


@router.put(
    "/attempts/{attempt_id}/responses/{question_id}",
    response_model=QuizResponseLearnerState,
    summary="Save or update a question response (and optional immediate feedback)",
)
def save_quiz_response(
    attempt_id: UUID,
    question_id: UUID,
    payload: QuizResponseSaveRequest = Body(...),
    current_user: AuthenticatedUser = Depends(get_current_user),
    service: QuizAttemptService = Depends(get_quiz_attempt_service),
) -> QuizResponseLearnerState:
    return service.save_response(
        attempt_id=attempt_id,
        question_id=question_id,
        user_id=current_user.id,
        payload=payload,
    )


@router.post(
    "/attempts/{attempt_id}/resume",
    response_model=QuizAttemptResponse,
    summary="Resume an in-progress quiz attempt",
)
def resume_quiz_attempt(
    attempt_id: UUID,
    current_user: AuthenticatedUser = Depends(get_current_user),
    service: QuizAttemptService = Depends(get_quiz_attempt_service),
) -> QuizAttemptResponse:
    attempt = service.resume_attempt(attempt_id=attempt_id, user_id=current_user.id)
    return QuizAttemptResponse.model_validate(attempt)


@router.post(
    "/attempts/{attempt_id}/submit",
    response_model=QuizAttemptResultsResponse,
    summary="Finalize and score a quiz attempt",
)
def submit_quiz_attempt(
    attempt_id: UUID,
    current_user: AuthenticatedUser = Depends(get_current_user),
    service: QuizAttemptService = Depends(get_quiz_attempt_service),
) -> QuizAttemptResultsResponse:
    return service.submit_attempt(attempt_id=attempt_id, user_id=current_user.id)


@router.get(
    "/attempts/{attempt_id}/results",
    response_model=QuizAttemptResultsResponse,
    summary="Retrieve graded results, explanations, and revision areas for a completed attempt",
)
def get_quiz_attempt_results(
    attempt_id: UUID,
    current_user: AuthenticatedUser = Depends(get_current_user),
    service: QuizAttemptService = Depends(get_quiz_attempt_service),
) -> QuizAttemptResultsResponse:
    return service.get_results(attempt_id=attempt_id, user_id=current_user.id)


@router.get(
    "/history",
    response_model=QuizHistoryResponse,
    summary="Get quiz attempt history and average progress",
)
def get_quiz_history(
    current_user: AuthenticatedUser = Depends(get_current_user),
    service: QuizAttemptService = Depends(get_quiz_attempt_service),
) -> QuizHistoryResponse:
    return service.get_history(user_id=current_user.id)


@router.get(
    "/preferences",
    response_model=QuizPreferenceResponse,
    summary="Get saved quiz preferences",
)
def get_quiz_preferences(
    current_user: AuthenticatedUser = Depends(get_current_user),
    service: QuizPreferenceService = Depends(get_quiz_preference_service),
) -> QuizPreferenceResponse:
    pref = service.get_preferences(user_id=current_user.id)
    return QuizPreferenceResponse.model_validate(pref)


@router.put(
    "/preferences",
    response_model=QuizPreferenceResponse,
    summary="Update saved quiz preferences",
)
def update_quiz_preferences(
    payload: QuizPreferenceUpdateRequest,
    current_user: AuthenticatedUser = Depends(get_current_user),
    service: QuizPreferenceService = Depends(get_quiz_preference_service),
) -> QuizPreferenceResponse:
    pref = service.update_preferences(user_id=current_user.id, payload=payload)
    return QuizPreferenceResponse.model_validate(pref)


def check_quiz_health() -> FeatureHealthReport:
    provider = create_ai_provider(get_ai_settings())
    configured = provider.is_configured()
    return FeatureHealthReport(
        name="bloom_quiz",
        status="healthy" if configured else "degraded",
        details={"ai_provider": provider.provider_name, "ai_configured": configured},
    )


def register_quiz_health() -> None:
    health_registry.register("bloom_quiz", check_quiz_health)


__all__ = ["check_quiz_health", "register_quiz_health", "router"]
