"""Data contracts for AI_ENGINE requests, responses, and safe provider metadata."""

from dataclasses import dataclass, field
from typing import Any


@dataclass(frozen=True)
class AIRequest:
    system_prompt: str
    user_prompt: str
    temperature: float = 0.2
    max_output_tokens: int = 2048
    json_mode: bool = True


@dataclass(frozen=True)
class AIProviderMetadata:
    provider: str
    model: str
    latency_ms: float
    prompt_tokens: int | None = None
    completion_tokens: int | None = None

    def to_safe_dict(self) -> dict[str, Any]:
        return {
            "provider": self.provider,
            "model": self.model,
            "latency_ms": round(self.latency_ms, 2),
            "prompt_tokens": self.prompt_tokens,
            "completion_tokens": self.completion_tokens,
        }


@dataclass(frozen=True)
class AIResponse:
    raw_text: str
    metadata: AIProviderMetadata
    extra: dict[str, Any] = field(default_factory=dict)


__all__ = ["AIProviderMetadata", "AIRequest", "AIResponse"]
