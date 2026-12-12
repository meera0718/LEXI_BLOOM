"""FastAPI dependencies for BLOOM_VISUAL."""

from fastapi import Depends
from sqlalchemy.orm import Session

from AI_ENGINE.adapters import create_ai_provider
from AI_ENGINE.configuration import AISettings, get_ai_settings
from AI_ENGINE.providers import BaseAIProvider
from BACKEND.app.dependencies import (
    AuthenticatedUser,
    get_current_user,
    get_db,
    get_storage_adapter,
    rate_limit_by_ip,
)
from BLOOM_VISUAL.backend.config import VisualSettings, get_visual_settings
from BLOOM_VISUAL.backend.services import (
    VisualizationPreferenceService,
    VisualizationService,
)
from FILE_STORAGE.storage_adapters import StorageAdapter


def get_visual_ai_provider(
    ai_settings: AISettings = Depends(get_ai_settings),
) -> BaseAIProvider:
    return create_ai_provider(ai_settings)


def get_visualization_service(
    db: Session = Depends(get_db),
    storage: StorageAdapter = Depends(get_storage_adapter),
    settings: VisualSettings = Depends(get_visual_settings),
    ai_provider: BaseAIProvider = Depends(get_visual_ai_provider),
    ai_settings: AISettings = Depends(get_ai_settings),
) -> VisualizationService:
    return VisualizationService(
        db=db,
        storage=storage,
        settings=settings,
        ai_provider=ai_provider,
        ai_settings=ai_settings,
    )


def get_visual_preference_service(
    db: Session = Depends(get_db),
) -> VisualizationPreferenceService:
    return VisualizationPreferenceService(db)


__all__ = [
    "AuthenticatedUser",
    "get_current_user",
    "get_visual_ai_provider",
    "get_visual_preference_service",
    "get_visualization_service",
    "rate_limit_by_ip",
]
