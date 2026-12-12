"""Canonical constants shared across LEXI BLOOM subsystems."""

from enum import StrEnum


class DocumentFormat(StrEnum):
    PDF = "pdf"
    DOCX = "docx"
    TXT = "txt"
    PPTX = "pptx"
    JPG = "jpg"
    JPEG = "jpeg"
    PNG = "png"


class ProcessingStatus(StrEnum):
    QUEUED = "queued"
    PROCESSING = "processing"
    COMPLETED = "completed"
    FAILED = "failed"


class ExtractionStatus(StrEnum):
    PENDING = "pending"
    IN_PROGRESS = "in_progress"
    COMPLETED = "completed"
    COMPLETED_WITH_WARNINGS = "completed_with_warnings"
    NO_TEXT_FOUND = "no_text_found"
    FAILED = "failed"


class ExtractionMethod(StrEnum):
    NATIVE_TEXT = "native_text"
    OCR = "ocr"
    MIXED = "mixed"
    NONE = "none"


class ProcessingStage(StrEnum):
    UPLOADED = "uploaded"
    VALIDATING = "validating"
    EXTRACTING = "extracting"
    OCR_PROCESSING = "ocr_processing"
    NORMALIZING = "normalizing"
    PERSISTING = "persisting"
    COMPLETED = "completed"
    FAILED = "failed"


SUPPORTED_DOCUMENT_MIME_TYPES: dict[str, set[str]] = {
    DocumentFormat.PDF: {"application/pdf"},
    DocumentFormat.DOCX: {
        "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
        "application/zip",
    },
    DocumentFormat.TXT: {"text/plain", "application/octet-stream"},
    DocumentFormat.PPTX: {
        "application/vnd.openxmlformats-officedocument.presentationml.presentation",
        "application/zip",
    },
    DocumentFormat.JPG: {"image/jpeg"},
    DocumentFormat.JPEG: {"image/jpeg"},
    DocumentFormat.PNG: {"image/png"},
}

__all__ = [
    "DocumentFormat",
    "ExtractionMethod",
    "ExtractionStatus",
    "ProcessingStage",
    "ProcessingStatus",
    "SUPPORTED_DOCUMENT_MIME_TYPES",
]
