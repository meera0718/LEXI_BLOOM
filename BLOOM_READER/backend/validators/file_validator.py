"""Comprehensive upload validation pipeline for BLOOM_READER."""

from dataclasses import dataclass
import io

import pymupdf as fitz
from PIL import Image, UnidentifiedImageError

from BLOOM_READER.backend.config import ReaderSettings, get_reader_settings
from BLOOM_READER.backend.exceptions import (
    DocumentTooLarge,
    EncryptedDocumentUnsupported,
    InvalidDocumentFile,
)
from BLOOM_READER.backend.utils.file_metadata import compute_sha256
from BLOOM_READER.backend.utils.processing_utils import inspect_zip_archive_limits
from BLOOM_READER.backend.validators.format_validator import detect_and_validate_format
from FILE_STORAGE.validation import (
    MalwareScanResult,
    MalwareScanner,
    UnconfiguredMalwareScanner,
    sanitize_filename,
)
from SHARED.constants import DocumentFormat


@dataclass(frozen=True)
class ValidatedUpload:
    sanitized_filename: str
    document_format: DocumentFormat
    mime_type: str
    file_size: int
    checksum_sha256: str
    malware_scan: MalwareScanResult


_CANONICAL_MIME_BY_FORMAT: dict[DocumentFormat, str] = {
    DocumentFormat.PDF: "application/pdf",
    DocumentFormat.DOCX: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    DocumentFormat.TXT: "text/plain",
    DocumentFormat.PPTX: "application/vnd.openxmlformats-officedocument.presentationml.presentation",
    DocumentFormat.JPG: "image/jpeg",
    DocumentFormat.JPEG: "image/jpeg",
    DocumentFormat.PNG: "image/png",
}


def validate_uploaded_document(
    *,
    filename: str | None,
    declared_mime_type: str | None,
    data: bytes,
    settings: ReaderSettings | None = None,
    malware_scanner: MalwareScanner | None = None,
) -> ValidatedUpload:
    cfg = settings or get_reader_settings()

    if data is None or len(data) == 0:
        raise InvalidDocumentFile("Uploaded file is empty.")

    if len(data) > cfg.max_upload_size_bytes:
        raise DocumentTooLarge(
            f"Uploaded file size ({len(data)} bytes) exceeds limit of {cfg.max_upload_size_bytes} bytes."
        )

    fmt = detect_and_validate_format(
        filename=filename,
        declared_mime_type=declared_mime_type,
        data=data,
    )

    _validate_format_specific_safety(fmt, data, cfg)

    scanner = malware_scanner or UnconfiguredMalwareScanner()
    scan_result = scanner.scan_bytes(data, filename=filename)
    if scan_result.status == "infected":
        raise InvalidDocumentFile("Uploaded file failed security scanning.")

    safe_name = sanitize_filename(filename, fallback=f"document.{fmt.value}")
    canonical_mime = _CANONICAL_MIME_BY_FORMAT[fmt]

    return ValidatedUpload(
        sanitized_filename=safe_name,
        document_format=fmt,
        mime_type=canonical_mime,
        file_size=len(data),
        checksum_sha256=compute_sha256(data),
        malware_scan=scan_result,
    )


def _validate_format_specific_safety(
    fmt: DocumentFormat, data: bytes, cfg: ReaderSettings
) -> None:
    if fmt == DocumentFormat.PDF:
        try:
            with fitz.open(stream=data, filetype="pdf") as doc:
                if doc.needs_pass:
                    raise EncryptedDocumentUnsupported()
                if doc.page_count > cfg.max_pdf_pages:
                    raise DocumentTooLarge(
                        f"PDF page count ({doc.page_count}) exceeds limit of {cfg.max_pdf_pages}."
                    )
        except EncryptedDocumentUnsupported:
            raise
        except DocumentTooLarge:
            raise
        except Exception as exc:
            raise InvalidDocumentFile("Uploaded PDF could not be opened or is corrupted.") from exc
        return

    if fmt == DocumentFormat.DOCX:
        inspect_zip_archive_limits(
            data,
            required_entry="word/document.xml",
            max_uncompressed_bytes=cfg.max_archive_uncompressed_bytes,
            max_entries=cfg.max_archive_entries,
        )
        return

    if fmt == DocumentFormat.PPTX:
        inspect_zip_archive_limits(
            data,
            required_entry="ppt/presentation.xml",
            max_uncompressed_bytes=cfg.max_archive_uncompressed_bytes,
            max_entries=cfg.max_archive_entries,
        )
        return

    if fmt in {DocumentFormat.JPG, DocumentFormat.JPEG, DocumentFormat.PNG}:
        prev_max_pixels = Image.MAX_IMAGE_PIXELS
        Image.MAX_IMAGE_PIXELS = cfg.max_image_pixels
        try:
            with Image.open(io.BytesIO(data)) as img:
                width, height = img.size
                if width <= 0 or height <= 0:
                    raise InvalidDocumentFile("Image dimensions are invalid.")
                if width > cfg.max_image_dimension or height > cfg.max_image_dimension:
                    raise DocumentTooLarge(
                        f"Image dimensions ({width}x{height}) exceed limit of {cfg.max_image_dimension}px."
                    )
                if width * height > cfg.max_image_pixels:
                    raise DocumentTooLarge(
                        "Image pixel count exceeds configured safety limit."
                    )
                img.verify()
        except (DocumentTooLarge, InvalidDocumentFile):
            raise
        except (Image.DecompressionBombError, UnidentifiedImageError, OSError, ValueError) as exc:
            raise InvalidDocumentFile("Uploaded image is corrupted, oversized, or unreadable.") from exc
        finally:
            Image.MAX_IMAGE_PIXELS = prev_max_pixels
        return


__all__ = ["ValidatedUpload", "validate_uploaded_document"]
