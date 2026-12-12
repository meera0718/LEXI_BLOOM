"""Dyslexia-friendly reading preference management endpoints."""

from fastapi import APIRouter, Depends

from BLOOM_READER.backend.dependencies import (
    AuthenticatedUser,
    get_current_user,
    get_preference_service,
)
from BLOOM_READER.backend.schemas import (
    ReadingPreferenceResponse,
    ReadingPreferenceUpdateRequest,
)
from BLOOM_READER.backend.services import ReadingPreferenceService

router = APIRouter()


@router.get(
    "/preferences",
    response_model=ReadingPreferenceResponse,
    summary="Get saved reading preferences",
    description="Retrieves the authenticated student's dyslexia-friendly reading preferences (creating safe defaults if none exist).",
)
def get_preferences(
    current_user: AuthenticatedUser = Depends(get_current_user),
    service: ReadingPreferenceService = Depends(get_preference_service),
) -> ReadingPreferenceResponse:
    pref = service.get_preferences(user_id=current_user.id)
    return ReadingPreferenceResponse.model_validate(pref)


@router.put(
    "/preferences",
    response_model=ReadingPreferenceResponse,
    summary="Update saved reading preferences",
    description="Validates and persists typography, spacing, color, ruler, focus mode, and highlighting preferences.",
)
def update_preferences(
    payload: ReadingPreferenceUpdateRequest,
    current_user: AuthenticatedUser = Depends(get_current_user),
    service: ReadingPreferenceService = Depends(get_preference_service),
) -> ReadingPreferenceResponse:
    pref = service.update_preferences(user_id=current_user.id, payload=payload)
    return ReadingPreferenceResponse.model_validate(pref)


@router.post(
    "/preferences/reset",
    response_model=ReadingPreferenceResponse,
    summary="Reset reading preferences to defaults",
    description="Restores the authenticated student's reading preferences to safe dyslexia-friendly defaults.",
)
def reset_preferences(
    current_user: AuthenticatedUser = Depends(get_current_user),
    service: ReadingPreferenceService = Depends(get_preference_service),
) -> ReadingPreferenceResponse:
    pref = service.reset_preferences(user_id=current_user.id)
    return ReadingPreferenceResponse.model_validate(pref)
