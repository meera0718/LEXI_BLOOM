"""Central appearance & dyslexia reading comfort preference routes (/api/v1/preferences/appearance)."""

from datetime import datetime, timezone

from fastapi import APIRouter, Depends
from sqlalchemy import select
from sqlalchemy.orm import Session

from BACKEND.app.authentication.dependencies import AuthenticatedUser, get_current_user
from BACKEND.app.core.database import get_db
from BACKEND.app.models.appearance import (
    UserAppearancePreference,
    default_global_colors,
    default_typography_settings,
)
from BACKEND.app.schemas.appearance import (
    AppearancePreferenceResponse,
    AppearancePreferenceUpdateRequest,
    DashboardLayoutConfigSchema,
    DashboardLayoutsUpdateRequest,
)

router = APIRouter(prefix="/preferences", tags=["Appearance Preferences"])


def _get_or_create(db: Session, user_id) -> UserAppearancePreference:
    pref = db.scalar(
        select(UserAppearancePreference).where(
            UserAppearancePreference.user_id == user_id
        )
    )
    if pref is None:
        pref = UserAppearancePreference(
            user_id=user_id,
            active_preset="pastel_bloom",
            global_colors=default_global_colors(),
            feature_overrides={},
            custom_themes=[],
            typography=default_typography_settings(),
            dashboard_layouts={},
        )
        db.add(pref)
        db.commit()
        db.refresh(pref)
    return pref


@router.get(
    "/appearance",
    response_model=AppearancePreferenceResponse,
    summary="Get saved user appearance, palette, feature overrides, and typography preferences",
)
def get_appearance_preferences(
    current_user: AuthenticatedUser = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> AppearancePreferenceResponse:
    pref = _get_or_create(db, current_user.id)
    return AppearancePreferenceResponse.model_validate(pref)


@router.put(
    "/appearance",
    response_model=AppearancePreferenceResponse,
    summary="Update saved appearance preferences (global theme, per-feature overrides, custom themes, typography)",
)
def update_appearance_preferences(
    payload: AppearancePreferenceUpdateRequest,
    current_user: AuthenticatedUser = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> AppearancePreferenceResponse:
    pref = _get_or_create(db, current_user.id)
    if payload.active_preset is not None:
        pref.active_preset = payload.active_preset
    if payload.global_colors is not None:
        pref.global_colors = payload.global_colors.model_dump()
    if payload.feature_overrides is not None:
        pref.feature_overrides = {
            k: v.model_dump() for k, v in payload.feature_overrides.items()
        }
    if payload.custom_themes is not None:
        pref.custom_themes = [t.model_dump() for t in payload.custom_themes]
    if payload.typography is not None:
        pref.typography = payload.typography.model_dump()
    pref.updated_at = datetime.now(timezone.utc)
    db.commit()
    db.refresh(pref)
    return AppearancePreferenceResponse.model_validate(pref)


@router.post(
    "/appearance/reset",
    response_model=AppearancePreferenceResponse,
    summary="Reset all user appearance and typography settings to defaults",
)
def reset_appearance_preferences(
    current_user: AuthenticatedUser = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> AppearancePreferenceResponse:
    pref = _get_or_create(db, current_user.id)
    pref.active_preset = "pastel_bloom"
    pref.global_colors = default_global_colors()
    pref.feature_overrides = {}
    pref.typography = default_typography_settings()
    pref.updated_at = datetime.now(timezone.utc)
    db.commit()
    db.refresh(pref)
    return AppearancePreferenceResponse.model_validate(pref)


@router.get(
    "/dashboards",
    response_model=dict[str, DashboardLayoutConfigSchema],
    summary="Get saved per-dashboard layout and section customisations",
)
def get_dashboard_layouts(
    current_user: AuthenticatedUser = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> dict[str, DashboardLayoutConfigSchema]:
    pref = _get_or_create(db, current_user.id)
    raw = pref.dashboard_layouts or {}
    return {k: DashboardLayoutConfigSchema.model_validate(v) for k, v in raw.items()}


@router.put(
    "/dashboards",
    response_model=dict[str, DashboardLayoutConfigSchema],
    summary="Update saved per-dashboard layout and section customisations",
)
def update_dashboard_layouts(
    payload: DashboardLayoutsUpdateRequest,
    current_user: AuthenticatedUser = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> dict[str, DashboardLayoutConfigSchema]:
    pref = _get_or_create(db, current_user.id)
    pref.dashboard_layouts = {
        k: v.model_dump() for k, v in payload.dashboard_layouts.items()
    }
    pref.updated_at = datetime.now(timezone.utc)
    db.commit()
    db.refresh(pref)
    return {
        k: DashboardLayoutConfigSchema.model_validate(v)
        for k, v in (pref.dashboard_layouts or {}).items()
    }


@router.post(
    "/dashboards/reset",
    response_model=dict[str, DashboardLayoutConfigSchema],
    summary="Restore default layouts for all dashboards or one specified dashboard",
)
def reset_dashboard_layouts(
    dashboard_id: str | None = None,
    current_user: AuthenticatedUser = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> dict[str, DashboardLayoutConfigSchema]:
    pref = _get_or_create(db, current_user.id)
    current = dict(pref.dashboard_layouts or {})
    if dashboard_id:
        current.pop(dashboard_id, None)
        pref.dashboard_layouts = current
    else:
        pref.dashboard_layouts = {}
    pref.updated_at = datetime.now(timezone.utc)
    db.commit()
    db.refresh(pref)
    return {
        k: DashboardLayoutConfigSchema.model_validate(v)
        for k, v in (pref.dashboard_layouts or {}).items()
    }


__all__ = ["router"]
