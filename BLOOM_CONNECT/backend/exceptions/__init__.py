"""Domain exceptions for BLOOM_CONNECT backend endpoints."""

from SHARED.errors import AppBaseError


class InvalidConnectInputError(AppBaseError):
    status_code = 422
    error_code = "CONNECT_INVALID_INPUT"
    default_message = "Submitted extension payload or URL is invalid."


class ConnectContentTooLargeError(AppBaseError):
    status_code = 413
    error_code = "CONNECT_CONTENT_TOO_LARGE"
    default_message = "Selected or extracted content exceeds the maximum allowed size."


class ConnectSessionError(AppBaseError):
    status_code = 401
    error_code = "CONNECT_SESSION_INVALID"
    default_message = "Extension session is missing, expired, or revoked."


__all__ = [
    "ConnectContentTooLargeError",
    "ConnectSessionError",
    "InvalidConnectInputError",
]
