"""Factory and configuration validation for AI_ENGINE providers."""

from AI_ENGINE.configuration import AISettings, get_ai_settings
from AI_ENGINE.error_handling import AIProviderNotConfiguredError
from AI_ENGINE.providers import (
    AnthropicAIProvider,
    BaseAIProvider,
    GeminiAIProvider,
    OpenAICompatibleProvider,
)

_PLACEHOLDER_VALUES = {
    "",
    "your_ai_provider_here",
    "your_default_model_here",
    "REPLACE_WITH_SERVER_SIDE_AI_API_KEY",
}

SUPPORTED_AI_PROVIDERS = ("openai", "openai_compatible", "gemini", "anthropic")


def inspect_ai_configuration(settings: AISettings | None = None) -> dict[str, object]:
    """Return non-secret server AI configuration diagnostics."""
    cfg = settings or get_ai_settings()
    provider = cfg.ai_provider.strip().lower()
    model = cfg.ai_model_default.strip()
    api_key = cfg.ai_api_key.strip()

    missing: list[str] = []
    if provider in _PLACEHOLDER_VALUES:
        missing.append("AI_PROVIDER")
    if model in _PLACEHOLDER_VALUES:
        missing.append("AI_MODEL_DEFAULT")
    if api_key in _PLACEHOLDER_VALUES:
        missing.append("AI_API_KEY")

    unsupported = (
        provider not in _PLACEHOLDER_VALUES
        and provider not in set(SUPPORTED_AI_PROVIDERS)
    )
    configured = not missing and not unsupported

    if unsupported:
        setup_msg = (
            f"Unsupported AI_PROVIDER '{cfg.ai_provider}'. Supported providers: "
            + ", ".join(SUPPORTED_AI_PROVIDERS)
            + "."
        )
    elif missing:
        setup_msg = (
            "No AI provider is configured on the server. Set AI_PROVIDER, "
            "AI_MODEL_DEFAULT, and AI_API_KEY in the server environment (.env) and restart the backend."
        )
    else:
        setup_msg = f"AI provider '{provider}' configured with model '{model}'."

    return {
        "ai_configured": configured,
        "ai_provider": provider if provider not in _PLACEHOLDER_VALUES else "unconfigured",
        "ai_model_default": model if model not in _PLACEHOLDER_VALUES else "",
        "has_api_key": "AI_API_KEY" not in missing,
        "supported_providers": list(SUPPORTED_AI_PROVIDERS),
        "missing_variables": missing,
        "setup_message": setup_msg,
    }


class UnconfiguredAIProvider(BaseAIProvider):
    """Honest provider placeholder that fails clearly when AI is unconfigured."""

    provider_name = "unconfigured"

    def __init__(self, reason: str | None = None) -> None:
        self._reason = reason

    def is_configured(self) -> bool:
        return False

    def generate(self, request):  # type: ignore[override]
        raise AIProviderNotConfiguredError(self._reason)


def create_ai_provider(settings: AISettings | None = None) -> BaseAIProvider:
    cfg = settings or get_ai_settings()
    provider = cfg.ai_provider.strip().lower()
    model = cfg.ai_model_default.strip()
    api_key = cfg.ai_api_key.strip()

    if (
        provider in _PLACEHOLDER_VALUES
        or model in _PLACEHOLDER_VALUES
        or api_key in _PLACEHOLDER_VALUES
    ):
        return UnconfiguredAIProvider()

    if provider in {"openai", "openai_compatible"}:
        return OpenAICompatibleProvider(
            api_key=api_key,
            model=model,
            base_url=cfg.ai_base_url or "https://api.openai.com/v1",
            timeout_seconds=cfg.ai_request_timeout_seconds,
        )
    if provider == "gemini":
        return GeminiAIProvider(
            api_key=api_key,
            model=model,
            base_url=cfg.ai_base_url or "https://generativelanguage.googleapis.com/v1beta",
            timeout_seconds=cfg.ai_request_timeout_seconds,
        )
    if provider == "anthropic":
        return AnthropicAIProvider(
            api_key=api_key,
            model=model,
            base_url=cfg.ai_base_url or "https://api.anthropic.com",
            timeout_seconds=cfg.ai_request_timeout_seconds,
        )

    return UnconfiguredAIProvider(
        f"Unsupported AI_PROVIDER '{cfg.ai_provider}'. Supported: openai, openai_compatible, gemini, anthropic."
    )


__all__ = [
    "SUPPORTED_AI_PROVIDERS",
    "UnconfiguredAIProvider",
    "create_ai_provider",
    "inspect_ai_configuration",
]
