"""FastAPI dependency providers for BLOOM_LENS."""

from fastapi import Depends
from sqlalchemy.orm import Session, sessionmaker

from AI_ENGINE.adapters import create_ai_provider
from AI_ENGINE.configuration import AISettings, get_ai_settings
from AI_ENGINE.providers import BaseAIProvider
from BACKEND.app.core.database import get_session_factory
from BACKEND.app.dependencies import (
    AuthenticatedUser,
    get_current_user,
    get_db,
    get_storage_adapter,
    rate_limit_by_ip,
)
from BLOOM_LENS.backend.config import LensSettings, get_lens_settings
from BLOOM_LENS.backend.services import LensOrchestrationService, LensPreferenceService
from BLOOM_NOTES.backend.dependencies import get_notes_ai_provider
from BLOOM_QUIZ.backend.dependencies import get_quiz_ai_provider
from BLOOM_SIMPLIFY.backend.dependencies import get_ai_provider_dep
from BLOOM_VISUAL.backend.dependencies import get_visual_ai_provider
from BLOOM_WORDS.backend.dependencies import get_words_ai_provider
from FILE_STORAGE.storage_adapters import StorageAdapter


def get_lens_ai_provider(
    ai_settings: AISettings = Depends(get_ai_settings),
) -> BaseAIProvider:
    return create_ai_provider(ai_settings)


def get_lens_db_session_factory() -> sessionmaker[Session]:
    return get_session_factory()


def get_lens_orchestration_service(
    db: Session = Depends(get_db),
    session_factory: sessionmaker[Session] = Depends(get_lens_db_session_factory),
    settings: LensSettings = Depends(get_lens_settings),
    storage: StorageAdapter = Depends(get_storage_adapter),
    ai_settings: AISettings = Depends(get_ai_settings),
    simplify_ai: BaseAIProvider = Depends(get_ai_provider_dep),
    visual_ai: BaseAIProvider = Depends(get_visual_ai_provider),
    quiz_ai: BaseAIProvider = Depends(get_quiz_ai_provider),
    words_ai: BaseAIProvider = Depends(get_words_ai_provider),
    notes_ai: BaseAIProvider = Depends(get_notes_ai_provider),
    lens_ai: BaseAIProvider = Depends(get_lens_ai_provider),
) -> LensOrchestrationService:
    return LensOrchestrationService(
        db=db,
        session_factory=session_factory,
        settings=settings,
        storage=storage,
        ai_settings=ai_settings,
        simplify_ai_provider=simplify_ai,
        visual_ai_provider=visual_ai,
        quiz_ai_provider=quiz_ai,
        words_ai_provider=words_ai,
        notes_ai_provider=notes_ai,
        lens_ai_provider=lens_ai,
    )


def get_lens_preference_service(
    db: Session = Depends(get_db),
) -> LensPreferenceService:
    return LensPreferenceService(db)


__all__ = [
    "AuthenticatedUser",
    "get_current_user",
    "get_lens_ai_provider",
    "get_lens_db_session_factory",
    "get_lens_orchestration_service",
    "get_lens_preference_service",
    "rate_limit_by_ip",
]
