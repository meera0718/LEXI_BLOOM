"""AI orchestration wrapper delegating to shared AI_ENGINE."""

from AI_ENGINE.adapters import create_ai_provider
from AI_ENGINE.configuration import AISettings, get_ai_settings
from AI_ENGINE.orchestration import AIOrchestrator
from AI_ENGINE.providers import BaseAIProvider
from AI_ENGINE.types import AIProviderMetadata, AIRequest
from BLOOM_SIMPLIFY.backend.types import StructuredSimplificationAIOutput


class SimplifyAIOrchestrationService:
    def __init__(
        self,
        *,
        provider: BaseAIProvider | None = None,
        ai_settings: AISettings | None = None,
    ) -> None:
        cfg = ai_settings or get_ai_settings()
        active_provider = provider or create_ai_provider(cfg)
        self._settings = cfg
        self._orchestrator = AIOrchestrator(provider=active_provider, settings=cfg)

    def simplify(
        self, *, system_prompt: str, user_prompt: str
    ) -> tuple[StructuredSimplificationAIOutput, AIProviderMetadata]:
        request = AIRequest(
            system_prompt=system_prompt,
            user_prompt=user_prompt,
            temperature=0.2,
            max_output_tokens=self._settings.ai_max_output_tokens,
            json_mode=True,
        )
        return self._orchestrator.run_structured(
            request=request,
            schema=StructuredSimplificationAIOutput,
        )


__all__ = ["SimplifyAIOrchestrationService"]
