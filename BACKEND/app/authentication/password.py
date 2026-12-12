"""Argon2 password hashing utilities."""

from argon2 import PasswordHasher
from argon2.exceptions import VerifyMismatchError

from BACKEND.app.core.config import get_settings


def _build_hasher() -> PasswordHasher:
    settings = get_settings()
    return PasswordHasher(
        time_cost=settings.argon2_time_cost,
        memory_cost=settings.argon2_memory_cost,
        parallelism=settings.argon2_parallelism,
    )


def hash_password(plain_password: str) -> str:
    return _build_hasher().hash(plain_password)


def verify_password(plain_password: str, password_hash: str) -> bool:
    try:
        return _build_hasher().verify(password_hash, plain_password)
    except VerifyMismatchError:
        return False


__all__ = ["hash_password", "verify_password"]
