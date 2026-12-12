"""Shared authentication exports."""

from BACKEND.app.authentication.dependencies import AuthenticatedUser, get_current_user
from BACKEND.app.authentication.password import hash_password, verify_password
from BACKEND.app.authentication.tokens import create_access_token, decode_access_token

__all__ = [
    "AuthenticatedUser",
    "create_access_token",
    "decode_access_token",
    "get_current_user",
    "hash_password",
    "verify_password",
]
