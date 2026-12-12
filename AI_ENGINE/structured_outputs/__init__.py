"""Structured JSON parsing and schema validation helpers for AI outputs."""

import json
import re
from typing import TypeVar

from pydantic import BaseModel, ValidationError

from AI_ENGINE.error_handling import AIProviderResponseError

T = TypeVar("T", bound=BaseModel)

_CODE_FENCE_RE = re.compile(r"^```(?:json)?\s*|\s*```$", re.IGNORECASE)


def parse_structured_json(raw_text: str, schema: type[T]) -> T:
    """Parse raw model text into a strict Pydantic model, rejecting malformed payloads."""
    if not raw_text or not raw_text.strip():
        raise AIProviderResponseError("AI provider returned an empty response.")

    cleaned = _CODE_FENCE_RE.sub("", raw_text.strip()).strip()
    try:
        parsed = json.loads(cleaned)
    except json.JSONDecodeError:
        # Attempt bounded object extraction if surrounded by stray prose
        start = cleaned.find("{")
        end = cleaned.rfind("}")
        if start == -1 or end == -1 or end <= start:
            raise AIProviderResponseError("AI response did not contain valid JSON.")
        try:
            parsed = json.loads(cleaned[start : end + 1])
        except json.JSONDecodeError as exc:
            raise AIProviderResponseError("AI response JSON could not be parsed.") from exc

    try:
        return schema.model_validate(parsed)
    except ValidationError as exc:
        raise AIProviderResponseError(
            "AI response failed structured schema validation."
        ) from exc


__all__ = ["parse_structured_json"]
