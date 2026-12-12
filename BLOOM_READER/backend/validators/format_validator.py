"""Magic-byte signature and format verification for uploaded documents."""

import io
import zipfile

from BLOOM_READER.backend.exceptions import (
    InvalidDocumentFile,
    UnsupportedDocumentFormat,
)
from BLOOM_READER.backend.utils.file_metadata import extract_extension
from BLOOM_READER.backend.utils.text_utils import looks_like_binary_bytes
from SHARED.constants import DocumentFormat, SUPPORTED_DOCUMENT_MIME_TYPES

_ALLOWED_EXTENSIONS = {fmt.value for fmt in DocumentFormat}

_BINARY_SIGNATURES = (
    b"%PDF-",
    b"PK\x03\x04",
    b"PK\x05\x06",
    b"\xff\xd8\xff",
    b"\x89PNG\r\n\x1a\n",
    b"\x7fELF",
    b"MZ",
    b"GIF87a",
    b"GIF89a",
)


def detect_and_validate_format(
    *,
    filename: str | None,
    declared_mime_type: str | None,
    data: bytes,
) -> DocumentFormat:
    """
    Verify extension, MIME compatibility, and magic bytes/internal structure.
    Rejects spoofed extensions and mismatched MIME types.
    """
    ext = extract_extension(filename)
    if ext not in _ALLOWED_EXTENSIONS:
        raise UnsupportedDocumentFormat(
            f"Unsupported document extension '.{ext or 'none'}'. Allowed: pdf, docx, txt, pptx, jpg, jpeg, png."
        )

    fmt = DocumentFormat(ext)

    if declared_mime_type:
        base_mime = declared_mime_type.split(";", 1)[0].strip().lower()
        allowed_mimes = SUPPORTED_DOCUMENT_MIME_TYPES[fmt]
        if base_mime and base_mime not in allowed_mimes:
            # Reject obvious MIME spoofing (e.g. PDF uploaded as PNG or vice versa)
            raise UnsupportedDocumentFormat(
                f"Declared MIME type '{base_mime}' does not match '.{fmt.value}'."
            )

    _verify_magic_bytes(fmt, data)
    return fmt


def _verify_magic_bytes(fmt: DocumentFormat, data: bytes) -> None:
    if fmt == DocumentFormat.PDF:
        header = data[:1024].lstrip()
        if not header.startswith(b"%PDF-"):
            raise InvalidDocumentFile("File signature does not match a valid PDF document.")
        return

    if fmt in {DocumentFormat.JPG, DocumentFormat.JPEG}:
        if not data.startswith(b"\xff\xd8\xff"):
            raise InvalidDocumentFile("File signature does not match a valid JPEG image.")
        return

    if fmt == DocumentFormat.PNG:
        if not data.startswith(b"\x89PNG\r\n\x1a\n"):
            raise InvalidDocumentFile("File signature does not match a valid PNG image.")
        return

    if fmt in {DocumentFormat.DOCX, DocumentFormat.PPTX}:
        if not data.startswith(b"PK\x03\x04"):
            raise InvalidDocumentFile(
                f"File signature does not match a valid {fmt.value.upper()} package."
            )
        required_entry = (
            "word/document.xml" if fmt == DocumentFormat.DOCX else "ppt/presentation.xml"
        )
        try:
            with zipfile.ZipFile(io.BytesIO(data), "r") as zf:
                if required_entry not in zf.namelist():
                    raise InvalidDocumentFile(
                        f"Archive does not contain required {fmt.value.upper()} structure."
                    )
        except (zipfile.BadZipFile, OSError) as exc:
            raise InvalidDocumentFile(
                f"Malformed {fmt.value.upper()} archive."
            ) from exc
        return

    if fmt == DocumentFormat.TXT:
        for sig in _BINARY_SIGNATURES:
            if data.startswith(sig):
                raise InvalidDocumentFile(
                    "Binary file content cannot be uploaded as a plain TXT document."
                )
        if looks_like_binary_bytes(data):
            raise InvalidDocumentFile(
                "File contains binary control bytes and is not a valid plain text file."
            )
        return


__all__ = ["detect_and_validate_format"]
