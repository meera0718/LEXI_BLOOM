"""Integration-ready S3-compatible object storage adapter interface."""

from contextlib import contextmanager
from pathlib import Path
from typing import Any, Iterator

from FILE_STORAGE.storage_adapters.base import (
    StorageAdapter,
    StorageOperationError,
    StoredObjectMetadata,
)


class S3CompatibleStorageAdapter(StorageAdapter):
    """
    S3-compatible object storage adapter for managed cloud deployments.

    Requires `boto3` and configured endpoint/bucket/credentials when enabled
    (`STORAGE_BACKEND=s3`). Fails explicitly if invoked without configuration.
    """

    provider_name = "s3_compatible"

    def __init__(
        self,
        *,
        bucket_name: str,
        endpoint_url: str | None = None,
        region_name: str = "us-east-1",
        access_key_id: str | None = None,
        secret_access_key: str | None = None,
        client: Any | None = None,
    ) -> None:
        self.bucket_name = bucket_name
        self.endpoint_url = endpoint_url
        self.region_name = region_name
        self._access_key_id = access_key_id
        self._secret_access_key = secret_access_key
        self._client = client

    def _get_client(self) -> Any:
        if self._client is not None:
            return self._client
        try:
            import boto3  # type: ignore[import-not-found]
        except ImportError as exc:
            raise StorageOperationError(
                "S3 storage backend selected, but optional 'boto3' dependency is not installed."
            ) from exc
        if not self.bucket_name:
            raise StorageOperationError("S3 bucket name is not configured.")
        self._client = boto3.client(
            "s3",
            endpoint_url=self.endpoint_url or None,
            region_name=self.region_name,
            aws_access_key_id=self._access_key_id or None,
            aws_secret_access_key=self._secret_access_key or None,
        )
        return self._client

    def save_bytes(
        self,
        storage_key: str,
        data: bytes,
        *,
        content_type: str | None = None,
    ) -> StoredObjectMetadata:
        import hashlib

        client = self._get_client()
        extra: dict[str, Any] = {"Bucket": self.bucket_name, "Key": storage_key, "Body": data}
        if content_type:
            extra["ContentType"] = content_type
        client.put_object(**extra)
        return StoredObjectMetadata(
            storage_key=storage_key,
            size_bytes=len(data),
            content_type=content_type,
            checksum_sha256=hashlib.sha256(data).hexdigest(),
            storage_provider=self.provider_name,
        )

    def read_bytes(self, storage_key: str) -> bytes:
        client = self._get_client()
        resp = client.get_object(Bucket=self.bucket_name, Key=storage_key)
        return resp["Body"].read()

    def delete(self, storage_key: str) -> bool:
        client = self._get_client()
        client.delete_object(Bucket=self.bucket_name, Key=storage_key)
        return True

    def exists(self, storage_key: str) -> bool:
        client = self._get_client()
        try:
            client.head_object(Bucket=self.bucket_name, Key=storage_key)
            return True
        except Exception:
            return False

    def get_metadata(self, storage_key: str) -> StoredObjectMetadata:
        import hashlib

        raw = self.read_bytes(storage_key)
        return StoredObjectMetadata(
            storage_key=storage_key,
            size_bytes=len(raw),
            content_type=None,
            checksum_sha256=hashlib.sha256(raw).hexdigest(),
            storage_provider=self.provider_name,
        )

    @contextmanager
    def open_temp_copy(
        self, storage_key: str, *, suffix: str = ""
    ) -> Iterator[Path]:
        import os
        import tempfile

        raw = self.read_bytes(storage_key)
        fd, tmp_name = tempfile.mkstemp(prefix="s3proc_", suffix=suffix)
        tmp_path = Path(tmp_name)
        try:
            with os.fdopen(fd, "wb") as handle:
                handle.write(raw)
            yield tmp_path
        finally:
            tmp_path.unlink(missing_ok=True)

    def generate_signed_url(
        self, storage_key: str, *, expires_in_seconds: int = 300
    ) -> str | None:
        client = self._get_client()
        return str(
            client.generate_presigned_url(
                "get_object",
                Params={"Bucket": self.bucket_name, "Key": storage_key},
                ExpiresIn=min(max(expires_in_seconds, 30), 3600),
            )
        )
