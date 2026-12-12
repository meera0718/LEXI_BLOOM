"""Shared authentication endpoints (register, login, profile, logout)."""

import re

from fastapi import APIRouter, Depends, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from BACKEND.app.authentication.dependencies import AuthenticatedUser, get_current_user
from BACKEND.app.authentication.password import hash_password, verify_password
from BACKEND.app.authentication.schemas import (
    AuthTokenResponse,
    LoginRequest,
    LogoutResponse,
    RegisterRequest,
    UserProfileResponse,
)
from BACKEND.app.authentication.tokens import create_access_token
from BACKEND.app.core.config import get_settings
from BACKEND.app.core.database import get_db
from BACKEND.app.middleware.rate_limit import rate_limit_by_ip
from BACKEND.app.models.user import User
from SHARED.errors import AppBaseError, AuthenticationError

router = APIRouter(tags=["Authentication"])

_EMAIL_RE = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s]+$")


def _normalize_email(raw: str) -> str:
    cleaned = raw.strip().lower()
    if not _EMAIL_RE.match(cleaned):
        raise AppBaseError(
            "Please enter a valid email address.",
            error_code="INVALID_EMAIL",
            status_code=422,
        )
    return cleaned


@router.post(
    "/register",
    response_model=AuthTokenResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Register a new student account",
    dependencies=[Depends(rate_limit_by_ip)],
)
def register_user(
    payload: RegisterRequest,
    db: Session = Depends(get_db),
) -> AuthTokenResponse:
    email = _normalize_email(payload.email)
    existing = db.scalar(select(User).where(User.email == email))
    if existing is not None:
        raise AppBaseError(
            "An account with this email already exists.",
            error_code="EMAIL_ALREADY_REGISTERED",
            status_code=409,
        )

    user = User(
        email=email,
        password_hash=hash_password(payload.password),
        is_active=True,
    )
    db.add(user)
    db.commit()
    db.refresh(user)

    settings = get_settings()
    token = create_access_token(user_id=user.id, email=user.email)
    return AuthTokenResponse(
        access_token=token,
        expires_in_minutes=settings.access_token_expire_minutes,
        user=UserProfileResponse.model_validate(user),
    )


@router.post(
    "/login",
    response_model=AuthTokenResponse,
    summary="Authenticate and issue a Bearer access token",
    dependencies=[Depends(rate_limit_by_ip)],
)
def login_user(
    payload: LoginRequest,
    db: Session = Depends(get_db),
) -> AuthTokenResponse:
    email = _normalize_email(payload.email)
    user = db.scalar(select(User).where(User.email == email))
    if user is None or not verify_password(payload.password, user.password_hash):
        raise AuthenticationError("Invalid email or password.")
    if not user.is_active:
        raise AuthenticationError("This account has been deactivated.")

    settings = get_settings()
    token = create_access_token(user_id=user.id, email=user.email)
    return AuthTokenResponse(
        access_token=token,
        expires_in_minutes=settings.access_token_expire_minutes,
        user=UserProfileResponse.model_validate(user),
    )


@router.get(
    "/me",
    response_model=UserProfileResponse,
    summary="Get the authenticated user profile",
)
def get_me(
    current_user: AuthenticatedUser = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> UserProfileResponse:
    user = db.get(User, current_user.id)
    if user is None:
        raise AuthenticationError("User not found.")
    return UserProfileResponse.model_validate(user)


@router.post(
    "/logout",
    response_model=LogoutResponse,
    summary="Acknowledge client session logout",
)
def logout_user(
    _current_user: AuthenticatedUser = Depends(get_current_user),
) -> LogoutResponse:
    return LogoutResponse()


__all__ = ["router"]
