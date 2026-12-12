"""Domain-specific exceptions for BLOOM_SIMPLIFY."""

from SHARED.errors import AppBaseError, AuthorizationError, ResourceNotFoundError


class InvalidSimplificationInput(AppBaseError):
    status_code = 422
    error_code = "INVALID_SIMPLIFICATION_INPUT"
    default_message = "Source text is empty, whitespace-only, or invalid."


class SimplificationInputTooLarge(AppBaseError):
    status_code = 413
    error_code = "SIMPLIFICATION_INPUT_TOO_LARGE"
    default_message = "Source text exceeds the maximum allowed character length."


class UnsupportedSimplificationMode(AppBaseError):
    status_code = 422
    error_code = "UNSUPPORTED_SIMPLIFICATION_MODE"
    default_message = "Unsupported simplification mode selected."


class InvalidSimplificationPreference(AppBaseError):
    status_code = 422
    error_code = "INVALID_SIMPLIFICATION_PREFERENCE"
    default_message = "One or more simplification preference values are invalid."


class SimplificationNotFound(ResourceNotFoundError):
    error_code = "SIMPLIFICATION_RESULT_NOT_FOUND"
    default_message = "The requested simplification result was not found."


class SimplificationJobNotFound(ResourceNotFoundError):
    error_code = "SIMPLIFICATION_JOB_NOT_FOUND"
    default_message = "The requested simplification job was not found."


class SimplificationAccessDenied(AuthorizationError):
    error_code = "SIMPLIFICATION_ACCESS_DENIED"
    default_message = "You do not have permission to access this simplification resource."


class SimplificationValidationFailed(AppBaseError):
    status_code = 502
    error_code = "SIMPLIFICATION_VALIDATION_FAILED"
    default_message = "The generated simplification output failed integrity validation."


__all__ = [
    "InvalidSimplificationInput",
    "InvalidSimplificationPreference",
    "SimplificationAccessDenied",
    "SimplificationInputTooLarge",
    "SimplificationJobNotFound",
    "SimplificationNotFound",
    "SimplificationValidationFailed",
    "UnsupportedSimplificationMode",
]
