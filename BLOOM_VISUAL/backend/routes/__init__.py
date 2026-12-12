"""BLOOM_VISUAL REST API routes under /api/v1/visual."""

import math
from uuid import UUID

from fastapi import APIRouter, Depends, Query, Response, status

from AI_ENGINE.adapters import create_ai_provider, inspect_ai_configuration
from AI_ENGINE.configuration import get_ai_settings
from BACKEND.app.core.health import health_registry
from BLOOM_VISUAL.backend.dependencies import (
    AuthenticatedUser,
    get_current_user,
    get_visual_ai_provider,
    get_visual_preference_service,
    get_visualization_service,
    rate_limit_by_ip,
)
from BLOOM_VISUAL.backend.schemas import (
    VisualAIStatusResponse,
    VisualizationDeleteResponse,
    VisualizationExportRequest,
    VisualizationGenerateRequest,
    VisualizationListResponse,
    VisualizationPatchRequest,
    VisualizationPreferenceResponse,
    VisualizationPreferenceUpdateRequest,
    VisualizationPutRequest,
    VisualizationResponse,
    VisualizationRevisionResponse,
    VisualizationSummaryItem,
)
from BLOOM_VISUAL.backend.services import (
    VisualizationPreferenceService,
    VisualizationService,
)
from BLOOM_VISUAL.backend.types import DiagramType
from SHARED.api_contracts import FeatureHealthReport, PaginationMeta

router = APIRouter(tags=["BLOOM VISUAL"])


@router.post(
    "/generate",
    response_model=VisualizationResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Generate a structured, editable visual diagram using AI_ENGINE",
    dependencies=[Depends(rate_limit_by_ip)],
)
def generate_visualization(
    payload: VisualizationGenerateRequest,
    current_user: AuthenticatedUser = Depends(get_current_user),
    service: VisualizationService = Depends(get_visualization_service),
) -> VisualizationResponse:
    viz = service.generate_visualization(user_id=current_user.id, payload=payload)
    return VisualizationResponse.model_validate(viz)


@router.get(
    "/visualizations",
    response_model=VisualizationListResponse,
    summary="List authenticated user's saved visualizations",
)
def list_visualizations(
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
    diagram_type: DiagramType | None = Query(default=None),
    search: str | None = Query(default=None, max_length=120),
    current_user: AuthenticatedUser = Depends(get_current_user),
    service: VisualizationService = Depends(get_visualization_service),
) -> VisualizationListResponse:
    items, total = service.list_visualizations(
        user_id=current_user.id,
        page=page,
        page_size=page_size,
        diagram_type=diagram_type.value if diagram_type else None,
        search=search,
    )
    summaries = [
        VisualizationSummaryItem(
            id=v.id,
            title=v.title,
            diagram_type=v.diagram_type,
            source_type=v.source_type,
            source_document_id=v.source_document_id,
            source_result_id=v.source_result_id,
            status=v.status,
            node_count=len(v.nodes),
            edge_count=len(v.edges),
            created_at=v.created_at,
            updated_at=v.updated_at,
        )
        for v in items
    ]
    total_pages = math.ceil(total / page_size) if total > 0 else 0
    return VisualizationListResponse(
        items=summaries,
        pagination=PaginationMeta(
            page=page,
            page_size=page_size,
            total_items=total,
            total_pages=total_pages,
        ),
    )


@router.get(
    "/visualizations/{visualization_id}",
    response_model=VisualizationResponse,
    summary="Get full visualization with nodes and edges",
)
def get_visualization(
    visualization_id: UUID,
    current_user: AuthenticatedUser = Depends(get_current_user),
    service: VisualizationService = Depends(get_visualization_service),
) -> VisualizationResponse:
    viz = service.get_visualization(
        visualization_id=visualization_id, user_id=current_user.id
    )
    return VisualizationResponse.model_validate(viz)


@router.put(
    "/visualizations/{visualization_id}",
    response_model=VisualizationResponse,
    summary="Replace visualization metadata, nodes, and edges",
)
def put_visualization(
    visualization_id: UUID,
    payload: VisualizationPutRequest,
    current_user: AuthenticatedUser = Depends(get_current_user),
    service: VisualizationService = Depends(get_visualization_service),
) -> VisualizationResponse:
    viz = service.put_visualization(
        visualization_id=visualization_id,
        user_id=current_user.id,
        payload=payload,
    )
    return VisualizationResponse.model_validate(viz)


@router.patch(
    "/visualizations/{visualization_id}",
    response_model=VisualizationResponse,
    summary="Partially update visualization title, nodes, or edges",
)
def patch_visualization(
    visualization_id: UUID,
    payload: VisualizationPatchRequest,
    current_user: AuthenticatedUser = Depends(get_current_user),
    service: VisualizationService = Depends(get_visualization_service),
) -> VisualizationResponse:
    viz = service.patch_visualization(
        visualization_id=visualization_id,
        user_id=current_user.id,
        payload=payload,
    )
    return VisualizationResponse.model_validate(viz)


@router.post(
    "/visualizations/{visualization_id}/duplicate",
    response_model=VisualizationResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Duplicate an owned visualization",
)
def duplicate_visualization(
    visualization_id: UUID,
    current_user: AuthenticatedUser = Depends(get_current_user),
    service: VisualizationService = Depends(get_visualization_service),
) -> VisualizationResponse:
    viz = service.duplicate_visualization(
        visualization_id=visualization_id, user_id=current_user.id
    )
    return VisualizationResponse.model_validate(viz)


@router.delete(
    "/visualizations/{visualization_id}",
    response_model=VisualizationDeleteResponse,
    summary="Delete an owned visualization",
)
def delete_visualization(
    visualization_id: UUID,
    current_user: AuthenticatedUser = Depends(get_current_user),
    service: VisualizationService = Depends(get_visualization_service),
) -> VisualizationDeleteResponse:
    service.delete_visualization(
        visualization_id=visualization_id, user_id=current_user.id
    )
    return VisualizationDeleteResponse(visualization_id=visualization_id)


@router.get(
    "/visualizations/{visualization_id}/revisions",
    response_model=list[VisualizationRevisionResponse],
    summary="Retrieve saved revision history for a visualization",
)
def list_visualization_revisions(
    visualization_id: UUID,
    current_user: AuthenticatedUser = Depends(get_current_user),
    service: VisualizationService = Depends(get_visualization_service),
) -> list[VisualizationRevisionResponse]:
    revs = service.list_revisions(
        visualization_id=visualization_id, user_id=current_user.id
    )
    return [VisualizationRevisionResponse.model_validate(r) for r in revs]


@router.get(
    "/preferences",
    response_model=VisualizationPreferenceResponse,
    summary="Get saved visualization preferences",
)
def get_visual_preferences(
    current_user: AuthenticatedUser = Depends(get_current_user),
    service: VisualizationPreferenceService = Depends(get_visual_preference_service),
) -> VisualizationPreferenceResponse:
    pref = service.get_preferences(user_id=current_user.id)
    return VisualizationPreferenceResponse.model_validate(pref)


@router.put(
    "/preferences",
    response_model=VisualizationPreferenceResponse,
    summary="Update saved visualization preferences",
)
def update_visual_preferences(
    payload: VisualizationPreferenceUpdateRequest,
    current_user: AuthenticatedUser = Depends(get_current_user),
    service: VisualizationPreferenceService = Depends(get_visual_preference_service),
) -> VisualizationPreferenceResponse:
    pref = service.update_preferences(user_id=current_user.id, payload=payload)
    return VisualizationPreferenceResponse.model_validate(pref)


@router.post(
    "/visualizations/{visualization_id}/export",
    summary="Export an owned visualization to PNG, SVG, or PDF",
)
def export_visualization(
    visualization_id: UUID,
    payload: VisualizationExportRequest,
    current_user: AuthenticatedUser = Depends(get_current_user),
    service: VisualizationService = Depends(get_visualization_service),
) -> Response:
    content_bytes, mime_type, filename = service.export_visualization(
        visualization_id=visualization_id,
        user_id=current_user.id,
        export_format=payload.format,
    )
    return Response(
        content=content_bytes,
        media_type=mime_type,
        headers={"Content-Disposition": f'attachment; filename="{filename}"'},
    )


@router.get(
    "/ai-status",
    response_model=VisualAIStatusResponse,
    summary="Check non-secret AI provider readiness for BLOOM VISUAL",
)
def get_visual_ai_status() -> VisualAIStatusResponse:
    diag = inspect_ai_configuration(get_ai_settings())
    return VisualAIStatusResponse(**diag)  # type: ignore[arg-type]


def check_visual_health() -> FeatureHealthReport:
    provider = create_ai_provider(get_ai_settings())
    configured = provider.is_configured()
    return FeatureHealthReport(
        name="bloom_visual",
        status="healthy" if configured else "degraded",
        details={"ai_provider": provider.provider_name, "ai_configured": configured},
    )


def register_visual_health() -> None:
    health_registry.register("bloom_visual", check_visual_health)


__all__ = ["check_visual_health", "register_visual_health", "router"]
