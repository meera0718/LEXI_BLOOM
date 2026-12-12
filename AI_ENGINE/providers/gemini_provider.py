"""Google Gemini REST provider adapter."""

import logging
import re
import time
from typing import Any

import httpx

from AI_ENGINE.error_handling import (
    AIProviderNotConfiguredError,
    AIProviderRateLimitError,
    AIProviderRequestError,
    AIProviderResponseError,
    AIProviderTimeoutError,
    AIProviderUnavailableError,
)
from AI_ENGINE.providers.base import BaseAIProvider
from AI_ENGINE.types import AIProviderMetadata, AIRequest, AIResponse

_DEFAULT_GEMINI_BASE_URL = "https://generativelanguage.googleapis.com/v1beta"
_KEY_PATTERN = re.compile(r"(AIza[0-9A-Za-z_-]{10,}|key=[^&\s\"']+)")
logger = logging.getLogger("ai_engine.gemini")


def _normalize_gemini_model(model: str) -> str:
    cleaned = model.strip()
    if cleaned.startswith("models/"):
        cleaned = cleaned[len("models/") :]
    return cleaned.strip("/")


def _normalize_gemini_base_url(base_url: str) -> str:
    cleaned = (base_url or _DEFAULT_GEMINI_BASE_URL).strip().rstrip("/")
    if cleaned.endswith("/models"):
        cleaned = cleaned[: -len("/models")]
    return cleaned


def _redact_secrets(text: str, api_key: str) -> str:
    sanitized = text
    if api_key:
        sanitized = sanitized.replace(api_key, "[REDACTED]")
    sanitized = _KEY_PATTERN.sub("[REDACTED]", sanitized)
    return " ".join(sanitized.split())[:400]


def _extract_gemini_error_details(resp: httpx.Response, api_key: str) -> tuple[str, str]:
    """Return (provider_status, safe_message) from a Gemini error HTTP response."""
    try:
        body = resp.json()
    except ValueError:
        text = _redact_secrets(resp.text or "", api_key)
        return "", text

    if isinstance(body, dict) and isinstance(body.get("error"), dict):
        err = body["error"]
        api_status = str(err.get("status") or "").strip()
        msg = _redact_secrets(str(err.get("message") or ""), api_key)
        return api_status, msg

    return "", _redact_secrets(str(body), api_key)


class GeminiAIProvider(BaseAIProvider):
    provider_name = "gemini"

    def __init__(
        self,
        *,
        api_key: str,
        model: str,
        base_url: str = _DEFAULT_GEMINI_BASE_URL,
        timeout_seconds: int = 60,
        transport: httpx.BaseTransport | None = None,
    ) -> None:
        self._api_key = api_key.strip()
        self._model = _normalize_gemini_model(model)
        self._base_url = _normalize_gemini_base_url(base_url)
        self._timeout = timeout_seconds
        self._transport = transport

    def is_configured(self) -> bool:
        return bool(self._api_key and self._model)

    def _build_endpoint(self) -> str:
        return f"{self._base_url}/models/{self._model}:generateContent"

    def _handle_error_response(self, resp: httpx.Response, url: str) -> None:
        api_status, detail = _extract_gemini_error_details(resp, self._api_key)
        detail_lower = detail.lower()
        suffix = f" Details: {detail}" if detail else ""

        if resp.status_code == 400:
            raise AIProviderRequestError(
                f"Gemini API rejected the request payload (HTTP 400{f' {api_status}' if api_status else ''}).{suffix}"
            )
        if resp.status_code == 401:
            raise AIProviderNotConfiguredError(
                f"Gemini API rejected server credentials (HTTP 401 - invalid API key). Check AI_API_KEY.{suffix}"
            )
        if resp.status_code == 403:
            raise AIProviderNotConfiguredError(
                f"Gemini API denied access (HTTP 403 - API key lacks permission or Generative Language API is not enabled).{suffix}"
            )
        if resp.status_code == 404:
            is_model_error = (
                "model" in detail_lower
                or "not available" in detail_lower
                or api_status == "NOT_FOUND"
            )
            if is_model_error and detail:
                raise AIProviderRequestError(
                    f"Gemini model '{self._model}' was not found or is unavailable for this API key/version (HTTP 404).{suffix}"
                )
            raise AIProviderRequestError(
                f"Gemini API endpoint or API version was not found at '{url}' (HTTP 404). Verify AI_BASE_URL and model name.{suffix}"
            )
        if resp.status_code == 429:
            if "quota" in detail_lower or "billing" in detail_lower:
                raise AIProviderRateLimitError(
                    f"Gemini API quota exhausted (HTTP 429).{suffix}"
                )
            raise AIProviderRateLimitError(
                f"Gemini API rate limit reached (HTTP 429). Please retry shortly.{suffix}"
            )
        if resp.status_code >= 500:
            raise AIProviderUnavailableError(
                f"Gemini API returned server status {resp.status_code}.{suffix}"
            )
        raise AIProviderRequestError(
            f"Gemini API rejected the request (HTTP {resp.status_code}).{suffix}"
        )

    def generate(self, request: AIRequest) -> AIResponse:
        if not self.is_configured():
            raise AIProviderNotConfiguredError()

        url = self._build_endpoint()
        gen_config: dict[str, Any] = {
            "temperature": request.temperature,
            "maxOutputTokens": request.max_output_tokens,
        }
        if request.json_mode:
            gen_config["responseMimeType"] = "application/json"

        payload: dict[str, Any] = {
            "contents": [{"role": "user", "parts": [{"text": request.user_prompt}]}],
            "generationConfig": gen_config,
        }
        if request.system_prompt and request.system_prompt.strip():
            payload["systemInstruction"] = {"parts": [{"text": request.system_prompt}]}

        headers = {
            "x-goog-api-key": self._api_key,
            "Content-Type": "application/json",
        }

        start = time.perf_counter()
        try:
            with httpx.Client(timeout=self._timeout, transport=self._transport) as client:
                resp = client.post(url, json=payload, headers=headers)
        except httpx.TimeoutException as exc:
            raise AIProviderTimeoutError(
                f"Gemini API request timed out after {self._timeout}s for model '{self._model}'."
            ) from exc
        except httpx.HTTPError as exc:
            safe_exc = _redact_secrets(str(exc), self._api_key)
            raise AIProviderUnavailableError(
                f"Failed to connect to Gemini API: {safe_exc}"
            ) from exc

        elapsed_ms = (time.perf_counter() - start) * 1000
        logger.info(
            "gemini_request_completed model=%s status=%s duration_ms=%.1f",
            self._model,
            resp.status_code,
            elapsed_ms,
        )

        if resp.status_code >= 400:
            self._handle_error_response(resp, url)

        try:
            data = resp.json()
        except ValueError as exc:
            raise AIProviderResponseError(
                "Gemini API returned a non-JSON response."
            ) from exc

        if not isinstance(data, dict):
            raise AIProviderResponseError(
                "Malformed response structure from Gemini provider."
            )

        candidates = data.get("candidates")
        if not isinstance(candidates, list) or not candidates:
            feedback = data.get("promptFeedback") or {}
            block_reason = feedback.get("blockReason")
            if block_reason:
                raise AIProviderResponseError(
                    f"Gemini blocked the generation request (blockReason={block_reason})."
                )
            raise AIProviderResponseError(
                "Gemini response did not include any generation candidates."
            )

        first = candidates[0] if isinstance(candidates[0], dict) else {}
        finish_reason = str(first.get("finishReason") or "").strip()
        content = first.get("content")
        parts = content.get("parts") if isinstance(content, dict) else None

        if not isinstance(parts, list) or not parts:
            if finish_reason:
                raise AIProviderResponseError(
                    f"Gemini returned no text parts (finishReason={finish_reason})."
                )
            raise AIProviderResponseError("Malformed response from Gemini provider.")

        text_chunks: list[str] = []
        thought_parts = 0
        for part in parts:
            if not isinstance(part, dict):
                continue
            if part.get("thought") is True:
                thought_parts += 1
                continue
            if isinstance(part.get("text"), str):
                text_chunks.append(part["text"])

        text = "".join(text_chunks)
        if not text.strip():
            reason_note = f" (finishReason={finish_reason})" if finish_reason else ""
            raise AIProviderResponseError(
                f"Gemini returned an empty response{reason_note}."
            )

        usage = data.get("usageMetadata") or {}
        return AIResponse(
            raw_text=text,
            metadata=AIProviderMetadata(
                provider=self.provider_name,
                model=self._model,
                latency_ms=elapsed_ms,
                prompt_tokens=usage.get("promptTokenCount"),
                completion_tokens=usage.get("candidatesTokenCount"),
            ),
            extra={
                "finish_reason": finish_reason or None,
                "thought_parts_ignored": thought_parts,
            },
        )


__all__ = ["GeminiAIProvider"]
