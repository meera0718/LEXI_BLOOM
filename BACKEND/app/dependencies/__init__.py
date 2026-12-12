"""Shared FastAPI dependencies exported for BACKEND and BLOOM_* features."""

from functools import lru_cache

from BACKEND.app.authentication import AuthenticatedUser, get_current_user
from BACKEND.app.core.config import get_settings
from BACKEND.app.core.database import get_db
from BACKEND.app.middleware.rate_limit import rate_limit_by_ip
from FILE_STORAGE.storage_adapters import StorageAdapter, create_storage_adapter


@lru_cache(maxsize=1)
def get_storage_adapter() -> StorageAdapter:
    settings = get_settings()
    return create_storage_adapter(
        backend=settings.storage_backend,
        local_root=settings.local_storage_root,
        s3_bucket_name=settings.s3_bucket_name,
        s3_endpoint_url=settings.s3_endpoint_url or None,
        s3_region=settings.s3_region,
        s3_access_key_id=settings.s3_access_key_id or None,
        s3_secret_access_key=settings.s3_secret_access_key or None,
    )


__all__ = [
    "AuthenticatedUser",
    "get_current_user",
    "get_db",
    "get_storage_adapter",
    "rate_limit_by_ip",
]
