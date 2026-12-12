"""JWT access token signing and verification helpers."""

from datetime import datetime, timedelta, timezone
from typing import Any
from uuid import UUID

import jwt
from jwt import InvalidTokenError

from BACKEND.app.core.config import get_settings
from SHARED.errors import AuthenticationError

_PLACEHOLDER_SECRET = "REPLACE_WITH_LONG_RANDOM_SECRET_KEY"


def _require_signing_secret() -> str:
    settings = get_settings()
    secret = settings.auth_secret_key
    if not secret or (secret == _PLACEHOLDER_SECRET and settings.app_env != "test"):
        raise AuthenticationError(
            "Authentication signing secret is not configured.",
            status_code=500,
            error_code="AUTH_CONFIGURATION_ERROR",
        )
    return secret


def create_access_token(
    *,
    user_id: UUID,
    email: str,
    expires_minutes: int | None = None,
    secret_override: str | None = None,
) -> str:
    settings = get_settings()
    secret = secret_override or _require_signing_secret()
    now = datetime.now(timezone.utc)
    ttl = expires_minutes or settings.access_token_expire_minutes
    payload: dict[str, Any] = {
        "sub": str(user_id),
        "email": email,
        "type": "access",
        "iat": int(now.timestamp()),
        "exp": int((now + timedelta(minutes=ttl)).timestamp()),
    }
    return jwt.encode(payload, secret, algorithm=settings.auth_token_algorithm)


def decode_access_token(
    token: str, *, secret_override: str | None = None
) -> dict[str, Any]:
    settings = get_settings()
    secret = secret_override or _require_signing_secret()
    try:
        payload = jwt.decode(
            token,
            secret,
            algorithms=[settings.auth_token_algorithm],
            options={"require": ["sub", "exp", "type"]},
        )
    except InvalidTokenError as exc:
        raise AuthenticationError("Invalid or expired authentication token.") from exc

    if payload.get("type") != "access":
        raise AuthenticationError("Invalid token type.")
    return payload


__all__ = ["create_access_token", "decode_access_token"]
