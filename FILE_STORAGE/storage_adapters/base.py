"""Abstract storage adapter contracts and metadata types."""

from abc import ABC, abstractmethod
from contextlib import contextmanager
from dataclasses import dataclass
from datetime import datetime
from pathlib import Path
from typing import Iterator

from SHARED.errors import AppBaseError


class StorageOperationError(AppBaseError):
    status_code = 500
    error_code = "STORAGE_OPERATION_FAILED"
    default_message = "A file storage operation failed."


class StorageObjectNotFoundError(AppBaseError):
    status_code = 404
    error_code = "STORAGE_OBJECT_NOT_FOUND"
    default_message = "Stored file could not be located."


@dataclass(frozen=True)
class StoredObjectMetadata:
    storage_key: str
    size_bytes: int
    content_type: str | None
    checksum_sha256: str
    storage_provider: str
    created_at: datetime | None = None


class StorageAdapter(ABC):
    """Provider-independent interface for private document storage."""

    provider_name: str

    @abstractmethod
    def save_bytes(
        self,
        storage_key: str,
        data: bytes,
        *,
        content_type: str | None = None,
    ) -> StoredObjectMetadata:
        """Persist raw bytes under a validated internal storage key."""

    @abstractmethod
    def read_bytes(self, storage_key: str) -> bytes:
        """Read full bytes of a stored object."""

    @abstractmethod
    def delete(self, storage_key: str) -> bool:
        """Delete a stored object. Returns True if deleted, False if absent."""

    @abstractmethod
    def exists(self, storage_key: str) -> bool:
        """Return True if the storage key exists."""

    @abstractmethod
    def get_metadata(self, storage_key: str) -> StoredObjectMetadata:
        """Retrieve metadata for a stored object."""

    @abstractmethod
    @contextmanager
    def open_temp_copy(
        self, storage_key: str, *, suffix: str = ""
    ) -> Iterator[Path]:
        """Provide a temporary local file copy for processors and clean it up afterward."""

    @abstractmethod
    def generate_signed_url(
        self, storage_key: str, *, expires_in_seconds: int = 300
    ) -> str | None:
        """Return a short-lived signed URL if supported, or None for local storage."""
