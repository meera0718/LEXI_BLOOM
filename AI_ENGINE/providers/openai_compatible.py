"""OpenAI and OpenAI-compatible REST provider adapter."""

import time
from typing import Any

import httpx

from AI_ENGINE.error_handling import (
    AIProviderNotConfiguredError,
    AIProviderRateLimitError,
    AIProviderResponseError,
    AIProviderTimeoutError,
    AIProviderUnavailableError,
)
from AI_ENGINE.providers.base import BaseAIProvider
from AI_ENGINE.types import AIProviderMetadata, AIRequest, AIResponse


class OpenAICompatibleProvider(BaseAIProvider):
    provider_name = "openai"

    def __init__(
        self,
        *,
        api_key: str,
        model: str,
        base_url: str = "https://api.openai.com/v1",
        timeout_seconds: int = 60,
        transport: httpx.BaseTransport | None = None,
    ) -> None:
        self._api_key = api_key
        self._model = model
        self._base_url = (base_url or "https://api.openai.com/v1").rstrip("/")
        self._timeout = timeout_seconds
        self._transport = transport

    def is_configured(self) -> bool:
        return bool(self._api_key and self._model)

    def generate(self, request: AIRequest) -> AIResponse:
        if not self.is_configured():
            raise AIProviderNotConfiguredError()

        url = f"{self._base_url}/chat/completions"
        payload: dict[str, Any] = {
            "model": self._model,
            "temperature": request.temperature,
            "max_tokens": request.max_output_tokens,
            "messages": [
                {"role": "system", "content": request.system_prompt},
                {"role": "user", "content": request.user_prompt},
            ],
        }
        if request.json_mode:
            payload["response_format"] = {"type": "json_object"}

        headers = {
            "Authorization": f"Bearer {self._api_key}",
            "Content-Type": "application/json",
        }

        start = time.perf_counter()
        try:
            with httpx.Client(timeout=self._timeout, transport=self._transport) as client:
                resp = client.post(url, json=payload, headers=headers)
        except httpx.TimeoutException as exc:
            raise AIProviderTimeoutError() from exc
        except httpx.HTTPError as exc:
            raise AIProviderUnavailableError("Failed to connect to AI provider.") from exc

        elapsed_ms = (time.perf_counter() - start) * 1000
        if resp.status_code == 429:
            raise AIProviderRateLimitError()
        if resp.status_code in (401, 403):
            raise AIProviderNotConfiguredError(
                "AI provider rejected server credentials. Check AI_API_KEY."
            )
        if resp.status_code >= 500:
            raise AIProviderUnavailableError(
                f"AI provider returned server status {resp.status_code}."
            )
        if resp.status_code >= 400:
            raise AIProviderResponseError(
                f"AI provider rejected the request (HTTP {resp.status_code})."
            )

        try:
            data = resp.json()
            text = data["choices"][0]["message"]["content"]
        except (ValueError, KeyError, IndexError, TypeError) as exc:
            raise AIProviderResponseError("Malformed response from OpenAI-compatible provider.") from exc

        usage = data.get("usage") or {}
        return AIResponse(
            raw_text=str(text),
            metadata=AIProviderMetadata(
                provider=self.provider_name,
                model=str(data.get("model") or self._model),
                latency_ms=elapsed_ms,
                prompt_tokens=usage.get("prompt_tokens"),
                completion_tokens=usage.get("completion_tokens"),
            ),
        )


__all__ = ["OpenAICompatibleProvider"]
