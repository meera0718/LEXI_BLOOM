"""Domain-specific exceptions for BLOOM_LENS."""

from SHARED.errors import AppBaseError, AuthorizationError, ResourceNotFoundError


class LensJobNotFound(ResourceNotFoundError):
    error_code = "LENS_JOB_NOT_FOUND"
    default_message = "The requested BLOOM LENS orchestration job was not found."


class LensTransformationNotFound(ResourceNotFoundError):
    error_code = "LENS_TRANSFORMATION_NOT_FOUND"
    default_message = "The requested transformation run was not found."


class LensResultNotFound(ResourceNotFoundError):
    error_code = "LENS_RESULT_NOT_FOUND"
    default_message = "The requested BLOOM LENS result was not found."


class LensSourceNotFound(ResourceNotFoundError):
    error_code = "LENS_SOURCE_NOT_FOUND"
    default_message = "The requested source record was not found."


class LensAccessDenied(AuthorizationError):
    error_code = "LENS_ACCESS_DENIED"
    default_message = "You do not have permission to access this BLOOM LENS resource."


class InvalidLensInput(AppBaseError):
    status_code = 422
    error_code = "INVALID_LENS_INPUT"
    default_message = "BLOOM LENS source or transformation parameters are invalid."


class LensJobConflict(AppBaseError):
    status_code = 409
    error_code = "LENS_JOB_CONFLICT"
    default_message = (
        "This BLOOM LENS job cannot execute the requested action in its current state."
    )


class LensExportError(AppBaseError):
    status_code = 500
    error_code = "LENS_EXPORT_FAILED"
    default_message = "Failed to export BLOOM LENS transformation package."


__all__ = [
    "InvalidLensInput",
    "LensAccessDenied",
    "LensExportError",
    "LensJobConflict",
    "LensJobNotFound",
    "LensResultNotFound",
    "LensSourceNotFound",
    "LensTransformationNotFound",
]
