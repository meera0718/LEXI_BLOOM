"""Document upload, listing, metadata retrieval, and deletion endpoints."""

import math
from uuid import UUID

from fastapi import APIRouter, BackgroundTasks, Depends, File, Form, Query, UploadFile, status

from BLOOM_READER.backend.config import ReaderSettings, get_reader_settings
from BLOOM_READER.backend.dependencies import (
    AuthenticatedUser,
    get_current_user,
    get_document_service,
    rate_limit_by_ip,
)
from BLOOM_READER.backend.exceptions import DocumentTooLarge
from BLOOM_READER.backend.schemas import (
    DocumentDeleteResponse,
    DocumentListResponse,
    DocumentMetadataResponse,
    DocumentRenameRequest,
    DocumentUploadResponse,
)
from BLOOM_READER.backend.services import DocumentService, FastAPIBackgroundDispatcher
from SHARED.api_contracts import PaginationMeta
from SHARED.constants import DocumentFormat, ProcessingStatus

router = APIRouter()

_CHUNK_SIZE = 1024 * 1024  # 1 MB bounded read chunks


async def _read_bounded_upload(upload: UploadFile, max_bytes: int) -> bytes:
    chunks: list[bytes] = []
    total = 0
    while True:
        chunk = await upload.read(_CHUNK_SIZE)
        if not chunk:
            break
        total += len(chunk)
        if total > max_bytes:
            raise DocumentTooLarge(
                f"Uploaded file exceeds maximum allowed size of {max_bytes} bytes."
            )
        chunks.append(chunk)
    return b"".join(chunks)


@router.post(
    "/documents",
    response_model=DocumentUploadResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Upload an educational document for extraction",
    description=(
        "Uploads and validates a document (PDF, DOCX, TXT, PPTX, JPG, JPEG, PNG), "
        "persists it into private storage under an internal UUID key, and queues "
        "background text extraction (including OCR for images and scanned PDF pages)."
    ),
    dependencies=[Depends(rate_limit_by_ip)],
)
async def upload_document(
    background_tasks: BackgroundTasks,
    file: UploadFile = File(..., description="Document file to upload."),
    ocr_language: str | None = Form(
        default=None,
        description="Optional ISO 639-2 OCR language code (defaults to 'eng').",
    ),
    current_user: AuthenticatedUser = Depends(get_current_user),
    service: DocumentService = Depends(get_document_service),
    settings: ReaderSettings = Depends(get_reader_settings),
) -> DocumentUploadResponse:
    raw_bytes = await _read_bounded_upload(file, settings.max_upload_size_bytes)
    dispatcher = FastAPIBackgroundDispatcher(background_tasks)
    doc, job = service.upload_document(
        user_id=current_user.id,
        filename=file.filename,
        content_type=file.content_type,
        data=raw_bytes,
        dispatcher=dispatcher,
        ocr_language=ocr_language,
    )
    return DocumentUploadResponse(
        document=DocumentMetadataResponse.model_validate(doc),
        job_id=job.id,
        job_status=job.status,
    )


@router.get(
    "/documents",
    response_model=DocumentListResponse,
    summary="List authenticated user's documents",
    description="Returns a paginated list of documents owned by the authenticated student.",
)
def list_documents(
    page: int = Query(default=1, ge=1, description="1-based page index."),
    page_size: int = Query(default=20, ge=1, le=100, description="Items per page."),
    original_format: DocumentFormat | None = Query(
        default=None, alias="format", description="Optional format filter."
    ),
    processing_status: ProcessingStatus | None = Query(
        default=None, description="Optional processing status filter."
    ),
    current_user: AuthenticatedUser = Depends(get_current_user),
    service: DocumentService = Depends(get_document_service),
) -> DocumentListResponse:
    items, total_items = service.list_documents(
        user_id=current_user.id,
        page=page,
        page_size=page_size,
        original_format=original_format.value if original_format else None,
        processing_status=processing_status.value if processing_status else None,
    )
    total_pages = math.ceil(total_items / page_size) if total_items > 0 else 0
    return DocumentListResponse(
        items=[DocumentMetadataResponse.model_validate(d) for d in items],
        pagination=PaginationMeta(
            page=page,
            page_size=page_size,
            total_items=total_items,
            total_pages=total_pages,
        ),
    )


@router.get(
    "/documents/{document_id}",
    response_model=DocumentMetadataResponse,
    summary="Get document metadata and status",
    description="Retrieves metadata and current processing status for an owned document.",
)
def get_document(
    document_id: UUID,
    current_user: AuthenticatedUser = Depends(get_current_user),
    service: DocumentService = Depends(get_document_service),
) -> DocumentMetadataResponse:
    doc = service.get_document(document_id=document_id, user_id=current_user.id)
    return DocumentMetadataResponse.model_validate(doc)


@router.patch(
    "/documents/{document_id}",
    response_model=DocumentMetadataResponse,
    summary="Rename an owned document",
    description="Updates the display filename for an owned document without duplicating stored records.",
)
def rename_document(
    document_id: UUID,
    payload: DocumentRenameRequest,
    current_user: AuthenticatedUser = Depends(get_current_user),
    service: DocumentService = Depends(get_document_service),
) -> DocumentMetadataResponse:
    doc = service.rename_document(
        document_id=document_id,
        user_id=current_user.id,
        filename=payload.filename,
    )
    return DocumentMetadataResponse.model_validate(doc)


@router.delete(
    "/documents/{document_id}",
    response_model=DocumentDeleteResponse,
    summary="Delete an owned document",
    description="Safely removes stored document bytes and soft-deletes the owned document record.",
)
def delete_document(
    document_id: UUID,
    current_user: AuthenticatedUser = Depends(get_current_user),
    service: DocumentService = Depends(get_document_service),
) -> DocumentDeleteResponse:
    service.delete_document(document_id=document_id, user_id=current_user.id)
    return DocumentDeleteResponse(document_id=document_id, deleted=True)
