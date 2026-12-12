"""Safe archive inspection helpers for OOXML formats (DOCX and PPTX)."""

import io
import zipfile

from BLOOM_READER.backend.exceptions import DocumentTooLarge, InvalidDocumentFile


def inspect_zip_archive_limits(
    data: bytes,
    *,
    required_entry: str,
    max_uncompressed_bytes: int,
    max_entries: int,
) -> None:
    """Validate ZIP structure, entry count, uncompressed size (zip bomb protection), and required OOXML entry."""
    try:
        with zipfile.ZipFile(io.BytesIO(data), "r") as zf:
            infos = zf.infolist()
            if len(infos) > max_entries:
                raise DocumentTooLarge(
                    f"Archive contains too many entries ({len(infos)} > {max_entries})."
                )
            total_uncompressed = sum(max(info.file_size, 0) for info in infos)
            if total_uncompressed > max_uncompressed_bytes:
                raise DocumentTooLarge(
                    "Archive uncompressed size exceeds configured safety limit."
                )
            names = {info.filename for info in infos}
            if required_entry not in names:
                raise InvalidDocumentFile(
                    "File archive structure does not match the declared document format."
                )
    except (zipfile.BadZipFile, OSError) as exc:
        raise InvalidDocumentFile("Uploaded document archive is corrupted or invalid.") from exc


__all__ = ["inspect_zip_archive_limits"]
