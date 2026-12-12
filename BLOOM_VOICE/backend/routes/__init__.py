"""BLOOM_VOICE REST API routes under /api/v1/voice."""

import math
from uuid import UUID

from fastapi import APIRouter, Depends, Query, status

from BACKEND.app.core.health import health_registry
from BLOOM_VOICE.backend.dependencies import (
    AuthenticatedUser,
    get_current_user,
    get_voice_preference_service,
    get_voice_session_service,
)
from BLOOM_VOICE.backend.schemas import (
    VoicePreferenceResponse,
    VoicePreferenceUpdateRequest,
    VoiceSessionCreateRequest,
    VoiceSessionDeleteResponse,
    VoiceSessionListResponse,
    VoiceSessionProgressRequest,
    VoiceSessionResponse,
    VoiceSessionUpdateRequest,
)
from BLOOM_VOICE.backend.services import VoicePreferenceService, VoiceSessionService
from SHARED.api_contracts import FeatureHealthReport, PaginationMeta

router = APIRouter(tags=["BLOOM VOICE"])


@router.get(
    "/preferences",
    response_model=VoicePreferenceResponse,
    summary="Get saved listening preferences",
)
def get_voice_preferences(
    current_user: AuthenticatedUser = Depends(get_current_user),
    service: VoicePreferenceService = Depends(get_voice_preference_service),
) -> VoicePreferenceResponse:
    pref = service.get_preferences(user_id=current_user.id)
    return VoicePreferenceResponse.model_validate(pref)


@router.put(
    "/preferences",
    response_model=VoicePreferenceResponse,
    summary="Update saved listening preferences",
)
def update_voice_preferences(
    payload: VoicePreferenceUpdateRequest,
    current_user: AuthenticatedUser = Depends(get_current_user),
    service: VoicePreferenceService = Depends(get_voice_preference_service),
) -> VoicePreferenceResponse:
    pref = service.update_preferences(user_id=current_user.id, payload=payload)
    return VoicePreferenceResponse.model_validate(pref)


@router.post(
    "/sessions",
    response_model=VoiceSessionResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Create a guided listening session",
)
def create_voice_session(
    payload: VoiceSessionCreateRequest,
    current_user: AuthenticatedUser = Depends(get_current_user),
    service: VoiceSessionService = Depends(get_voice_session_service),
) -> VoiceSessionResponse:
    return service.create_session(user_id=current_user.id, payload=payload)


@router.get(
    "/sessions",
    response_model=VoiceSessionListResponse,
    summary="List authenticated user's listening sessions",
)
def list_voice_sessions(
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
    current_user: AuthenticatedUser = Depends(get_current_user),
    service: VoiceSessionService = Depends(get_voice_session_service),
) -> VoiceSessionListResponse:
    items, total = service.list_sessions(
        user_id=current_user.id, page=page, page_size=page_size
    )
    total_pages = math.ceil(total / page_size) if total > 0 else 0
    return VoiceSessionListResponse(
        items=[VoiceSessionResponse.model_validate(item) for item in items],
        pagination=PaginationMeta(
            page=page,
            page_size=page_size,
            total_items=total,
            total_pages=total_pages,
        ),
    )


@router.get(
    "/sessions/{session_id}",
    response_model=VoiceSessionResponse,
    summary="Get a listening session and resolved source text",
)
def get_voice_session(
    session_id: UUID,
    current_user: AuthenticatedUser = Depends(get_current_user),
    service: VoiceSessionService = Depends(get_voice_session_service),
) -> VoiceSessionResponse:
    return service.get_session(session_id=session_id, user_id=current_user.id)


@router.patch(
    "/sessions/{session_id}",
    response_model=VoiceSessionResponse,
    summary="Update listening session metadata or status",
)
def patch_voice_session(
    session_id: UUID,
    payload: VoiceSessionUpdateRequest,
    current_user: AuthenticatedUser = Depends(get_current_user),
    service: VoiceSessionService = Depends(get_voice_session_service),
) -> VoiceSessionResponse:
    row = service.update_session(
        session_id=session_id, user_id=current_user.id, payload=payload
    )
    return VoiceSessionResponse.model_validate(row)


@router.put(
    "/sessions/{session_id}/progress",
    response_model=VoiceSessionResponse,
    summary="Save sentence playback progress",
)
def update_voice_session_progress(
    session_id: UUID,
    payload: VoiceSessionProgressRequest,
    current_user: AuthenticatedUser = Depends(get_current_user),
    service: VoiceSessionService = Depends(get_voice_session_service),
) -> VoiceSessionResponse:
    row = service.update_progress(
        session_id=session_id, user_id=current_user.id, payload=payload
    )
    return VoiceSessionResponse.model_validate(row)


@router.post(
    "/sessions/{session_id}/complete",
    response_model=VoiceSessionResponse,
    summary="Mark listening session completed",
)
def complete_voice_session(
    session_id: UUID,
    current_user: AuthenticatedUser = Depends(get_current_user),
    service: VoiceSessionService = Depends(get_voice_session_service),
) -> VoiceSessionResponse:
    row = service.complete_session(session_id=session_id, user_id=current_user.id)
    return VoiceSessionResponse.model_validate(row)


@router.delete(
    "/sessions/{session_id}",
    response_model=VoiceSessionDeleteResponse,
    summary="Delete a listening session",
)
def delete_voice_session(
    session_id: UUID,
    current_user: AuthenticatedUser = Depends(get_current_user),
    service: VoiceSessionService = Depends(get_voice_session_service),
) -> VoiceSessionDeleteResponse:
    service.delete_session(session_id=session_id, user_id=current_user.id)
    return VoiceSessionDeleteResponse(session_id=session_id)


def check_voice_health() -> FeatureHealthReport:
    return FeatureHealthReport(
        name="bloom_voice",
        status="healthy",
        details={"tts_mode": "browser_web_speech_api", "session_tracking": True},
    )


def register_voice_health() -> None:
    health_registry.register("bloom_voice", check_voice_health)


__all__ = ["check_voice_health", "register_voice_health", "router"]
