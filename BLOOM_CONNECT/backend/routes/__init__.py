"""BLOOM_CONNECT REST API routes under /api/v1/connect."""

from uuid import UUID

from fastapi import APIRouter, BackgroundTasks, Depends, Query, status

from BACKEND.app.core.health import health_registry
from BLOOM_CONNECT.backend.dependencies import (
    AuthenticatedUser,
    get_connect_auth_service,
    get_connect_integration_service,
    get_connect_preference_service,
    get_current_user,
    rate_limit_by_ip,
)
from BLOOM_CONNECT.backend.schemas import (
    ConnectActivityResponse,
    ConnectAuthResponse,
    ConnectCapabilitiesResponse,
    ConnectCapturedSourceListResponse,
    ConnectLibraryCategory,
    ConnectLibraryDeleteResponse,
    ConnectLibraryResponse,
    ConnectLoginRequest,
    ConnectLogoutRequest,
    ConnectLogoutResponse,
    ConnectPreferenceResponse,
    ConnectPreferenceUpdateRequest,
    ConnectRefreshRequest,
    ConnectSessionExchangeRequest,
    ConnectSessionInfoResponse,
    ConnectSessionListResponse,
    ConnectUrlFetchRequest,
    ConnectUrlFetchResponse,
    ReaderIngestRequest,
)
from BLOOM_CONNECT.backend.services import (
    ConnectAuthService,
    ConnectIntegrationService,
    ConnectPreferenceService,
)
from BLOOM_READER.backend.schemas import DocumentMetadataResponse, DocumentUploadResponse
from SHARED.api_contracts import FeatureHealthReport

router = APIRouter(tags=["BLOOM CONNECT"])


@router.get(
    "/capabilities",
    response_model=ConnectCapabilitiesResponse,
    summary="Inspect BLOOM CONNECT extension capabilities, limits, and privacy summary",
)
def get_capabilities(
    service: ConnectIntegrationService = Depends(get_connect_integration_service),
) -> ConnectCapabilitiesResponse:
    return service.get_capabilities()


@router.post(
    "/auth/login",
    response_model=ConnectAuthResponse,
    summary="Sign in to an existing LEXI BLOOM account and establish an extension session",
    dependencies=[Depends(rate_limit_by_ip)],
)
def login_extension(
    payload: ConnectLoginRequest,
    service: ConnectAuthService = Depends(get_connect_auth_service),
) -> ConnectAuthResponse:
    return service.login_extension(payload)


@router.post(
    "/auth/exchange",
    response_model=ConnectAuthResponse,
    summary="Issue an extension session for an already authenticated user",
    dependencies=[Depends(rate_limit_by_ip)],
)
def exchange_session(
    payload: ConnectSessionExchangeRequest,
    current_user: AuthenticatedUser = Depends(get_current_user),
    service: ConnectAuthService = Depends(get_connect_auth_service),
) -> ConnectAuthResponse:
    return service.exchange_authenticated_user(
        user_id=current_user.id, payload=payload
    )


@router.post(
    "/auth/refresh",
    response_model=ConnectAuthResponse,
    summary="Rotate an extension refresh token and obtain a fresh Bearer access token",
    dependencies=[Depends(rate_limit_by_ip)],
)
def refresh_extension_session(
    payload: ConnectRefreshRequest,
    service: ConnectAuthService = Depends(get_connect_auth_service),
) -> ConnectAuthResponse:
    return service.refresh_session(payload.refresh_token)


@router.get(
    "/auth/session",
    response_model=ConnectSessionListResponse,
    summary="List active extension sessions for the authenticated user",
)
def list_extension_sessions(
    current_user: AuthenticatedUser = Depends(get_current_user),
    service: ConnectAuthService = Depends(get_connect_auth_service),
) -> ConnectSessionListResponse:
    rows = service.list_sessions(user_id=current_user.id)
    return ConnectSessionListResponse(
        items=[ConnectSessionInfoResponse.model_validate(r) for r in rows]
    )


@router.post(
    "/auth/logout",
    response_model=ConnectLogoutResponse,
    summary="Revoke extension session(s) on sign-out",
)
def logout_extension(
    payload: ConnectLogoutRequest = ConnectLogoutRequest(),
    current_user: AuthenticatedUser = Depends(get_current_user),
    service: ConnectAuthService = Depends(get_connect_auth_service),
) -> ConnectLogoutResponse:
    service.logout_session(user_id=current_user.id, payload=payload)
    return ConnectLogoutResponse()


@router.get(
    "/preferences",
    response_model=ConnectPreferenceResponse,
    summary="Get saved BLOOM CONNECT accessibility and privacy preferences",
)
def get_preferences(
    current_user: AuthenticatedUser = Depends(get_current_user),
    service: ConnectPreferenceService = Depends(get_connect_preference_service),
) -> ConnectPreferenceResponse:
    pref = service.get_preferences(user_id=current_user.id)
    return ConnectPreferenceResponse.model_validate(pref)


@router.put(
    "/preferences",
    response_model=ConnectPreferenceResponse,
    summary="Update saved BLOOM CONNECT accessibility and privacy preferences",
)
def update_preferences(
    payload: ConnectPreferenceUpdateRequest,
    current_user: AuthenticatedUser = Depends(get_current_user),
    service: ConnectPreferenceService = Depends(get_connect_preference_service),
) -> ConnectPreferenceResponse:
    pref = service.update_preferences(user_id=current_user.id, payload=payload)
    return ConnectPreferenceResponse.model_validate(pref)


@router.post(
    "/sources/ingest-reader",
    response_model=DocumentUploadResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Save validated webpage text or selection as a real BLOOM READER document",
    dependencies=[Depends(rate_limit_by_ip)],
)
def ingest_webpage_to_reader(
    payload: ReaderIngestRequest,
    background_tasks: BackgroundTasks,
    current_user: AuthenticatedUser = Depends(get_current_user),
    service: ConnectIntegrationService = Depends(get_connect_integration_service),
) -> DocumentUploadResponse:
    doc, job = service.ingest_webpage_to_reader(
        user_id=current_user.id,
        payload=payload,
        background_tasks=background_tasks,
    )
    return DocumentUploadResponse(
        document=DocumentMetadataResponse.model_validate(doc),
        job_id=job.id,
        job_status=job.status,
    )


@router.get(
    "/sources/captured",
    response_model=ConnectCapturedSourceListResponse,
    summary="List webpage and selection captures saved by the authenticated user",
)
def list_captured_sources(
    limit: int = Query(default=15, ge=1, le=30),
    current_user: AuthenticatedUser = Depends(get_current_user),
    service: ConnectIntegrationService = Depends(get_connect_integration_service),
) -> ConnectCapturedSourceListResponse:
    return ConnectCapturedSourceListResponse(
        items=service.list_captured_sources(user_id=current_user.id, limit=limit)
    )


@router.post(
    "/sources/fetch-url",
    response_model=ConnectUrlFetchResponse,
    summary="Safely fetch and extract readable educational text from a public http(s) URL",
    dependencies=[Depends(rate_limit_by_ip)],
)
def fetch_public_url(
    payload: ConnectUrlFetchRequest,
    background_tasks: BackgroundTasks,
    current_user: AuthenticatedUser = Depends(get_current_user),
    service: ConnectIntegrationService = Depends(get_connect_integration_service),
) -> ConnectUrlFetchResponse:
    return service.fetch_safe_webpage_url(
        user_id=current_user.id,
        payload=payload,
        background_tasks=background_tasks,
    )


@router.get(
    "/library",
    response_model=ConnectLibraryResponse,
    summary="List unified My Learning Library records across captured webpages and all 8 tools",
)
def get_learning_library(
    limit_per_category: int = Query(default=12, ge=1, le=30),
    current_user: AuthenticatedUser = Depends(get_current_user),
    service: ConnectIntegrationService = Depends(get_connect_integration_service),
) -> ConnectLibraryResponse:
    return ConnectLibraryResponse(
        items=service.list_library(
            user_id=current_user.id, limit_per_category=limit_per_category
        )
    )


@router.delete(
    "/library/{category}/{item_id}",
    response_model=ConnectLibraryDeleteResponse,
    summary="Delete an owned record from My Learning Library with ownership checks",
)
def delete_library_item(
    category: ConnectLibraryCategory,
    item_id: UUID,
    current_user: AuthenticatedUser = Depends(get_current_user),
    service: ConnectIntegrationService = Depends(get_connect_integration_service),
) -> ConnectLibraryDeleteResponse:
    service.delete_library_item(
        user_id=current_user.id, category=category, item_id=item_id
    )
    return ConnectLibraryDeleteResponse(
        deleted=True, category=category, item_id=str(item_id)
    )


@router.get(
    "/activity",
    response_model=ConnectActivityResponse,
    summary="Aggregate recent authenticated learning activity across LEXI BLOOM features",
)
def get_recent_activity(
    limit: int = Query(default=12, ge=1, le=24),
    current_user: AuthenticatedUser = Depends(get_current_user),
    service: ConnectIntegrationService = Depends(get_connect_integration_service),
) -> ConnectActivityResponse:
    items = service.list_recent_activity(user_id=current_user.id, limit=limit)
    return ConnectActivityResponse(items=items)


def check_connect_health() -> FeatureHealthReport:
    return FeatureHealthReport(
        name="bloom_connect",
        status="healthy",
        details={
            "auth_sessions_supported": True,
            "reader_webpage_ingest_supported": True,
            "min_chrome_version": "114",
        },
    )


def register_connect_health() -> None:
    health_registry.register("bloom_connect", check_connect_health)


__all__ = ["check_connect_health", "register_connect_health", "router"]
