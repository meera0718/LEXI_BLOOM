"""Domain-specific exceptions for BLOOM_WORDS."""

from SHARED.errors import AppBaseError, AuthorizationError, ResourceNotFoundError


class WordEntryNotFound(ResourceNotFoundError):
    error_code = "WORD_ENTRY_NOT_FOUND"
    default_message = "The requested vocabulary entry was not found."


class VocabularyCollectionNotFound(ResourceNotFoundError):
    error_code = "VOCABULARY_COLLECTION_NOT_FOUND"
    default_message = "The requested vocabulary collection was not found."


class FlashcardSessionNotFound(ResourceNotFoundError):
    error_code = "FLASHCARD_SESSION_NOT_FOUND"
    default_message = "The requested flashcard session was not found."


class WordsAccessDenied(AuthorizationError):
    error_code = "WORDS_ACCESS_DENIED"
    default_message = "You do not have permission to access this vocabulary resource."


class InvalidWordInput(AppBaseError):
    status_code = 422
    error_code = "INVALID_WORD_INPUT"
    default_message = "Word, phrase, or vocabulary request parameters are invalid."


class WordStructureError(AppBaseError):
    status_code = 502
    error_code = "INVALID_WORD_EXPLANATION"
    default_message = "Generated word explanation failed structural validation."


class FlashcardSessionConflict(AppBaseError):
    status_code = 409
    error_code = "FLASHCARD_SESSION_CONFLICT"
    default_message = "The flashcard session cannot accept this action in its current state."


class VocabularyCollectionConflict(AppBaseError):
    status_code = 409
    error_code = "VOCABULARY_COLLECTION_CONFLICT"
    default_message = "A vocabulary collection with this name already exists."


__all__ = [
    "FlashcardSessionConflict",
    "FlashcardSessionNotFound",
    "InvalidWordInput",
    "VocabularyCollectionConflict",
    "VocabularyCollectionNotFound",
    "WordEntryNotFound",
    "WordStructureError",
    "WordsAccessDenied",
]
