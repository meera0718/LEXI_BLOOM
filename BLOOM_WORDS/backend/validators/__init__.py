"""Validation helpers for BLOOM_WORDS inputs and AI outputs."""

import hashlib
import re

from BLOOM_WORDS.backend.config import WordsSettings
from BLOOM_WORDS.backend.exceptions import InvalidWordInput, WordStructureError
from BLOOM_WORDS.backend.types import StructuredWordExploreAIOutput

_MULTI_SPACE_RE = re.compile(r"\s+")


def normalize_word(word: str) -> str:
    cleaned = _MULTI_SPACE_RE.sub(" ", (word or "").strip())
    return cleaned.lower()


def compute_context_hash(context_sentence: str | None) -> str:
    normalized = _MULTI_SPACE_RE.sub(" ", (context_sentence or "").strip().lower())
    return hashlib.sha256(normalized.encode("utf-8")).hexdigest()[:16]


def validate_word_explore_input(
    *,
    word: str,
    context_sentence: str | None,
    settings: WordsSettings,
) -> tuple[str, str | None]:
    cleaned_word = _MULTI_SPACE_RE.sub(" ", (word or "").strip())
    if not cleaned_word:
        raise InvalidWordInput("Please enter a word or short phrase to explore.")
    if len(cleaned_word) > settings.max_word_chars:
        raise InvalidWordInput(
            f"Word or phrase must be at most {settings.max_word_chars} characters."
        )
    if not any(ch.isalpha() for ch in cleaned_word):
        raise InvalidWordInput("Input must contain at least one alphabetic character.")

    cleaned_context: str | None = None
    if context_sentence is not None and context_sentence.strip():
        cleaned_context = _MULTI_SPACE_RE.sub(" ", context_sentence.strip())
        if len(cleaned_context) > settings.max_context_chars:
            raise InvalidWordInput(
                f"Context sentence must be at most {settings.max_context_chars} characters."
            )

    return cleaned_word, cleaned_context


def validate_explored_word_output(
    *,
    output: StructuredWordExploreAIOutput,
) -> None:
    if not output.simple_definition.strip():
        raise WordStructureError("Simple definition must not be empty.")
    if not output.context_meaning.strip():
        raise WordStructureError("Contextual meaning must not be empty.")
    if not output.example_simple.strip() or not output.example_context.strip():
        raise WordStructureError("Example sentences must not be empty.")


__all__ = [
    "compute_context_hash",
    "normalize_word",
    "validate_explored_word_output",
    "validate_word_explore_input",
]
