"""Extraction status, reprocessing, and job progress endpoints."""

from uuid import UUID

from fastapi import APIRouter, BackgroundTasks, Body, Depends, status

from BLOOM_READER.backend.dependencies import (
    AuthenticatedUser,
    get_current_user,
    get_extraction_service,
    rate_limit_by_ip,
)
from BLOOM_READER.backend.schemas import (
    ExtractionJobResponse,
    ExtractionStatusResponse,
    ReprocessRequest,
    ReprocessResponse,
)
from BLOOM_READER.backend.services import ExtractionService, FastAPIBackgroundDispatcher

router = APIRouter()


@router.get(
    "/documents/{document_id}/status",
    response_model=ExtractionStatusResponse,
    summary="Get document extraction status",
    description="Returns extraction progress, warnings, and the latest extraction job details.",
)
def get_extraction_status(
    document_id: UUID,
    current_user: AuthenticatedUser = Depends(get_current_user),
    service: ExtractionService = Depends(get_extraction_service),
) -> ExtractionStatusResponse:
    doc, latest_job = service.get_status(
        document_id=document_id, user_id=current_user.id
    )
    return ExtractionStatusResponse(
        document_id=doc.id,
        processing_status=doc.processing_status,
        extraction_status=doc.extraction_status,
        page_count=doc.page_count,
        warnings=list(doc.warnings or []),
        latest_job=(
            ExtractionJobResponse.model_validate(latest_job)
            if latest_job is not None
            else None
        ),
    )


@router.post(
    "/documents/{document_id}/reprocess",
    response_model=ReprocessResponse,
    status_code=status.HTTP_202_ACCEPTED,
    summary="Reprocess an owned document",
    description=(
        "Queues a controlled reprocessing job for an owned document. Rejects requests "
        "with HTTP 409 if an extraction job is already queued or running."
    ),
    dependencies=[Depends(rate_limit_by_ip)],
)
def reprocess_document(
    document_id: UUID,
    background_tasks: BackgroundTasks,
    payload: ReprocessRequest | None = Body(default=None),
    current_user: AuthenticatedUser = Depends(get_current_user),
    service: ExtractionService = Depends(get_extraction_service),
) -> ReprocessResponse:
    dispatcher = FastAPIBackgroundDispatcher(background_tasks)
    job = service.request_reprocess(
        document_id=document_id,
        user_id=current_user.id,
        dispatcher=dispatcher,
        ocr_language=payload.ocr_language if payload else None,
    )
    return ReprocessResponse(
        document_id=document_id,
        job_id=job.id,
        status=job.status,
    )


@router.get(
    "/jobs/{job_id}",
    response_model=ExtractionJobResponse,
    summary="Get extraction job status",
    description="Retrieves progress, stage, and safe error details for an owned extraction job.",
)
def get_extraction_job(
    job_id: UUID,
    current_user: AuthenticatedUser = Depends(get_current_user),
    service: ExtractionService = Depends(get_extraction_service),
) -> ExtractionJobResponse:
    job = service.get_job(job_id=job_id, user_id=current_user.id)
    return ExtractionJobResponse.model_validate(job)
