"""Result validation service enforcing meaning-preservation and non-secret metadata."""

from typing import Any

from BLOOM_SIMPLIFY.backend.types import StructuredSimplificationAIOutput
from BLOOM_SIMPLIFY.backend.validators import validate_and_enrich_output


class ResultValidationService:
    def validate(
        self,
        *,
        original_text: str,
        ai_output: StructuredSimplificationAIOutput,
        provider_metadata: dict[str, Any],
    ) -> tuple[StructuredSimplificationAIOutput, dict[str, Any]]:
        return validate_and_enrich_output(
            original_text=original_text,
            ai_output=ai_output,
            raw_metadata=provider_metadata,
        )


__all__ = ["ResultValidationService"]
