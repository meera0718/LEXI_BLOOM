"""Shared FastAPI authentication principal and dependencies."""

from dataclasses import dataclass
from uuid import UUID

from fastapi import Depends
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy.orm import Session

from BACKEND.app.authentication.tokens import decode_access_token
from BACKEND.app.core.database import get_db
from BACKEND.app.models.user import User
from SHARED.errors import AuthenticationError

_bearer_scheme = HTTPBearer(auto_error=False)


@dataclass(frozen=True)
class AuthenticatedUser:
    id: UUID
    email: str
    is_active: bool


def get_current_user(
    credentials: HTTPAuthorizationCredentials | None = Depends(_bearer_scheme),
    db: Session = Depends(get_db),
) -> AuthenticatedUser:
    """
    Resolve and validate the authenticated user from a Bearer JWT.

    Never trusts client-supplied user_id fields in request bodies or query strings.
    """
    if credentials is None or credentials.scheme.lower() != "bearer":
        raise AuthenticationError("Authentication credentials were not provided.")

    payload = decode_access_token(credentials.credentials)
    try:
        user_id = UUID(str(payload["sub"]))
    except (ValueError, TypeError) as exc:
        raise AuthenticationError("Malformed subject claim in token.") from exc

    user = db.get(User, user_id)
    if user is None or not user.is_active:
        raise AuthenticationError("User account is inactive or no longer exists.")

    return AuthenticatedUser(id=user.id, email=user.email, is_active=user.is_active)


__all__ = ["AuthenticatedUser", "get_current_user"]
