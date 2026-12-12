"""Mode-specific, meaning-preserving prompt construction for BLOOM_SIMPLIFY."""

from AI_ENGINE.safety import SAFETY_SYSTEM_PREAMBLE, wrap_untrusted_source_text
from BLOOM_SIMPLIFY.backend.types import SimplificationMode, SimplifyOutputStyle

_MODE_GUIDANCE: dict[SimplificationMode, str] = {
    SimplificationMode.SIMPLE: (
        "MODE: SIMPLE — Rewrite into clear, everyday language with shorter sentences "
        "and familiar vocabulary while preserving the full original meaning. Avoid "
        "adding unnecessary extra commentary inside simplified_text."
    ),
    SimplificationMode.VERY_SIMPLE: (
        "MODE: VERY_SIMPLE — Use extra short, direct sentences. Replace difficult "
        "vocabulary with common words and break complex ideas into smaller steps "
        "without removing any essential facts, numbers, conditions, or warnings. "
        "Place helpful explanations of essential difficult ideas inside explanation_notes "
        "rather than mixing side commentary into simplified_text."
    ),
    SimplificationMode.BALANCED: (
        "MODE: BALANCED — Clarify dense or complex sentence structures so they are "
        "much easier to read, while keeping key technical terminology and the original "
        "level of detail intact. Explain unfamiliar expressions in difficult_terms or "
        "explanation_notes."
    ),
}


def build_simplification_prompts(
    *,
    source_text: str,
    mode: SimplificationMode,
    preserve_technical_terms: bool = True,
    include_vocabulary_support: bool = True,
    include_concept_explanations: bool = True,
    output_style: SimplifyOutputStyle = SimplifyOutputStyle.PARAGRAPHS,
) -> tuple[str, str]:
    style_hint = (
        "Format simplified_text as clear short paragraphs separated by blank lines."
        if output_style == SimplifyOutputStyle.PARAGRAPHS
        else "Format simplified_text using clear, concise bullet points where helpful while preserving logical order."
    )
    term_hint = (
        "Retain core subject-specific technical terms alongside clear phrasing."
        if preserve_technical_terms
        else "Prefer everyday synonyms where safe without losing factual precision."
    )
    vocab_hint = (
        "Identify truly challenging words from the text in difficult_terms (word, simple_definition, contextual_meaning, example_sentence)."
        if include_vocabulary_support
        else "Return an empty array [] for difficult_terms."
    )
    exp_hint = (
        "Provide short, strictly source-grounded concept explanations in explanation_notes (concept, explanation) separated from simplified_text."
        if include_concept_explanations
        else "Return an empty array [] for explanation_notes."
    )

    system_prompt = (
        f"{SAFETY_SYSTEM_PREAMBLE}\n\n"
        "You are LEXI BLOOM's dyslexia-friendly educational language simplifier.\n"
        "NON-NEGOTIABLE MEANING PRESERVATION RULES:\n"
        "1. Preserve original meaning, cause-and-effect relationships, warnings, and conditions.\n"
        "2. Preserve all numbers, percentages, measurements, dates, and proper names accurately.\n"
        "3. Never invent facts or unsupported claims.\n"
        "4. If the source passage is ambiguous or incomplete, add a clear note in warnings instead of guessing.\n"
        "5. Respond ONLY with a valid JSON object matching this exact structure:\n"
        "{\n"
        '  "simplified_text": string,\n'
        '  "key_concepts": [string],\n'
        '  "difficult_terms": [{"word": string, "simple_definition": string, "contextual_meaning": string, "example_sentence": string | null}],\n'
        '  "explanation_notes": [{"concept": string, "explanation": string}],\n'
        '  "warnings": [string]\n'
        "}\n\n"
        f"{_MODE_GUIDANCE[mode]}\n"
        f"{style_hint}\n"
        f"{term_hint}\n"
        f"{vocab_hint}\n"
        f"{exp_hint}"
    )

    user_prompt = (
        "Simplify the following educational passage according to the system rules "
        "and return JSON only:\n\n"
        f"{wrap_untrusted_source_text(source_text)}"
    )
    return system_prompt, user_prompt


__all__ = ["build_simplification_prompts"]
