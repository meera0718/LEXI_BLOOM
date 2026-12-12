"""FastAPI dependencies for BLOOM_VOICE."""

from fastapi import Depends
from sqlalchemy.orm import Session

from BACKEND.app.dependencies import AuthenticatedUser, get_current_user, get_db
from BLOOM_VOICE.backend.services import VoicePreferenceService, VoiceSessionService


def get_voice_preference_service(
    db: Session = Depends(get_db),
) -> VoicePreferenceService:
    return VoicePreferenceService(db)


def get_voice_session_service(
    db: Session = Depends(get_db),
) -> VoiceSessionService:
    return VoiceSessionService(db)


__all__ = [
    "AuthenticatedUser",
    "get_current_user",
    "get_voice_preference_service",
    "get_voice_session_service",
]
