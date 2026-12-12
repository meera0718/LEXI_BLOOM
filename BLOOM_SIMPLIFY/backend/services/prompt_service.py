"""Prompt construction service for BLOOM_SIMPLIFY."""

from BLOOM_SIMPLIFY.backend.models import SimplificationPreference
from BLOOM_SIMPLIFY.backend.prompts import build_simplification_prompts
from BLOOM_SIMPLIFY.backend.types import SimplificationMode, SimplifyOutputStyle


class PromptConstructionService:
    def build(
        self,
        *,
        source_text: str,
        mode: SimplificationMode,
        preferences: SimplificationPreference | None = None,
    ) -> tuple[str, str]:
        if preferences is None:
            return build_simplification_prompts(source_text=source_text, mode=mode)
        return build_simplification_prompts(
            source_text=source_text,
            mode=mode,
            preserve_technical_terms=preferences.preserve_technical_terms,
            include_vocabulary_support=preferences.include_vocabulary_support,
            include_concept_explanations=preferences.include_concept_explanations,
            output_style=SimplifyOutputStyle(preferences.preferred_output_style),
        )


__all__ = ["PromptConstructionService"]
