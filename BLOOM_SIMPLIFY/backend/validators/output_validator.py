"""Output validation and secret-scrubbing for BLOOM_SIMPLIFY."""

from typing import Any

from BLOOM_SIMPLIFY.backend.exceptions import SimplificationValidationFailed
from BLOOM_SIMPLIFY.backend.processors import check_meaning_preservation_warnings
from BLOOM_SIMPLIFY.backend.types import StructuredSimplificationAIOutput


def validate_and_enrich_output(
    *,
    original_text: str,
    ai_output: StructuredSimplificationAIOutput,
    raw_metadata: dict[str, Any],
) -> tuple[StructuredSimplificationAIOutput, dict[str, Any]]:
    simplified = ai_output.simplified_text.strip()
    if not simplified:
        raise SimplificationValidationFailed(
            "AI output did not produce any simplified text."
        )

    preservation_warnings = check_meaning_preservation_warnings(
        original_text=original_text,
        simplified_text=simplified,
    )
    combined_warnings = list(
        dict.fromkeys([*ai_output.warnings, *preservation_warnings])
    )
    enriched = StructuredSimplificationAIOutput(
        simplified_text=simplified,
        key_concepts=[c.strip() for c in ai_output.key_concepts if c.strip()],
        difficult_terms=ai_output.difficult_terms,
        explanation_notes=ai_output.explanation_notes,
        warnings=combined_warnings,
    )
    # Only persist safe non-secret metadata fields
    safe_meta = {
        k: raw_metadata.get(k)
        for k in ("provider", "model", "latency_ms", "prompt_tokens", "completion_tokens")
        if k in raw_metadata
    }
    return enriched, safe_meta


__all__ = ["validate_and_enrich_output"]
