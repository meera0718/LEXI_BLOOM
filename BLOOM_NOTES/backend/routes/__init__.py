"""BLOOM_NOTES REST API routes under /api/v1/notes."""

import math
from uuid import UUID

from fastapi import APIRouter, Depends, Query, Response, status

from AI_ENGINE.adapters import create_ai_provider
from AI_ENGINE.configuration import get_ai_settings
from BACKEND.app.core.health import health_registry
from BLOOM_NOTES.backend.dependencies import (
    AuthenticatedUser,
    get_current_user,
    get_note_annotation_service,
    get_note_folder_service,
    get_note_generation_service,
    get_note_preference_service,
    get_note_service,
    get_note_tag_service,
    get_notes_ai_provider,
    rate_limit_by_ip,
)
from BLOOM_NOTES.backend.schemas import (
    NoteAnnotationCreateRequest,
    NoteAnnotationResponse,
    NoteAnnotationUpdateRequest,
    NoteCreateRequest,
    NoteDeleteResponse,
    NoteExportRequest,
    NoteFolderCreateRequest,
    NoteFolderListResponse,
    NoteFolderResponse,
    NoteFolderUpdateRequest,
    NoteGenerateRequest,
    NoteGenerateResponse,
    NoteGenerationJobResponse,
    NoteListResponse,
    NotePreferenceResponse,
    NotePreferenceUpdateRequest,
    NoteResponse,
    NoteSummaryResponse,
    NoteTagCreateRequest,
    NoteTagListResponse,
    NoteTagResponse,
    NoteTagUpdateRequest,
    NoteToggleFlagRequest,
    NoteUpdateRequest,
)
from BLOOM_NOTES.backend.services import (
    NoteAnnotationService,
    NoteFolderService,
    NoteGenerationService,
    NotePreferenceService,
    NoteService,
    NoteTagService,
)
from SHARED.api_contracts import FeatureHealthReport, PaginationMeta

router = APIRouter(tags=["BLOOM NOTES"])


# ---------------- Preferences & Search & AI Generation ----------------
# Note: Static prefixes declared before /{note_id} to prevent UUID path conflicts.


@router.get(
    "/preferences",
    response_model=NotePreferenceResponse,
    summary="Get dyslexia-friendly notes preferences",
)
def get_preferences(
    current_user: AuthenticatedUser = Depends(get_current_user),
    service: NotePreferenceService = Depends(get_note_preference_service),
) -> NotePreferenceResponse:
    return NotePreferenceResponse.model_validate(
        service.get_preferences(user_id=current_user.id)
    )


@router.put(
    "/preferences",
    response_model=NotePreferenceResponse,
    summary="Update dyslexia-friendly notes preferences",
)
def update_preferences(
    payload: NotePreferenceUpdateRequest,
    current_user: AuthenticatedUser = Depends(get_current_user),
    service: NotePreferenceService = Depends(get_note_preference_service),
) -> NotePreferenceResponse:
    return NotePreferenceResponse.model_validate(
        service.update_preferences(user_id=current_user.id, payload=payload)
    )


@router.get(
    "/search",
    response_model=NoteListResponse,
    summary="Search notes by title, description, or body content",
)
def search_notes(
    q: str = Query(default="", max_length=120),
    folder_id: UUID | None = Query(default=None),
    tag_id: UUID | None = Query(default=None),
    source_type: str | None = Query(default=None),
    archived: bool | None = Query(default=False),
    sort_by: str = Query(default="updated_at"),
    sort_order: str = Query(default="desc"),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
    current_user: AuthenticatedUser = Depends(get_current_user),
    service: NoteService = Depends(get_note_service),
) -> NoteListResponse:
    items, total = service.list_notes(
        user_id=current_user.id,
        page=page,
        page_size=page_size,
        folder_id=folder_id,
        tag_id=tag_id,
        source_type=source_type,
        archived=archived,
        search=q or None,
        sort_by=sort_by,
        sort_order=sort_order,
    )
    return NoteListResponse(
        items=[NoteSummaryResponse.model_validate(n) for n in items],
        pagination=PaginationMeta(
            page=page,
            page_size=page_size,
            total_items=total,
            total_pages=math.ceil(total / page_size) if total > 0 else 0,
        ),
    )


@router.post(
    "/generate",
    response_model=NoteGenerateResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Generate structured study notes from Reader, Simplify, or text sources",
    dependencies=[Depends(rate_limit_by_ip)],
)
def generate_note(
    payload: NoteGenerateRequest,
    current_user: AuthenticatedUser = Depends(get_current_user),
    service: NoteGenerationService = Depends(get_note_generation_service),
) -> NoteGenerateResponse:
    job, note = service.generate_note(user_id=current_user.id, payload=payload)
    return NoteGenerateResponse(
        job=NoteGenerationJobResponse.model_validate(job),
        note=NoteResponse.model_validate(note),
    )


@router.get(
    "/generation-jobs/{job_id}",
    response_model=NoteGenerationJobResponse,
    summary="Get note AI generation job status",
)
def get_generation_job(
    job_id: UUID,
    current_user: AuthenticatedUser = Depends(get_current_user),
    service: NoteGenerationService = Depends(get_note_generation_service),
) -> NoteGenerationJobResponse:
    return NoteGenerationJobResponse.model_validate(
        service.get_job(job_id=job_id, user_id=current_user.id)
    )


@router.post(
    "/generation-jobs/{job_id}/cancel",
    response_model=NoteGenerationJobResponse,
    summary="Cancel an active note AI generation job",
)
def cancel_generation_job(
    job_id: UUID,
    current_user: AuthenticatedUser = Depends(get_current_user),
    service: NoteGenerationService = Depends(get_note_generation_service),
) -> NoteGenerationJobResponse:
    return NoteGenerationJobResponse.model_validate(
        service.cancel_job(job_id=job_id, user_id=current_user.id)
    )


# ---------------- Folders ----------------


@router.post(
    "/folders",
    response_model=NoteFolderResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Create a note folder",
)
def create_folder(
    payload: NoteFolderCreateRequest,
    current_user: AuthenticatedUser = Depends(get_current_user),
    service: NoteFolderService = Depends(get_note_folder_service),
) -> NoteFolderResponse:
    return NoteFolderResponse.model_validate(
        service.create_folder(user_id=current_user.id, payload=payload)
    )


@router.get(
    "/folders",
    response_model=NoteFolderListResponse,
    summary="List note folders",
)
def list_folders(
    current_user: AuthenticatedUser = Depends(get_current_user),
    service: NoteFolderService = Depends(get_note_folder_service),
) -> NoteFolderListResponse:
    return NoteFolderListResponse(
        items=[
            NoteFolderResponse.model_validate(f)
            for f in service.list_folders(user_id=current_user.id)
        ]
    )


@router.get(
    "/folders/{folder_id}",
    response_model=NoteFolderResponse,
    summary="Get a note folder",
)
def get_folder(
    folder_id: UUID,
    current_user: AuthenticatedUser = Depends(get_current_user),
    service: NoteFolderService = Depends(get_note_folder_service),
) -> NoteFolderResponse:
    return NoteFolderResponse.model_validate(
        service.get_folder(folder_id=folder_id, user_id=current_user.id)
    )


@router.put(
    "/folders/{folder_id}",
    response_model=NoteFolderResponse,
    summary="Update a note folder",
)
def update_folder(
    folder_id: UUID,
    payload: NoteFolderUpdateRequest,
    current_user: AuthenticatedUser = Depends(get_current_user),
    service: NoteFolderService = Depends(get_note_folder_service),
) -> NoteFolderResponse:
    return NoteFolderResponse.model_validate(
        service.update_folder(
            folder_id=folder_id, user_id=current_user.id, payload=payload
        )
    )


@router.delete(
    "/folders/{folder_id}",
    status_code=status.HTTP_200_OK,
    summary="Delete a note folder",
)
def delete_folder(
    folder_id: UUID,
    current_user: AuthenticatedUser = Depends(get_current_user),
    service: NoteFolderService = Depends(get_note_folder_service),
) -> dict[str, object]:
    service.delete_folder(folder_id=folder_id, user_id=current_user.id)
    return {"deleted": True, "folder_id": str(folder_id)}


# ---------------- Tags ----------------


@router.post(
    "/tags",
    response_model=NoteTagResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Create a note tag",
)
def create_tag(
    payload: NoteTagCreateRequest,
    current_user: AuthenticatedUser = Depends(get_current_user),
    service: NoteTagService = Depends(get_note_tag_service),
) -> NoteTagResponse:
    return NoteTagResponse.model_validate(
        service.create_tag(user_id=current_user.id, payload=payload)
    )


@router.get(
    "/tags",
    response_model=NoteTagListResponse,
    summary="List user tags",
)
def list_tags(
    current_user: AuthenticatedUser = Depends(get_current_user),
    service: NoteTagService = Depends(get_note_tag_service),
) -> NoteTagListResponse:
    return NoteTagListResponse(
        items=[
            NoteTagResponse.model_validate(t)
            for t in service.list_tags(user_id=current_user.id)
        ]
    )


@router.put(
    "/tags/{tag_id}",
    response_model=NoteTagResponse,
    summary="Rename a note tag",
)
def update_tag(
    tag_id: UUID,
    payload: NoteTagUpdateRequest,
    current_user: AuthenticatedUser = Depends(get_current_user),
    service: NoteTagService = Depends(get_note_tag_service),
) -> NoteTagResponse:
    return NoteTagResponse.model_validate(
        service.update_tag(tag_id=tag_id, user_id=current_user.id, payload=payload)
    )


@router.delete(
    "/tags/{tag_id}",
    summary="Delete a note tag",
)
def delete_tag(
    tag_id: UUID,
    current_user: AuthenticatedUser = Depends(get_current_user),
    service: NoteTagService = Depends(get_note_tag_service),
) -> dict[str, object]:
    service.delete_tag(tag_id=tag_id, user_id=current_user.id)
    return {"deleted": True, "tag_id": str(tag_id)}


# ---------------- Notes CRUD, Actions, Annotations & Export ----------------


@router.post(
    "",
    response_model=NoteResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Create a note",
)
def create_note(
    payload: NoteCreateRequest,
    current_user: AuthenticatedUser = Depends(get_current_user),
    service: NoteService = Depends(get_note_service),
) -> NoteResponse:
    return NoteResponse.model_validate(
        service.create_note(user_id=current_user.id, payload=payload)
    )


@router.get(
    "",
    response_model=NoteListResponse,
    summary="List notes with filtering and sorting",
)
def list_notes(
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
    folder_id: UUID | None = Query(default=None),
    tag_id: UUID | None = Query(default=None),
    source_type: str | None = Query(default=None),
    pinned_only: bool | None = Query(default=None),
    favourite_only: bool | None = Query(default=None),
    archived: bool | None = Query(default=False),
    search: str | None = Query(default=None, max_length=120),
    sort_by: str = Query(default="updated_at"),
    sort_order: str = Query(default="desc"),
    current_user: AuthenticatedUser = Depends(get_current_user),
    service: NoteService = Depends(get_note_service),
) -> NoteListResponse:
    items, total = service.list_notes(
        user_id=current_user.id,
        page=page,
        page_size=page_size,
        folder_id=folder_id,
        tag_id=tag_id,
        source_type=source_type,
        pinned_only=pinned_only,
        favourite_only=favourite_only,
        archived=archived,
        search=search,
        sort_by=sort_by,
        sort_order=sort_order,
    )
    return NoteListResponse(
        items=[NoteSummaryResponse.model_validate(n) for n in items],
        pagination=PaginationMeta(
            page=page,
            page_size=page_size,
            total_items=total,
            total_pages=math.ceil(total / page_size) if total > 0 else 0,
        ),
    )


@router.get(
    "/{note_id}",
    response_model=NoteResponse,
    summary="Get a single note",
)
def get_note(
    note_id: UUID,
    current_user: AuthenticatedUser = Depends(get_current_user),
    service: NoteService = Depends(get_note_service),
) -> NoteResponse:
    return NoteResponse.model_validate(
        service.get_note(note_id=note_id, user_id=current_user.id)
    )


@router.put(
    "/{note_id}",
    response_model=NoteResponse,
    summary="Replace/save note content with optimistic concurrency check",
)
def put_note(
    note_id: UUID,
    payload: NoteUpdateRequest,
    current_user: AuthenticatedUser = Depends(get_current_user),
    service: NoteService = Depends(get_note_service),
) -> NoteResponse:
    return NoteResponse.model_validate(
        service.update_note(note_id=note_id, user_id=current_user.id, payload=payload)
    )


@router.patch(
    "/{note_id}",
    response_model=NoteResponse,
    summary="Partially update note metadata or body",
)
def patch_note(
    note_id: UUID,
    payload: NoteUpdateRequest,
    current_user: AuthenticatedUser = Depends(get_current_user),
    service: NoteService = Depends(get_note_service),
) -> NoteResponse:
    return NoteResponse.model_validate(
        service.update_note(note_id=note_id, user_id=current_user.id, payload=payload)
    )


@router.delete(
    "/{note_id}",
    response_model=NoteDeleteResponse,
    summary="Delete a note",
)
def delete_note(
    note_id: UUID,
    current_user: AuthenticatedUser = Depends(get_current_user),
    service: NoteService = Depends(get_note_service),
) -> NoteDeleteResponse:
    service.delete_note(note_id=note_id, user_id=current_user.id)
    return NoteDeleteResponse(note_id=note_id, deleted=True)


@router.post(
    "/{note_id}/duplicate",
    response_model=NoteResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Duplicate a note",
)
def duplicate_note(
    note_id: UUID,
    current_user: AuthenticatedUser = Depends(get_current_user),
    service: NoteService = Depends(get_note_service),
) -> NoteResponse:
    return NoteResponse.model_validate(
        service.duplicate_note(note_id=note_id, user_id=current_user.id)
    )


@router.post(
    "/{note_id}/pin",
    response_model=NoteResponse,
    summary="Pin or unpin a note",
)
def pin_note(
    note_id: UUID,
    payload: NoteToggleFlagRequest | None = None,
    current_user: AuthenticatedUser = Depends(get_current_user),
    service: NoteService = Depends(get_note_service),
) -> NoteResponse:
    return NoteResponse.model_validate(
        service.toggle_flag(
            note_id=note_id,
            user_id=current_user.id,
            field_name="is_pinned",
            value=payload.value if payload else None,
        )
    )


@router.post(
    "/{note_id}/favourite",
    response_model=NoteResponse,
    summary="Mark or unmark note as favourite",
)
def favourite_note(
    note_id: UUID,
    payload: NoteToggleFlagRequest | None = None,
    current_user: AuthenticatedUser = Depends(get_current_user),
    service: NoteService = Depends(get_note_service),
) -> NoteResponse:
    return NoteResponse.model_validate(
        service.toggle_flag(
            note_id=note_id,
            user_id=current_user.id,
            field_name="is_favourite",
            value=payload.value if payload else None,
        )
    )


@router.post(
    "/{note_id}/archive",
    response_model=NoteResponse,
    summary="Archive or restore a note",
)
def archive_note(
    note_id: UUID,
    payload: NoteToggleFlagRequest | None = None,
    current_user: AuthenticatedUser = Depends(get_current_user),
    service: NoteService = Depends(get_note_service),
) -> NoteResponse:
    return NoteResponse.model_validate(
        service.toggle_flag(
            note_id=note_id,
            user_id=current_user.id,
            field_name="is_archived",
            value=payload.value if payload else None,
        )
    )


@router.post(
    "/{note_id}/annotations",
    response_model=NoteAnnotationResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Add a highlight, comment, question, or bookmark annotation to a note",
)
def create_annotation(
    note_id: UUID,
    payload: NoteAnnotationCreateRequest,
    current_user: AuthenticatedUser = Depends(get_current_user),
    service: NoteAnnotationService = Depends(get_note_annotation_service),
) -> NoteAnnotationResponse:
    return NoteAnnotationResponse.model_validate(
        service.create_annotation(
            note_id=note_id, user_id=current_user.id, payload=payload
        )
    )


@router.get(
    "/{note_id}/annotations",
    response_model=list[NoteAnnotationResponse],
    summary="List annotations on a note",
)
def list_annotations(
    note_id: UUID,
    current_user: AuthenticatedUser = Depends(get_current_user),
    service: NoteAnnotationService = Depends(get_note_annotation_service),
) -> list[NoteAnnotationResponse]:
    return [
        NoteAnnotationResponse.model_validate(a)
        for a in service.list_annotations(note_id=note_id, user_id=current_user.id)
    ]


@router.put(
    "/{note_id}/annotations/{annotation_id}",
    response_model=NoteAnnotationResponse,
    summary="Update a note annotation",
)
def update_annotation(
    note_id: UUID,
    annotation_id: UUID,
    payload: NoteAnnotationUpdateRequest,
    current_user: AuthenticatedUser = Depends(get_current_user),
    service: NoteAnnotationService = Depends(get_note_annotation_service),
) -> NoteAnnotationResponse:
    return NoteAnnotationResponse.model_validate(
        service.update_annotation(
            note_id=note_id,
            annotation_id=annotation_id,
            user_id=current_user.id,
            payload=payload,
        )
    )


@router.delete(
    "/{note_id}/annotations/{annotation_id}",
    summary="Delete a note annotation",
)
def delete_annotation(
    note_id: UUID,
    annotation_id: UUID,
    current_user: AuthenticatedUser = Depends(get_current_user),
    service: NoteAnnotationService = Depends(get_note_annotation_service),
) -> dict[str, object]:
    service.delete_annotation(
        note_id=note_id, annotation_id=annotation_id, user_id=current_user.id
    )
    return {"deleted": True, "annotation_id": str(annotation_id)}


@router.post(
    "/{note_id}/export",
    summary="Export a note as real PDF, DOCX, Markdown, or TXT",
)
def export_note(
    note_id: UUID,
    payload: NoteExportRequest,
    current_user: AuthenticatedUser = Depends(get_current_user),
    service: NoteService = Depends(get_note_service),
) -> Response:
    data, mime, filename = service.export_note(
        note_id=note_id,
        user_id=current_user.id,
        export_format=payload.export_format,
    )
    return Response(
        content=data,
        media_type=mime,
        headers={"Content-Disposition": f'attachment; filename="{filename}"'},
    )


def register_notes_health() -> None:
    def _probe() -> FeatureHealthReport:
        provider = create_ai_provider(get_ai_settings())
        configured = provider.is_configured()
        return FeatureHealthReport(
            name="bloom_notes",
            status="healthy" if configured else "degraded",
            details={"ai_provider": provider.provider_name, "ai_configured": configured},
        )

    health_registry.register("bloom_notes", _probe)


__all__ = ["register_notes_health", "router"]
