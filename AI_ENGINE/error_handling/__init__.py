"""Typed errors for AI_ENGINE provider failures and missing configuration."""

from SHARED.errors import AppBaseError


class AIProviderNotConfiguredError(AppBaseError):
    status_code = 503
    error_code = "AI_PROVIDER_NOT_CONFIGURED"
    default_message = (
        "No AI provider is configured on the server. Set AI_PROVIDER, "
        "AI_MODEL_DEFAULT, and AI_API_KEY in the server environment."
    )


class AIProviderTimeoutError(AppBaseError):
    status_code = 504
    error_code = "AI_PROVIDER_TIMEOUT"
    default_message = "The AI provider request timed out."


class AIProviderRateLimitError(AppBaseError):
    status_code = 429
    error_code = "AI_PROVIDER_RATE_LIMITED"
    default_message = "The AI provider rate limit was reached. Please retry shortly."


class AIProviderUnavailableError(AppBaseError):
    status_code = 503
    error_code = "AI_PROVIDER_UNAVAILABLE"
    default_message = "The AI provider is temporarily unavailable."


class AIProviderResponseError(AppBaseError):
    status_code = 502
    error_code = "AI_INVALID_RESPONSE"
    default_message = "The AI provider returned an invalid or malformed structured response."


class AIProviderRequestError(AppBaseError):
    status_code = 502
    error_code = "AI_PROVIDER_REQUEST_ERROR"
    default_message = "The AI provider rejected the request."


class AIInputTooLargeError(AppBaseError):
    status_code = 413
    error_code = "AI_INPUT_TOO_LARGE"
    default_message = "Input exceeds the maximum allowed AI processing length."


__all__ = [
    "AIInputTooLargeError",
    "AIProviderNotConfiguredError",
    "AIProviderRateLimitError",
    "AIProviderRequestError",
    "AIProviderResponseError",
    "AIProviderTimeoutError",
    "AIProviderUnavailableError",
]
