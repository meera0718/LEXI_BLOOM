"""FastAPI dependencies for BLOOM_SIMPLIFY."""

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
    rate_limit_by_ip,
)
from BLOOM_SIMPLIFY.backend.config import SimplifySettings, get_simplify_settings
from BLOOM_SIMPLIFY.backend.services import (
    SimplificationService,
    SimplifyHistoryService,
    SimplifyPreferenceService,
)


def get_ai_provider_dep(
    ai_settings: AISettings = Depends(get_ai_settings),
) -> BaseAIProvider:
    return create_ai_provider(ai_settings)


def get_simplify_db_session_factory() -> sessionmaker[Session]:
    return get_session_factory()


def get_simplification_service(
    db: Session = Depends(get_db),
    session_factory: sessionmaker[Session] = Depends(get_simplify_db_session_factory),
    settings: SimplifySettings = Depends(get_simplify_settings),
    ai_provider: BaseAIProvider = Depends(get_ai_provider_dep),
    ai_settings: AISettings = Depends(get_ai_settings),
) -> SimplificationService:
    return SimplificationService(
        db=db,
        session_factory=session_factory,
        settings=settings,
        ai_provider=ai_provider,
        ai_settings=ai_settings,
    )


def get_history_service(db: Session = Depends(get_db)) -> SimplifyHistoryService:
    return SimplifyHistoryService(db)


def get_simplify_preference_service(
    db: Session = Depends(get_db),
) -> SimplifyPreferenceService:
    return SimplifyPreferenceService(db)


__all__ = [
    "AuthenticatedUser",
    "get_ai_provider_dep",
    "get_current_user",
    "get_history_service",
    "get_simplification_service",
    "get_simplify_db_session_factory",
    "get_simplify_preference_service",
    "rate_limit_by_ip",
]
