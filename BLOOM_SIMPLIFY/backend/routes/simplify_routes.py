"""Core simplification request, job status, comparison, and regeneration endpoints."""

from uuid import UUID

from fastapi import APIRouter, BackgroundTasks, Body, Depends, Response, status

from BLOOM_SIMPLIFY.backend.dependencies import (
    AuthenticatedUser,
    get_current_user,
    get_history_service,
    get_simplification_service,
    rate_limit_by_ip,
)
from BLOOM_SIMPLIFY.backend.schemas import (
    CompareRequest,
    RegenerateRequest,
    SimplificationCompareResponse,
    SimplificationCreateRequest,
    SimplificationJobResponse,
    SimplificationResultResponse,
    SimplificationSubmitResponse,
)
from BLOOM_SIMPLIFY.backend.services import SimplificationService, SimplifyHistoryService

router = APIRouter()


@router.post(
    "/requests",
    response_model=SimplificationSubmitResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Submit text for AI language simplification",
    description=(
        "Validates source text and selected simplification mode ('simple', 'very_simple', "
        "or 'balanced'), runs server-side AI simplification via AI_ENGINE, validates "
        "meaning preservation, and persists job + result records."
    ),
    dependencies=[Depends(rate_limit_by_ip)],
)
def submit_simplification_request(
    payload: SimplificationCreateRequest,
    response: Response,
    background_tasks: BackgroundTasks,
    current_user: AuthenticatedUser = Depends(get_current_user),
    service: SimplificationService = Depends(get_simplification_service),
) -> SimplificationSubmitResponse:
    job, result = service.submit_request(
        user_id=current_user.id,
        payload=payload,
        background_tasks=background_tasks,
    )
    if result is None:
        response.status_code = status.HTTP_202_ACCEPTED
    return SimplificationSubmitResponse(
        job=SimplificationJobResponse.model_validate(job),
        result=(
            SimplificationResultResponse.model_validate(result)
            if result is not None
            else None
        ),
    )


@router.get(
    "/jobs/{job_id}",
    response_model=SimplificationJobResponse,
    summary="Get simplification job status",
)
def get_simplification_job(
    job_id: UUID,
    current_user: AuthenticatedUser = Depends(get_current_user),
    service: SimplificationService = Depends(get_simplification_service),
) -> SimplificationJobResponse:
    job = service.get_job(job_id=job_id, user_id=current_user.id)
    return SimplificationJobResponse.model_validate(job)


@router.get(
    "/results/{result_id}",
    response_model=SimplificationResultResponse,
    summary="Get a persisted simplification result",
)
def get_simplification_result(
    result_id: UUID,
    current_user: AuthenticatedUser = Depends(get_current_user),
    history_service: SimplifyHistoryService = Depends(get_history_service),
) -> SimplificationResultResponse:
    result = history_service.get_result(result_id=result_id, user_id=current_user.id)
    return SimplificationResultResponse.model_validate(result)


@router.post(
    "/compare",
    response_model=SimplificationCompareResponse,
    summary="Compare original and simplified versions",
    description="Returns paragraph-aligned original vs. simplified comparison data without altering the original source text.",
)
def compare_simplification_result(
    payload: CompareRequest,
    current_user: AuthenticatedUser = Depends(get_current_user),
    history_service: SimplifyHistoryService = Depends(get_history_service),
) -> SimplificationCompareResponse:
    return history_service.build_comparison(
        result_id=payload.result_id, user_id=current_user.id
    )


@router.post(
    "/results/{result_id}/regenerate",
    response_model=SimplificationSubmitResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Regenerate simplification for an existing result",
    description="Creates a new simplification result from the preserved original_text using the selected or existing mode.",
    dependencies=[Depends(rate_limit_by_ip)],
)
def regenerate_simplification_result(
    result_id: UUID,
    payload: RegenerateRequest | None = Body(default=None),
    current_user: AuthenticatedUser = Depends(get_current_user),
    service: SimplificationService = Depends(get_simplification_service),
) -> SimplificationSubmitResponse:
    job, new_result = service.regenerate_result(
        result_id=result_id,
        user_id=current_user.id,
        mode_override=payload.simplification_mode if payload else None,
    )
    return SimplificationSubmitResponse(
        job=SimplificationJobResponse.model_validate(job),
        result=SimplificationResultResponse.model_validate(new_result),
    )
