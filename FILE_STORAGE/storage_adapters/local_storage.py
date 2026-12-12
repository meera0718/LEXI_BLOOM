"""Local private development storage adapter with strict path confinement."""

from contextlib import contextmanager
from datetime import datetime, timezone
import hashlib
import os
from pathlib import Path
import re
import tempfile
from typing import Iterator

from FILE_STORAGE.storage_adapters.base import (
    StorageAdapter,
    StorageObjectNotFoundError,
    StorageOperationError,
    StoredObjectMetadata,
)

_SAFE_KEY_SEGMENT = re.compile(r"^[A-Za-z0-9._-]+$")


class LocalPrivateStorageAdapter(StorageAdapter):
    """Stores private files strictly within an isolated local root directory."""

    provider_name = "local_private"

    def __init__(self, root_dir: str | Path, temp_dir: str | Path | None = None) -> None:
        self._root = Path(root_dir).resolve()
        self._root.mkdir(parents=True, exist_ok=True)
        self._temp_dir = (
            Path(temp_dir).resolve() if temp_dir else (self._root / "temporary").resolve()
        )
        self._temp_dir.mkdir(parents=True, exist_ok=True)

    @property
    def root_path(self) -> Path:
        return self._root

    def _resolve_safe_path(self, storage_key: str) -> Path:
        if not storage_key or "\x00" in storage_key or "\\" in storage_key:
            raise StorageOperationError("Invalid storage key format.")
        parts = [p for p in storage_key.split("/") if p]
        if not parts or any(p in {".", ".."} or not _SAFE_KEY_SEGMENT.match(p) for p in parts):
            raise StorageOperationError("Unsafe storage key rejected.")
        candidate = (self._root.joinpath(*parts)).resolve()
        if not candidate.is_relative_to(self._root) or candidate == self._root:
            raise StorageOperationError("Storage path escaped managed storage root.")
        return candidate

    def save_bytes(
        self,
        storage_key: str,
        data: bytes,
        *,
        content_type: str | None = None,
    ) -> StoredObjectMetadata:
        target = self._resolve_safe_path(storage_key)
        target.parent.mkdir(parents=True, exist_ok=True)
        checksum = hashlib.sha256(data).hexdigest()

        fd, tmp_name = tempfile.mkstemp(prefix="upload_", dir=str(self._temp_dir))
        tmp_path = Path(tmp_name)
        try:
            with os.fdopen(fd, "wb") as handle:
                handle.write(data)
                handle.flush()
                os.fsync(handle.fileno())
            os.replace(tmp_path, target)
        except OSError as exc:
            tmp_path.unlink(missing_ok=True)
            raise StorageOperationError("Failed to persist document bytes.") from exc

        return StoredObjectMetadata(
            storage_key=storage_key,
            size_bytes=len(data),
            content_type=content_type,
            checksum_sha256=checksum,
            storage_provider=self.provider_name,
            created_at=datetime.now(timezone.utc),
        )

    def read_bytes(self, storage_key: str) -> bytes:
        target = self._resolve_safe_path(storage_key)
        if not target.is_file():
            raise StorageObjectNotFoundError()
        try:
            return target.read_bytes()
        except OSError as exc:
            raise StorageOperationError("Failed to read stored document.") from exc

    def delete(self, storage_key: str) -> bool:
        target = self._resolve_safe_path(storage_key)
        if not target.is_file():
            return False
        try:
            target.unlink()
            return True
        except OSError as exc:
            raise StorageOperationError("Failed to delete stored document.") from exc

    def exists(self, storage_key: str) -> bool:
        target = self._resolve_safe_path(storage_key)
        return target.is_file()

    def get_metadata(self, storage_key: str) -> StoredObjectMetadata:
        target = self._resolve_safe_path(storage_key)
        if not target.is_file():
            raise StorageObjectNotFoundError()
        raw = target.read_bytes()
        stat = target.stat()
        return StoredObjectMetadata(
            storage_key=storage_key,
            size_bytes=stat.st_size,
            content_type=None,
            checksum_sha256=hashlib.sha256(raw).hexdigest(),
            storage_provider=self.provider_name,
            created_at=datetime.fromtimestamp(stat.st_ctime, tz=timezone.utc),
        )

    @contextmanager
    def open_temp_copy(
        self, storage_key: str, *, suffix: str = ""
    ) -> Iterator[Path]:
        data = self.read_bytes(storage_key)
        safe_suffix = re.sub(r"[^A-Za-z0-9.]", "", suffix)
        fd, tmp_name = tempfile.mkstemp(
            prefix="proc_", suffix=safe_suffix, dir=str(self._temp_dir)
        )
        tmp_path = Path(tmp_name)
        try:
            with os.fdopen(fd, "wb") as handle:
                handle.write(data)
            yield tmp_path
        finally:
            tmp_path.unlink(missing_ok=True)

    def generate_signed_url(
        self, storage_key: str, *, expires_in_seconds: int = 300
    ) -> str | None:
        # Local development storage intentionally does not expose direct filesystem URLs.
        return None
