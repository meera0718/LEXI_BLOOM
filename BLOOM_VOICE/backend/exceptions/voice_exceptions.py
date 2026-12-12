"""Domain-specific exceptions for BLOOM_VOICE."""

from SHARED.errors import AppBaseError, AuthorizationError, ResourceNotFoundError


class VoiceSessionNotFound(ResourceNotFoundError):
    error_code = "VOICE_SESSION_NOT_FOUND"
    default_message = "The requested voice listening session was not found."


class VoiceAccessDenied(AuthorizationError):
    error_code = "VOICE_ACCESS_DENIED"
    default_message = "You do not have permission to access this voice resource."


class InvalidVoicePreference(AppBaseError):
    status_code = 422
    error_code = "INVALID_VOICE_PREFERENCE"
    default_message = "One or more voice preference values are invalid."


class InvalidVoiceSession(AppBaseError):
    status_code = 422
    error_code = "INVALID_VOICE_SESSION"
    default_message = "Voice session parameters or progress values are invalid."


__all__ = [
    "InvalidVoicePreference",
    "InvalidVoiceSession",
    "VoiceAccessDenied",
    "VoiceSessionNotFound",
]
