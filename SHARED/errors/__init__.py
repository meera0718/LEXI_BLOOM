"""Standardized platform error classes and API error envelope contracts."""

from typing import Any

from pydantic import BaseModel, Field


class ErrorResponse(BaseModel):
    """Consistent structured error envelope returned to API clients."""

    error_code: str = Field(..., description="Machine-readable error identifier.")
    message: str = Field(..., description="Safe human-readable error description.")
    correlation_id: str | None = Field(
        default=None, description="Request correlation identifier for tracing."
    )
    details: dict[str, Any] | None = Field(
        default=None, description="Optional non-sensitive contextual metadata."
    )


class AppBaseError(Exception):
    """Base exception for all structured domain and infrastructure errors."""

    status_code: int = 500
    error_code: str = "INTERNAL_SERVER_ERROR"
    default_message: str = "An unexpected internal error occurred."

    def __init__(
        self,
        message: str | None = None,
        *,
        error_code: str | None = None,
        status_code: int | None = None,
        details: dict[str, Any] | None = None,
    ) -> None:
        self.message = message or self.default_message
        if error_code is not None:
            self.error_code = error_code
        if status_code is not None:
            self.status_code = status_code
        self.details = details
        super().__init__(self.message)


class AuthenticationError(AppBaseError):
    status_code = 401
    error_code = "AUTHENTICATION_REQUIRED"
    default_message = "Valid authentication credentials are required."


class AuthorizationError(AppBaseError):
    status_code = 403
    error_code = "ACCESS_DENIED"
    default_message = "You do not have permission to access this resource."


class ResourceNotFoundError(AppBaseError):
    status_code = 404
    error_code = "RESOURCE_NOT_FOUND"
    default_message = "The requested resource was not found."


class RateLimitExceededError(AppBaseError):
    status_code = 429
    error_code = "RATE_LIMIT_EXCEEDED"
    default_message = "Too many requests. Please try again shortly."


__all__ = [
    "AppBaseError",
    "AuthenticationError",
    "AuthorizationError",
    "ErrorResponse",
    "RateLimitExceededError",
    "ResourceNotFoundError",
]
