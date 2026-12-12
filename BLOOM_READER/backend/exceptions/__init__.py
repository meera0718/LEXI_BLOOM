"""BLOOM_READER exception exports."""

from BLOOM_READER.backend.exceptions.reader_exceptions import (
    DocumentAccessDenied,
    DocumentNotFound,
    DocumentTooLarge,
    EncryptedDocumentUnsupported,
    ExtractionConflict,
    ExtractionFailed,
    ExtractionJobNotFound,
    InvalidDocumentFile,
    InvalidReadingPreference,
    OCRProcessingFailed,
    OCRUnavailable,
    PageNotFound,
    StorageOperationFailed,
    UnsupportedDocumentFormat,
)

__all__ = [
    "DocumentAccessDenied",
    "DocumentNotFound",
    "DocumentTooLarge",
    "EncryptedDocumentUnsupported",
    "ExtractionConflict",
    "ExtractionFailed",
    "ExtractionJobNotFound",
    "InvalidDocumentFile",
    "InvalidReadingPreference",
    "OCRProcessingFailed",
    "OCRUnavailable",
    "PageNotFound",
    "StorageOperationFailed",
    "UnsupportedDocumentFormat",
]
