"""Extracted document content and page/slide retrieval endpoints."""

from uuid import UUID

from fastapi import APIRouter, Depends, Path

from BLOOM_READER.backend.dependencies import (
    AuthenticatedUser,
    get_current_user,
    get_reading_service,
)
from BLOOM_READER.backend.schemas import DocumentContentResponse, DocumentPageResponse
from BLOOM_READER.backend.services import ReadingService

router = APIRouter()


@router.get(
    "/documents/{document_id}/content",
    response_model=DocumentContentResponse,
    summary="Retrieve full extracted document content",
    description=(
        "Returns normalized extracted text ordered by page or slide boundaries, "
        "preserving extraction method and OCR metadata."
    ),
)
def get_document_content(
    document_id: UUID,
    current_user: AuthenticatedUser = Depends(get_current_user),
    service: ReadingService = Depends(get_reading_service),
) -> DocumentContentResponse:
    doc, pages = service.get_document_content(
        document_id=document_id, user_id=current_user.id
    )
    page_schemas = [DocumentPageResponse.model_validate(p) for p in pages]
    combined = "\n\n".join(
        p.extracted_text for p in page_schemas if p.extracted_text
    ).strip()
    return DocumentContentResponse(
        document_id=doc.id,
        original_filename=doc.original_filename,
        original_format=doc.original_format,
        processing_status=doc.processing_status,
        extraction_status=doc.extraction_status,
        page_count=doc.page_count,
        language=doc.language,
        warnings=list(doc.warnings or []),
        extracted_text=combined,
        pages=page_schemas,
    )


@router.get(
    "/documents/{document_id}/pages/{page_number}",
    response_model=DocumentPageResponse,
    summary="Retrieve a single extracted page or slide",
    description="Returns normalized text and extraction metadata for a specific 1-based page or slide.",
)
def get_document_page(
    document_id: UUID,
    page_number: int = Path(..., ge=1, description="1-based page or slide number."),
    current_user: AuthenticatedUser = Depends(get_current_user),
    service: ReadingService = Depends(get_reading_service),
) -> DocumentPageResponse:
    page = service.get_document_page(
        document_id=document_id,
        page_number=page_number,
        user_id=current_user.id,
    )
    return DocumentPageResponse.model_validate(page)
