"""FastAPI dependency providers for BLOOM_NOTES."""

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
from BLOOM_NOTES.backend.config import NotesSettings, get_notes_settings
from BLOOM_NOTES.backend.services import (
    NoteAnnotationService,
    NoteFolderService,
    NoteGenerationService,
    NotePreferenceService,
    NoteService,
    NoteTagService,
)


def get_notes_ai_provider(
    ai_settings: AISettings = Depends(get_ai_settings),
) -> BaseAIProvider:
    return create_ai_provider(ai_settings)


def get_note_service(
    db: Session = Depends(get_db),
    settings: NotesSettings = Depends(get_notes_settings),
) -> NoteService:
    return NoteService(db=db, settings=settings)


def get_note_folder_service(
    db: Session = Depends(get_db),
) -> NoteFolderService:
    return NoteFolderService(db)


def get_note_tag_service(
    db: Session = Depends(get_db),
) -> NoteTagService:
    return NoteTagService(db)


def get_note_annotation_service(
    db: Session = Depends(get_db),
) -> NoteAnnotationService:
    return NoteAnnotationService(db)


def get_note_generation_service(
    db: Session = Depends(get_db),
    settings: NotesSettings = Depends(get_notes_settings),
    ai_provider: BaseAIProvider = Depends(get_notes_ai_provider),
    ai_settings: AISettings = Depends(get_ai_settings),
) -> NoteGenerationService:
    return NoteGenerationService(
        db=db,
        settings=settings,
        ai_provider=ai_provider,
        ai_settings=ai_settings,
    )


def get_note_preference_service(
    db: Session = Depends(get_db),
) -> NotePreferenceService:
    return NotePreferenceService(db)


__all__ = [
    "AuthenticatedUser",
    "get_current_user",
    "get_note_annotation_service",
    "get_note_folder_service",
    "get_note_generation_service",
    "get_note_preference_service",
    "get_note_service",
    "get_note_tag_service",
    "get_notes_ai_provider",
    "rate_limit_by_ip",
]
