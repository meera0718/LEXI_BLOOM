"""FastAPI dependencies for BLOOM_QUIZ."""

from fastapi import Depends
from sqlalchemy.orm import Session

from AI_ENGINE.adapters import create_ai_provider
from AI_ENGINE.configuration import AISettings, get_ai_settings
from AI_ENGINE.providers import BaseAIProvider
from BACKEND.app.dependencies import (
    AuthenticatedUser,
    get_current_user,
    get_db,
    rate_limit_by_ip,
)
from BLOOM_QUIZ.backend.config import QuizSettings, get_quiz_settings
from BLOOM_QUIZ.backend.services import (
    QuizAttemptService,
    QuizPreferenceService,
    QuizService,
)


def get_quiz_ai_provider(
    ai_settings: AISettings = Depends(get_ai_settings),
) -> BaseAIProvider:
    return create_ai_provider(ai_settings)


def get_quiz_service(
    db: Session = Depends(get_db),
    settings: QuizSettings = Depends(get_quiz_settings),
    ai_provider: BaseAIProvider = Depends(get_quiz_ai_provider),
    ai_settings: AISettings = Depends(get_ai_settings),
) -> QuizService:
    return QuizService(
        db=db,
        settings=settings,
        ai_provider=ai_provider,
        ai_settings=ai_settings,
    )


def get_quiz_attempt_service(
    db: Session = Depends(get_db),
    ai_provider: BaseAIProvider = Depends(get_quiz_ai_provider),
    ai_settings: AISettings = Depends(get_ai_settings),
) -> QuizAttemptService:
    return QuizAttemptService(
        db=db,
        ai_provider=ai_provider,
        ai_settings=ai_settings,
    )


def get_quiz_preference_service(
    db: Session = Depends(get_db),
) -> QuizPreferenceService:
    return QuizPreferenceService(db)


__all__ = [
    "AuthenticatedUser",
    "get_current_user",
    "get_quiz_ai_provider",
    "get_quiz_attempt_service",
    "get_quiz_preference_service",
    "get_quiz_service",
    "rate_limit_by_ip",
]
