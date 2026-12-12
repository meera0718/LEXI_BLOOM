"""Domain-specific exceptions for BLOOM_NOTES."""

from SHARED.errors import AppBaseError, AuthorizationError, ResourceNotFoundError


class NoteNotFound(ResourceNotFoundError):
    error_code = "NOTE_NOT_FOUND"
    default_message = "The requested note was not found."


class FolderNotFound(ResourceNotFoundError):
    error_code = "NOTE_FOLDER_NOT_FOUND"
    default_message = "The requested note folder was not found."


class TagNotFound(ResourceNotFoundError):
    error_code = "NOTE_TAG_NOT_FOUND"
    default_message = "The requested note tag was not found."


class AnnotationNotFound(ResourceNotFoundError):
    error_code = "NOTE_ANNOTATION_NOT_FOUND"
    default_message = "The requested annotation was not found."


class NoteGenerationJobNotFound(ResourceNotFoundError):
    error_code = "NOTE_GENERATION_JOB_NOT_FOUND"
    default_message = "The requested note generation job was not found."


class NotesAccessDenied(AuthorizationError):
    error_code = "NOTES_ACCESS_DENIED"
    default_message = "You do not have permission to access this notes resource."


class NoteVersionConflict(AppBaseError):
    status_code = 409
    error_code = "NOTE_VERSION_CONFLICT"
    default_message = (
        "This note was modified elsewhere. Refresh before saving to avoid overwriting newer changes."
    )


class InvalidNotesInput(AppBaseError):
    status_code = 422
    error_code = "INVALID_NOTES_INPUT"
    default_message = "Note parameters or content are invalid."


class NotesStructureError(AppBaseError):
    status_code = 502
    error_code = "INVALID_GENERATED_NOTE"
    default_message = "Generated study notes failed structural validation."


class NotesExportError(AppBaseError):
    status_code = 500
    error_code = "NOTES_EXPORT_FAILED"
    default_message = "Failed to generate exported note file."


class NoteConflictError(AppBaseError):
    status_code = 409
    error_code = "NOTE_RESOURCE_CONFLICT"
    default_message = "This note resource already exists or cannot transition state."


__all__ = [
    "AnnotationNotFound",
    "FolderNotFound",
    "InvalidNotesInput",
    "NoteConflictError",
    "NoteGenerationJobNotFound",
    "NoteNotFound",
    "NoteVersionConflict",
    "NotesAccessDenied",
    "NotesExportError",
    "NotesStructureError",
    "TagNotFound",
]
