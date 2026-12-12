"""Factory and exports for FILE_STORAGE adapters."""

from pathlib import Path

from FILE_STORAGE.object_storage.s3_adapter import S3CompatibleStorageAdapter
from FILE_STORAGE.storage_adapters.base import (
    StorageAdapter,
    StorageObjectNotFoundError,
    StorageOperationError,
    StoredObjectMetadata,
)
from FILE_STORAGE.storage_adapters.local_storage import LocalPrivateStorageAdapter


def create_storage_adapter(
    *,
    backend: str = "local",
    local_root: str | Path = "./FILE_STORAGE",
    s3_bucket_name: str = "",
    s3_endpoint_url: str | None = None,
    s3_region: str = "us-east-1",
    s3_access_key_id: str | None = None,
    s3_secret_access_key: str | None = None,
) -> StorageAdapter:
    normalized = backend.strip().lower()
    if normalized in {"local", "local_private"}:
        root = Path(local_root)
        return LocalPrivateStorageAdapter(
            root_dir=root / "uploads",
            temp_dir=root / "temporary",
        )
    if normalized in {"s3", "s3_compatible"}:
        return S3CompatibleStorageAdapter(
            bucket_name=s3_bucket_name,
            endpoint_url=s3_endpoint_url,
            region_name=s3_region,
            access_key_id=s3_access_key_id,
            secret_access_key=s3_secret_access_key,
        )
    raise StorageOperationError(f"Unsupported storage backend configured: {backend}")


__all__ = [
    "LocalPrivateStorageAdapter",
    "S3CompatibleStorageAdapter",
    "StorageAdapter",
    "StorageObjectNotFoundError",
    "StorageOperationError",
    "StoredObjectMetadata",
    "create_storage_adapter",
]
