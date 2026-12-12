"""Simplification preference management endpoints."""

from fastapi import APIRouter, Depends

from BLOOM_SIMPLIFY.backend.dependencies import (
    AuthenticatedUser,
    get_current_user,
    get_simplify_preference_service,
)
from BLOOM_SIMPLIFY.backend.schemas import (
    SimplificationPreferenceResponse,
    SimplificationPreferenceUpdateRequest,
)
from BLOOM_SIMPLIFY.backend.services import SimplifyPreferenceService

router = APIRouter()


@router.get(
    "/preferences",
    response_model=SimplificationPreferenceResponse,
    summary="Get saved simplification preferences",
)
def get_simplification_preferences(
    current_user: AuthenticatedUser = Depends(get_current_user),
    service: SimplifyPreferenceService = Depends(get_simplify_preference_service),
) -> SimplificationPreferenceResponse:
    pref = service.get_preferences(user_id=current_user.id)
    return SimplificationPreferenceResponse.model_validate(pref)


@router.put(
    "/preferences",
    response_model=SimplificationPreferenceResponse,
    summary="Update saved simplification preferences",
)
def update_simplification_preferences(
    payload: SimplificationPreferenceUpdateRequest,
    current_user: AuthenticatedUser = Depends(get_current_user),
    service: SimplifyPreferenceService = Depends(get_simplify_preference_service),
) -> SimplificationPreferenceResponse:
    pref = service.update_preferences(user_id=current_user.id, payload=payload)
    return SimplificationPreferenceResponse.model_validate(pref)
