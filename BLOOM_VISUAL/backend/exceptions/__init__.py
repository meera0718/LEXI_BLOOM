"""Domain-specific exceptions for BLOOM_VISUAL."""

from SHARED.errors import AppBaseError, AuthorizationError, ResourceNotFoundError


class VisualizationNotFound(ResourceNotFoundError):
    error_code = "VISUALIZATION_NOT_FOUND"
    default_message = "The requested visualization was not found."


class VisualizationAccessDenied(AuthorizationError):
    error_code = "VISUALIZATION_ACCESS_DENIED"
    default_message = "You do not have permission to access this visualization."


class InvalidVisualizationInput(AppBaseError):
    status_code = 422
    error_code = "INVALID_VISUALIZATION_INPUT"
    default_message = "Visualization generation input or structure is invalid."


class VisualizationStructureError(AppBaseError):
    status_code = 502
    error_code = "INVALID_DIAGRAM_STRUCTURE"
    default_message = "Generated or edited diagram structure failed validation."


class VisualizationExportError(AppBaseError):
    status_code = 422
    error_code = "VISUALIZATION_EXPORT_FAILED"
    default_message = "Failed to export diagram in the requested format."


__all__ = [
    "InvalidVisualizationInput",
    "VisualizationAccessDenied",
    "VisualizationExportError",
    "VisualizationNotFound",
    "VisualizationStructureError",
]
