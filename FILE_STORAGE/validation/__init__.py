"""Shared storage security helpers and malware scanner integration boundary."""

from abc import ABC, abstractmethod
from dataclasses import dataclass
from pathlib import Path
import re
import uuid


_UNSAFE_FILENAME_CHARS = re.compile(r"[^A-Za-z0-9._-]")


def sanitize_filename(raw_filename: str | None, fallback: str = "document") -> str:
    """Sanitize a user-supplied filename for metadata display only (never storage keys)."""
    if not raw_filename:
        return fallback
    base = Path(raw_filename.replace("\\", "/")).name
    cleaned = _UNSAFE_FILENAME_CHARS.sub("_", base).strip("._")
    if not cleaned:
        return fallback
    return cleaned[:180]


def generate_storage_uuid() -> uuid.UUID:
    return uuid.uuid4()


@dataclass(frozen=True)
class MalwareScanResult:
    scanner_configured: bool
    status: str  # "clean" | "infected" | "not_scanned"
    engine_name: str | None = None
    detail: str | None = None


class MalwareScanner(ABC):
    """Integration point for ClamAV / cloud AV scanning."""

    @abstractmethod
    def scan_bytes(self, data: bytes, *, filename: str | None = None) -> MalwareScanResult:
        """Scan uploaded bytes and explicitly report whether scanning occurred."""


class UnconfiguredMalwareScanner(MalwareScanner):
    """
    Honest fallback when no AV scanner is configured.
    Explicitly reports `scanner_configured=False` and `status="not_scanned"`.
    """

    def scan_bytes(self, data: bytes, *, filename: str | None = None) -> MalwareScanResult:
        return MalwareScanResult(
            scanner_configured=False,
            status="not_scanned",
            engine_name=None,
            detail="No malware scanner configured in this environment.",
        )


__all__ = [
    "MalwareScanResult",
    "MalwareScanner",
    "UnconfiguredMalwareScanner",
    "generate_storage_uuid",
    "sanitize_filename",
]
