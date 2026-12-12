"""File metadata and hashing helpers for BLOOM_READER."""

import hashlib
from pathlib import Path


def compute_sha256(data: bytes) -> str:
    return hashlib.sha256(data).hexdigest()


def extract_extension(filename: str | None) -> str:
    if not filename:
        return ""
    return Path(filename).suffix.lstrip(".").lower()


__all__ = ["compute_sha256", "extract_extension"]
