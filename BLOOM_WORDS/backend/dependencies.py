"""FastAPI dependencies for BLOOM_WORDS."""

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
from BLOOM_WORDS.backend.config import WordsSettings, get_words_settings
from BLOOM_WORDS.backend.services import (
    CollectionService,
    FlashcardAndReviewService,
    VocabularyPreferenceService,
    VocabularyService,
)


def get_words_ai_provider(
    ai_settings: AISettings = Depends(get_ai_settings),
) -> BaseAIProvider:
    return create_ai_provider(ai_settings)


def get_vocabulary_service(
    db: Session = Depends(get_db),
    settings: WordsSettings = Depends(get_words_settings),
    ai_provider: BaseAIProvider = Depends(get_words_ai_provider),
    ai_settings: AISettings = Depends(get_ai_settings),
) -> VocabularyService:
    return VocabularyService(
        db=db,
        settings=settings,
        ai_provider=ai_provider,
        ai_settings=ai_settings,
    )


def get_collection_service(
    db: Session = Depends(get_db),
) -> CollectionService:
    return CollectionService(db)


def get_flashcard_review_service(
    db: Session = Depends(get_db),
    settings: WordsSettings = Depends(get_words_settings),
) -> FlashcardAndReviewService:
    return FlashcardAndReviewService(db=db, settings=settings)


def get_vocabulary_preference_service(
    db: Session = Depends(get_db),
) -> VocabularyPreferenceService:
    return VocabularyPreferenceService(db)


__all__ = [
    "AuthenticatedUser",
    "get_collection_service",
    "get_current_user",
    "get_flashcard_review_service",
    "get_vocabulary_preference_service",
    "get_vocabulary_service",
    "get_words_ai_provider",
    "rate_limit_by_ip",
]
