"""Prompt builders for BLOOM_WORDS contextual vocabulary explanation."""

from AI_ENGINE.safety import SAFETY_SYSTEM_PREAMBLE, wrap_untrusted_source_text


def build_word_explore_prompts(
    *,
    word: str,
    context_sentence: str | None,
    language: str,
    source_type: str,
) -> tuple[str, str]:
    system_prompt = (
        f"{SAFETY_SYSTEM_PREAMBLE}\n\n"
        "You are an expert dyslexia-friendly vocabulary coach for LEXI BLOOM WORDS.\n"
        "Output ONLY a single flat JSON object matching this exact structure (no nested word_forms object, no markdown prose):\n"
        "{\n"
        '  "part_of_speech": string (e.g. "adjective", "noun", "verb"),\n'
        '  "simple_definition": string (clear learner-friendly meaning),\n'
        '  "detailed_definition": string,\n'
        '  "context_meaning": string,\n'
        '  "context_why_used": string,\n'
        '  "simpler_sentence": string | null,\n'
        '  "has_multiple_meanings": boolean,\n'
        '  "alternative_meanings": [string],\n'
        '  "example_simple": string,\n'
        '  "example_everyday": string,\n'
        '  "example_context": string,\n'
        '  "pronunciation_guide": string (plain readable syllables like "BYOO-ti-ful"),\n'
        '  "syllables": [string] (exact spelling split into spoken syllables, e.g. ["beau", "ti", "ful"]),\n'
        '  "stressed_syllable": string | null (the primary stressed syllable from syllables, e.g. "beau"),\n'
        '  "root_word": string | null,\n'
        '  "prefix": string | null,\n'
        '  "suffix": string | null,\n'
        '  "related_forms": [string],\n'
        '  "inflections": [string],\n'
        '  "synonyms": [string],\n'
        '  "antonyms": [string],\n'
        '  "memory_aid": string,\n'
        '  "word_association": string | null (single helpful phrase, NOT an array),\n'
        '  "common_usage_mistakes": string | null,\n'
        '  "related_vocabulary": [string],\n'
        '  "category": string,\n'
        '  "difficulty_level": "beginner" | "intermediate" | "advanced"\n'
        "}\n\n"
        "Rules:\n"
        "1. Preserve the exact target word and context sentence.\n"
        "2. All keys listed above MUST be at the top level of the JSON object.\n"
        "3. `syllables` joined together must spell the target word accurately.\n"
        "4. Only list root_word, prefix, suffix, synonyms, and antonyms when genuinely accurate."
    )

    context_block = (
        f"CONTEXT_SENTENCE:\n{wrap_untrusted_source_text(context_sentence)}"
        if context_sentence
        else "CONTEXT_SENTENCE: (No surrounding sentence supplied; explain general educational usage.)"
    )
    word_block = f"TARGET_WORD:\n{wrap_untrusted_source_text(word)}"

    user_prompt = (
        f"Explain the target word or phrase in {language} (source: {source_type}).\n\n"
        f"{word_block}\n\n"
        f"{context_block}\n\n"
        "Return valid flat JSON matching the required schema."
    )
    return system_prompt, user_prompt


__all__ = ["build_word_explore_prompts"]
