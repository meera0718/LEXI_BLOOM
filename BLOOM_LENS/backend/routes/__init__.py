"""BLOOM_LENS REST API routes under /api/v1/lens."""

import math
from uuid import UUID

from fastapi import APIRouter, BackgroundTasks, Depends, Query, Response, status

from AI_ENGINE.adapters import create_ai_provider
from AI_ENGINE.configuration import get_ai_settings
from BACKEND.app.core.health import health_registry
from BLOOM_LENS.backend.dependencies import (
    AuthenticatedUser,
    get_current_user,
    get_lens_ai_provider,
    get_lens_orchestration_service,
    get_lens_preference_service,
    rate_limit_by_ip,
)
from BLOOM_LENS.backend.orchestrator import FastAPILensJobExecutor
from BLOOM_LENS.backend.schemas import (
    LensExportRequest,
    LensJobCreateRequest,
    LensJobDeleteResponse,
    LensJobListResponse,
    LensJobProgressResponse,
    LensJobResponse,
    LensJobRetryRequest,
    LensJobStartRequest,
    LensJobSummaryResponse,
    LensPreferenceResponse,
    LensPreferenceUpdateRequest,
    LensPresetListResponse,
    LensPresetResponse,
    LensResultResponse,
    LensSourceItemResponse,
    LensSourceListResponse,
    LensSourcePreviewResponse,
    LensTransformationRunResponse,
)
from BLOOM_LENS.backend.services import LensOrchestrationService, LensPreferenceService
from BLOOM_LENS.backend.types import LensSourceType
from SHARED.api_contracts import FeatureHealthReport, PaginationMeta

router = APIRouter(tags=["BLOOM LENS"])


@router.get(
    "/sources",
    response_model=LensSourceListResponse,
    summary="Discover authorized sources across Reader, Simplify, and Notes",
)
def list_sources(
    current_user: AuthenticatedUser = Depends(get_current_user),
    service: LensOrchestrationService = Depends(get_lens_orchestration_service),
) -> LensSourceListResponse:
    items = service.list_sources(user_id=current_user.id)
    return LensSourceListResponse(
        items=[LensSourceItemResponse(**item) for item in items]
    )


@router.get(
    "/sources/{source_type}/{source_id}",
    response_model=LensSourcePreviewResponse,
    summary="Inspect an authorized source record and extracted preview",
)
def get_source(
    source_type: LensSourceType,
    source_id: UUID,
    page_number: int | None = Query(default=None, ge=1),
    current_user: AuthenticatedUser = Depends(get_current_user),
    service: LensOrchestrationService = Depends(get_lens_orchestration_service),
) -> LensSourcePreviewResponse:
    data = service.get_source_preview(
        user_id=current_user.id,
        source_type=source_type,
        source_id=source_id,
        page_number=page_number,
    )
    return LensSourcePreviewResponse(
        source_type=data["source_type"],  # type: ignore[arg-type]
        source_id=data["source_id"],  # type: ignore[arg-type]
        source_document_id=data["source_document_id"],  # type: ignore[arg-type]
        title=data["title"],  # type: ignore[arg-type]
        page_count=data["page_count"],  # type: ignore[arg-type]
        page_number=data["page_number"],  # type: ignore[arg-type]
        preview_text=data["preview_text"],  # type: ignore[arg-type]
        metadata=data["metadata"],  # type: ignore[arg-type]
    )


@router.get(
    "/presets",
    response_model=LensPresetListResponse,
    summary="List editable BLOOM LENS transformation presets",
)
def list_presets(
    service: LensOrchestrationService = Depends(get_lens_orchestration_service),
) -> LensPresetListResponse:
    return LensPresetListResponse(
        items=[LensPresetResponse(**p) for p in service.list_presets()]  # type: ignore[arg-type]
    )


@router.get(
    "/preferences",
    response_model=LensPreferenceResponse,
    summary="Get user BLOOM LENS preferences",
)
def get_preferences(
    current_user: AuthenticatedUser = Depends(get_current_user),
    service: LensPreferenceService = Depends(get_lens_preference_service),
) -> LensPreferenceResponse:
    return LensPreferenceResponse.model_validate(
        service.get_preferences(user_id=current_user.id)
    )


@router.put(
    "/preferences",
    response_model=LensPreferenceResponse,
    summary="Update user BLOOM LENS preferences",
)
def update_preferences(
    payload: LensPreferenceUpdateRequest,
    current_user: AuthenticatedUser = Depends(get_current_user),
    service: LensPreferenceService = Depends(get_lens_preference_service),
) -> LensPreferenceResponse:
    return LensPreferenceResponse.model_validate(
        service.update_preferences(user_id=current_user.id, payload=payload)
    )


@router.post(
    "/jobs",
    response_model=LensJobResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Create (and optionally execute) a BLOOM LENS orchestration job",
    dependencies=[Depends(rate_limit_by_ip)],
)
def create_job(
    payload: LensJobCreateRequest,
    background_tasks: BackgroundTasks,
    current_user: AuthenticatedUser = Depends(get_current_user),
    service: LensOrchestrationService = Depends(get_lens_orchestration_service),
) -> LensJobResponse:
    executor = FastAPILensJobExecutor(background_tasks)
    job = service.create_job(
        user_id=current_user.id, payload=payload, executor=executor
    )
    return LensJobResponse.model_validate(job)


@router.get(
    "/jobs",
    response_model=LensJobListResponse,
    summary="List authenticated user's BLOOM LENS jobs",
)
def list_jobs(
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
    job_status: str | None = Query(default=None, alias="status"),
    current_user: AuthenticatedUser = Depends(get_current_user),
    service: LensOrchestrationService = Depends(get_lens_orchestration_service),
) -> LensJobListResponse:
    items, total = service.list_jobs(
        user_id=current_user.id,
        page=page,
        page_size=page_size,
        status=job_status,
    )
    return LensJobListResponse(
        items=[LensJobSummaryResponse.model_validate(j) for j in items],
        pagination=PaginationMeta(
            page=page,
            page_size=page_size,
            total_items=total,
            total_pages=math.ceil(total / page_size) if total > 0 else 0,
        ),
    )


@router.get(
    "/jobs/{job_id}",
    response_model=LensJobResponse,
    summary="Get full BLOOM LENS job with runs and linked feature results",
)
def get_job(
    job_id: UUID,
    current_user: AuthenticatedUser = Depends(get_current_user),
    service: LensOrchestrationService = Depends(get_lens_orchestration_service),
) -> LensJobResponse:
    return LensJobResponse.model_validate(
        service.get_job(job_id=job_id, user_id=current_user.id)
    )


@router.post(
    "/jobs/{job_id}/start",
    response_model=LensJobResponse,
    summary="Start a pending or partially completed BLOOM LENS job",
)
def start_job(
    job_id: UUID,
    background_tasks: BackgroundTasks,
    payload: LensJobStartRequest | None = None,
    current_user: AuthenticatedUser = Depends(get_current_user),
    service: LensOrchestrationService = Depends(get_lens_orchestration_service),
) -> LensJobResponse:
    executor = FastAPILensJobExecutor(background_tasks)
    job = service.start_job(
        job_id=job_id,
        user_id=current_user.id,
        async_execution=payload.async_execution if payload else False,
        executor=executor,
    )
    return LensJobResponse.model_validate(job)


@router.post(
    "/jobs/{job_id}/cancel",
    response_model=LensJobResponse,
    summary="Cancel a pending or running BLOOM LENS job",
)
def cancel_job(
    job_id: UUID,
    current_user: AuthenticatedUser = Depends(get_current_user),
    service: LensOrchestrationService = Depends(get_lens_orchestration_service),
) -> LensJobResponse:
    return LensJobResponse.model_validate(
        service.cancel_job(job_id=job_id, user_id=current_user.id)
    )


@router.delete(
    "/jobs/{job_id}",
    response_model=LensJobDeleteResponse,
    summary="Delete an owned non-running BLOOM LENS job and its outputs",
)
def delete_job(
    job_id: UUID,
    current_user: AuthenticatedUser = Depends(get_current_user),
    service: LensOrchestrationService = Depends(get_lens_orchestration_service),
) -> LensJobDeleteResponse:
    service.delete_job(job_id=job_id, user_id=current_user.id)
    return LensJobDeleteResponse(deleted=True, job_id=job_id)


@router.post(
    "/jobs/{job_id}/retry",
    response_model=LensJobResponse,
    summary="Retry failed transformations inside a BLOOM LENS job",
)
def retry_job(
    job_id: UUID,
    background_tasks: BackgroundTasks,
    payload: LensJobRetryRequest | None = None,
    current_user: AuthenticatedUser = Depends(get_current_user),
    service: LensOrchestrationService = Depends(get_lens_orchestration_service),
) -> LensJobResponse:
    executor = FastAPILensJobExecutor(background_tasks)
    job = service.retry_job(
        job_id=job_id,
        user_id=current_user.id,
        transformation_run_id=payload.transformation_run_id if payload else None,
        async_execution=payload.async_execution if payload else False,
        executor=executor,
    )
    return LensJobResponse.model_validate(job)


@router.get(
    "/jobs/{job_id}/progress",
    response_model=LensJobProgressResponse,
    summary="Poll transformation-level progress for a BLOOM LENS job",
)
def get_job_progress(
    job_id: UUID,
    current_user: AuthenticatedUser = Depends(get_current_user),
    service: LensOrchestrationService = Depends(get_lens_orchestration_service),
) -> LensJobProgressResponse:
    return service.get_progress(job_id=job_id, user_id=current_user.id)


@router.get(
    "/jobs/{job_id}/transformations",
    response_model=list[LensTransformationRunResponse],
    summary="List transformation runs in a BLOOM LENS job",
)
def list_transformations(
    job_id: UUID,
    current_user: AuthenticatedUser = Depends(get_current_user),
    service: LensOrchestrationService = Depends(get_lens_orchestration_service),
) -> list[LensTransformationRunResponse]:
    return [
        LensTransformationRunResponse.model_validate(r)
        for r in service.list_transformations(job_id=job_id, user_id=current_user.id)
    ]


@router.get(
    "/jobs/{job_id}/transformations/{run_id}",
    response_model=LensTransformationRunResponse,
    summary="Get a single transformation run",
)
def get_transformation(
    job_id: UUID,
    run_id: UUID,
    current_user: AuthenticatedUser = Depends(get_current_user),
    service: LensOrchestrationService = Depends(get_lens_orchestration_service),
) -> LensTransformationRunResponse:
    return LensTransformationRunResponse.model_validate(
        service.get_transformation_run(
            job_id=job_id, run_id=run_id, user_id=current_user.id
        )
    )


@router.get(
    "/jobs/{job_id}/results",
    response_model=list[LensResultResponse],
    summary="List provenance-linked feature results produced by a BLOOM LENS job",
)
def list_results(
    job_id: UUID,
    current_user: AuthenticatedUser = Depends(get_current_user),
    service: LensOrchestrationService = Depends(get_lens_orchestration_service),
) -> list[LensResultResponse]:
    return [
        LensResultResponse.model_validate(r)
        for r in service.list_results(job_id=job_id, user_id=current_user.id)
    ]


@router.get(
    "/results/{result_id}",
    response_model=LensResultResponse,
    summary="Get a single BLOOM LENS provenance result record",
)
def get_result(
    result_id: UUID,
    current_user: AuthenticatedUser = Depends(get_current_user),
    service: LensOrchestrationService = Depends(get_lens_orchestration_service),
) -> LensResultResponse:
    return LensResultResponse.model_validate(
        service.get_result(result_id=result_id, user_id=current_user.id)
    )


@router.post(
    "/jobs/{job_id}/export",
    summary="Export assembled BLOOM LENS learning pack in PDF, DOCX, Markdown, TXT, or JSON",
)
def export_job(
    job_id: UUID,
    payload: LensExportRequest,
    current_user: AuthenticatedUser = Depends(get_current_user),
    service: LensOrchestrationService = Depends(get_lens_orchestration_service),
) -> Response:
    data, mime, filename = service.export_job(
        job_id=job_id,
        user_id=current_user.id,
        export_format=payload.export_format,
    )
    return Response(
        content=data,
        media_type=mime,
        headers={"Content-Disposition": f'attachment; filename="{filename}"'},
    )


def register_lens_health() -> None:
    def _probe() -> FeatureHealthReport:
        provider = create_ai_provider(get_ai_settings())
        configured = provider.is_configured()
        return FeatureHealthReport(
            name="bloom_lens",
            status="healthy" if configured else "degraded",
            details={"ai_provider": provider.provider_name, "ai_configured": configured},
        )

    health_registry.register("bloom_lens", _probe)


__all__ = ["register_lens_health", "router"]
