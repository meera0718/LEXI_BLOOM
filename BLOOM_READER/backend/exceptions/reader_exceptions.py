"""Domain-specific exceptions for BLOOM_READER."""

from SHARED.errors import AppBaseError, AuthorizationError, ResourceNotFoundError


class UnsupportedDocumentFormat(AppBaseError):
    status_code = 415
    error_code = "UNSUPPORTED_DOCUMENT_FORMAT"
    default_message = "The uploaded document format is not supported."


class InvalidDocumentFile(AppBaseError):
    status_code = 400
    error_code = "INVALID_DOCUMENT_FILE"
    default_message = "The uploaded file is malformed, empty, or failed integrity validation."


class DocumentTooLarge(AppBaseError):
    status_code = 413
    error_code = "DOCUMENT_TOO_LARGE"
    default_message = "The uploaded document exceeds the maximum permitted size or limits."


class EncryptedDocumentUnsupported(AppBaseError):
    status_code = 422
    error_code = "ENCRYPTED_DOCUMENT_UNSUPPORTED"
    default_message = "Password-protected or encrypted documents cannot be processed."


class DocumentNotFound(ResourceNotFoundError):
    error_code = "DOCUMENT_NOT_FOUND"
    default_message = "The requested document was not found."


class PageNotFound(ResourceNotFoundError):
    error_code = "DOCUMENT_PAGE_NOT_FOUND"
    default_message = "The requested document page or slide was not found."


class ExtractionJobNotFound(ResourceNotFoundError):
    error_code = "EXTRACTION_JOB_NOT_FOUND"
    default_message = "The requested extraction job was not found."


class DocumentAccessDenied(AuthorizationError):
    error_code = "DOCUMENT_ACCESS_DENIED"
    default_message = "You do not have permission to access this document."


class ExtractionFailed(AppBaseError):
    status_code = 422
    error_code = "EXTRACTION_FAILED"
    default_message = "Document text extraction failed."


class ExtractionConflict(AppBaseError):
    status_code = 409
    error_code = "EXTRACTION_ALREADY_IN_PROGRESS"
    default_message = "An extraction job is already queued or running for this document."


class OCRUnavailable(AppBaseError):
    status_code = 503
    error_code = "OCR_UNAVAILABLE"
    default_message = "OCR engine or required language data is unavailable."


class OCRProcessingFailed(AppBaseError):
    status_code = 422
    error_code = "OCR_PROCESSING_FAILED"
    default_message = "OCR processing failed for the document."


class StorageOperationFailed(AppBaseError):
    status_code = 500
    error_code = "STORAGE_OPERATION_FAILED"
    default_message = "Document storage operation failed."


class InvalidReadingPreference(AppBaseError):
    status_code = 422
    error_code = "INVALID_READING_PREFERENCE"
    default_message = "One or more reading preference values are invalid."
