"""Domain enums and AI structured output schemas for BLOOM_WORDS."""

from enum import Enum
from typing import Any

from pydantic import BaseModel, Field, model_validator


class VocabularySourceType(str, Enum):
    MANUAL = "manual"
    READER_DOCUMENT = "reader_document"
    SIMPLIFY_RESULT = "simplify_result"
    QUIZ = "quiz"


class VocabularyReviewStatus(str, Enum):
    NEW = "new"
    LEARNING = "learning"
    NEEDS_PRACTICE = "needs_practice"
    REVISIT = "revisit"
    KNOWN = "known"
    MASTERED = "mastered"


class FlashcardReviewOutcome(str, Enum):
    KNOWN = "known"
    NEEDS_PRACTICE = "needs_practice"


def _coerce_str_list(val: Any, limit: int) -> list[str]:
    if not isinstance(val, list):
        return []
    cleaned = [str(item).strip() for item in val if str(item).strip()]
    return cleaned[:limit]


def _coerce_opt_str(val: Any) -> str | None:
    if val is None:
        return None
    if isinstance(val, list):
        joined = ", ".join(str(v).strip() for v in val if str(v).strip())
        return joined or None
    text = str(val).strip()
    return text or None


class StructuredWordExploreAIOutput(BaseModel):
    """Structured AI response for contextual word explanation."""

    part_of_speech: str = Field(default="word", min_length=1, max_length=60)
    simple_definition: str = Field(min_length=3, max_length=600)
    detailed_definition: str = Field(min_length=3, max_length=1500)
    context_meaning: str = Field(min_length=3, max_length=800)
    context_why_used: str = Field(min_length=3, max_length=800)
    simpler_sentence: str | None = Field(default=None, max_length=1000)
    has_multiple_meanings: bool = False
    alternative_meanings: list[str] = Field(default_factory=list, max_length=6)
    example_simple: str = Field(min_length=3, max_length=500)
    example_everyday: str = Field(min_length=3, max_length=500)
    example_context: str = Field(min_length=3, max_length=600)
    pronunciation_guide: str = Field(default="", max_length=160)
    syllables: list[str] = Field(default_factory=list, max_length=16)
    stressed_syllable: str | None = Field(default=None, max_length=60)
    root_word: str | None = Field(default=None, max_length=80)
    prefix: str | None = Field(default=None, max_length=60)
    suffix: str | None = Field(default=None, max_length=60)
    related_forms: list[str] = Field(default_factory=list, max_length=8)
    inflections: list[str] = Field(default_factory=list, max_length=8)
    synonyms: list[str] = Field(default_factory=list, max_length=8)
    antonyms: list[str] = Field(default_factory=list, max_length=8)
    memory_aid: str = Field(default="Break the word into clear sound parts.", min_length=3, max_length=600)
    word_association: str | None = Field(default=None, max_length=400)
    common_usage_mistakes: str | None = Field(default=None, max_length=500)
    related_vocabulary: list[str] = Field(default_factory=list, max_length=8)
    category: str = Field(default="general", min_length=2, max_length=60)
    difficulty_level: str = Field(default="intermediate", min_length=2, max_length=32)

    @model_validator(mode="before")
    @classmethod
    def _normalize_ai_payload(cls, data: Any) -> Any:
        if not isinstance(data, dict):
            return data

        normalized = dict(data)

        # Unpack nested word_forms object if model grouped morphological fields
        word_forms = normalized.pop("word_forms", None)
        if isinstance(word_forms, dict):
            for key in (
                "root_word",
                "prefix",
                "suffix",
                "related_forms",
                "inflections",
                "synonyms",
                "antonyms",
            ):
                if normalized.get(key) in (None, "", []):
                    if key in word_forms:
                        normalized[key] = word_forms[key]

        # Ensure simple_definition / examples / meaning stay coherent without hiding empty garbage
        simple_def = _coerce_opt_str(normalized.get("simple_definition"))
        if simple_def:
            normalized["simple_definition"] = simple_def[:600]
            if not _coerce_opt_str(normalized.get("detailed_definition")):
                normalized["detailed_definition"] = simple_def[:1500]
            if not _coerce_opt_str(normalized.get("context_meaning")):
                normalized["context_meaning"] = simple_def[:800]

        ctx_meaning = _coerce_opt_str(normalized.get("context_meaning"))
        if ctx_meaning and not _coerce_opt_str(normalized.get("context_why_used")):
            normalized["context_why_used"] = ctx_meaning[:800]

        ex_simple = _coerce_opt_str(normalized.get("example_simple"))
        if ex_simple:
            if not _coerce_opt_str(normalized.get("example_everyday")):
                normalized["example_everyday"] = ex_simple
            if not _coerce_opt_str(normalized.get("example_context")):
                normalized["example_context"] = ex_simple

        if not _coerce_opt_str(normalized.get("part_of_speech")):
            normalized["part_of_speech"] = "word"

        if not _coerce_opt_str(normalized.get("memory_aid")):
            normalized["memory_aid"] = "Break the word into its sound beats and picture an example."

        if _coerce_opt_str(normalized.get("pronunciation_guide")) is None:
            normalized["pronunciation_guide"] = ""

        for opt_field in (
            "simpler_sentence",
            "stressed_syllable",
            "root_word",
            "prefix",
            "suffix",
            "word_association",
            "common_usage_mistakes",
        ):
            if opt_field in normalized:
                normalized[opt_field] = _coerce_opt_str(normalized[opt_field])

        for list_field, limit in (
            ("alternative_meanings", 6),
            ("syllables", 16),
            ("related_forms", 8),
            ("inflections", 8),
            ("synonyms", 8),
            ("antonyms", 8),
            ("related_vocabulary", 8),
        ):
            normalized[list_field] = _coerce_str_list(normalized.get(list_field), limit)

        diff = (_coerce_opt_str(normalized.get("difficulty_level")) or "intermediate").lower()
        normalized["difficulty_level"] = diff[:32]
        cat = _coerce_opt_str(normalized.get("category")) or "general"
        normalized["category"] = cat[:60]

        return normalized


__all__ = [
    "FlashcardReviewOutcome",
    "StructuredWordExploreAIOutput",
    "VocabularyReviewStatus",
    "VocabularySourceType",
]
