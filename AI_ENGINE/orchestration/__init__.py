"""AI_ENGINE orchestration, retry policy, and structured generation execution."""

from typing import TypeVar

from pydantic import BaseModel

from AI_ENGINE.configuration import AISettings, get_ai_settings
from AI_ENGINE.error_handling import (
    AIInputTooLargeError,
    AIProviderTimeoutError,
    AIProviderUnavailableError,
)
from AI_ENGINE.providers import BaseAIProvider
from AI_ENGINE.structured_outputs import parse_structured_json
from AI_ENGINE.types import AIProviderMetadata, AIRequest

T = TypeVar("T", bound=BaseModel)


class AIOrchestrator:
    """Executes structured AI generation with input limits and transient retries."""

    def __init__(
        self,
        *,
        provider: BaseAIProvider,
        settings: AISettings | None = None,
    ) -> None:
        self._provider = provider
        self._settings = settings or get_ai_settings()

    @property
    def provider(self) -> BaseAIProvider:
        return self._provider

    def run_structured(
        self,
        *,
        request: AIRequest,
        schema: type[T],
    ) -> tuple[T, AIProviderMetadata]:
        if len(request.user_prompt) > self._settings.ai_max_input_chars + 2000:
            raise AIInputTooLargeError()

        max_attempts = max(1, 1 + self._settings.ai_max_retries)
        last_error: Exception | None = None

        for attempt in range(1, max_attempts + 1):
            try:
                response = self._provider.generate(request)
                parsed = parse_structured_json(response.raw_text, schema)
                return parsed, response.metadata
            except (AIProviderTimeoutError, AIProviderUnavailableError) as exc:
                last_error = exc
                if attempt < max_attempts:
                    continue
                raise

        assert last_error is not None
        raise last_error


__all__ = ["AIOrchestrator"]
