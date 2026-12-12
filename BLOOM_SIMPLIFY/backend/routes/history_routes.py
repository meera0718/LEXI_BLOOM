"""Simplification history listing and deletion endpoints."""

import math
from uuid import UUID

from fastapi import APIRouter, Depends, Query

from BLOOM_SIMPLIFY.backend.dependencies import (
    AuthenticatedUser,
    get_current_user,
    get_history_service,
)
from BLOOM_SIMPLIFY.backend.schemas import (
    DeleteHistoryResponse,
    SimplificationHistoryListResponse,
)
from BLOOM_SIMPLIFY.backend.services import SimplifyHistoryService
from BLOOM_SIMPLIFY.backend.types import SimplificationMode
from SHARED.api_contracts import PaginationMeta

router = APIRouter()


@router.get(
    "/history",
    response_model=SimplificationHistoryListResponse,
    summary="List saved simplification history",
)
def list_simplification_history(
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
    simplification_mode: SimplificationMode | None = Query(
        default=None, alias="mode"
    ),
    source_document_id: UUID | None = Query(default=None),
    current_user: AuthenticatedUser = Depends(get_current_user),
    history_service: SimplifyHistoryService = Depends(get_history_service),
) -> SimplificationHistoryListResponse:
    items, total = history_service.list_history(
        user_id=current_user.id,
        page=page,
        page_size=page_size,
        simplification_mode=(
            simplification_mode.value if simplification_mode else None
        ),
        source_document_id=source_document_id,
    )
    total_pages = math.ceil(total / page_size) if total > 0 else 0
    return SimplificationHistoryListResponse(
        items=items,
        pagination=PaginationMeta(
            page=page,
            page_size=page_size,
            total_items=total,
            total_pages=total_pages,
        ),
    )


@router.delete(
    "/history/{result_id}",
    response_model=DeleteHistoryResponse,
    summary="Delete a saved simplification result",
)
def delete_simplification_history_item(
    result_id: UUID,
    current_user: AuthenticatedUser = Depends(get_current_user),
    history_service: SimplifyHistoryService = Depends(get_history_service),
) -> DeleteHistoryResponse:
    history_service.delete_result(result_id=result_id, user_id=current_user.id)
    return DeleteHistoryResponse(result_id=result_id)
