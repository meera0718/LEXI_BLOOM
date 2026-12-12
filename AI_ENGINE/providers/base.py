"""Abstract base interface for server-side AI providers."""

from abc import ABC, abstractmethod

from AI_ENGINE.types import AIRequest, AIResponse


class BaseAIProvider(ABC):
    """Provider-independent contract implemented by all LLM adapters."""

    provider_name: str

    @abstractmethod
    def is_configured(self) -> bool:
        """Return True if required provider configuration and credentials are present."""

    @abstractmethod
    def generate(self, request: AIRequest) -> AIResponse:
        """Execute a synchronous server-side completion request."""


__all__ = ["BaseAIProvider"]
