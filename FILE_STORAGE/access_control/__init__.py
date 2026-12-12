"""Storage key scoping and ownership verification helpers."""

from uuid import UUID


def build_user_document_key(user_id: UUID, document_id: UUID, extension: str) -> str:
    """Generate a deterministic, user-isolated internal storage key."""
    clean_ext = extension.lstrip(".").lower()
    return f"users/{user_id}/documents/{document_id}.{clean_ext}"


def verify_storage_key_ownership(storage_key: str, user_id: UUID) -> bool:
    """Ensure a storage key is scoped under the authenticated user's namespace."""
    expected_prefix = f"users/{user_id}/"
    return storage_key.startswith(expected_prefix)


__all__ = ["build_user_document_key", "verify_storage_key_ownership"]
