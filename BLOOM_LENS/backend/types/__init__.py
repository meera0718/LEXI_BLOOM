"""Domain enums, presets, and structured schemas for BLOOM_LENS."""

from enum import StrEnum
from typing import Any

from pydantic import BaseModel, Field, model_validator


class LensSourceType(StrEnum):
    READER_DOCUMENT = "reader_document"
    READER_PAGE = "reader_page"
    SELECTED_TEXT = "selected_text"
    WEBPAGE_TEXT = "webpage_text"
    SIMPLIFY_RESULT = "simplify_result"
    NOTE = "note"
    VOCABULARY_ENTRY = "vocabulary_entry"
    TEXT = "text"


class LensTransformationType(StrEnum):
    ACCESSIBLE_READING = "accessible_reading"
    SIMPLIFIED_EXPLANATION = "simplified_explanation"
    VERY_SIMPLE_EXPLANATION = "very_simple_explanation"
    DETAILED_EXPLANATION = "detailed_explanation"
    TEXT_TO_SPEECH = "text_to_speech"
    VISUAL_MIND_MAP = "visual_mind_map"
    CONCEPT_MAP = "concept_map"
    FLOWCHART = "flowchart"
    VISUAL_SUMMARY = "visual_summary"
    QUIZ = "quiz"
    VOCABULARY_EXTRACTION = "vocabulary_extraction"
    VOCABULARY_EXPLANATIONS = "vocabulary_explanations"
    FLASHCARDS = "flashcards"
    STRUCTURED_STUDY_NOTES = "structured_study_notes"
    REVISION_NOTES = "revision_notes"
    QA_NOTES = "qa_notes"
    LEARNING_SUMMARY = "learning_summary"
    KEY_CONCEPTS = "key_concepts"
    STEP_BY_STEP_EXPLANATION = "step_by_step_explanation"


class LensPresetType(StrEnum):
    QUICK_UNDERSTANDING = "quick_understanding"
    COMPLETE_LEARNING_PACK = "complete_learning_pack"
    EXAM_PREPARATION = "exam_preparation"
    VISUAL_LEARNING = "visual_learning"
    READING_SUPPORT = "reading_support"
    CUSTOM = "custom"


class LensJobStatus(StrEnum):
    PENDING = "pending"
    RUNNING = "running"
    PARTIAL_SUCCESS = "partial_success"
    COMPLETED = "completed"
    FAILED = "failed"
    CANCELLED = "cancelled"


class LensRunStatus(StrEnum):
    PENDING = "pending"
    RUNNING = "running"
    COMPLETED = "completed"
    FAILED = "failed"
    CANCELLED = "cancelled"


class LensExportFormat(StrEnum):
    PDF = "pdf"
    DOCX = "docx"
    MARKDOWN = "markdown"
    TXT = "txt"
    JSON = "json"


LENS_PRESETS: dict[str, dict[str, object]] = {
    LensPresetType.QUICK_UNDERSTANDING.value: {
        "id": LensPresetType.QUICK_UNDERSTANDING.value,
        "name": "Quick Understanding",
        "description": "Simplified explanation, key concepts, and short summary for fast comprehension.",
        "transformations": [
            LensTransformationType.SIMPLIFIED_EXPLANATION.value,
            LensTransformationType.KEY_CONCEPTS.value,
            LensTransformationType.LEARNING_SUMMARY.value,
        ],
    },
    LensPresetType.COMPLETE_LEARNING_PACK.value: {
        "id": LensPresetType.COMPLETE_LEARNING_PACK.value,
        "name": "Complete Learning Pack",
        "description": "Simplified & detailed explanations, mind map, quiz, vocabulary, and study notes.",
        "transformations": [
            LensTransformationType.SIMPLIFIED_EXPLANATION.value,
            LensTransformationType.DETAILED_EXPLANATION.value,
            LensTransformationType.VISUAL_MIND_MAP.value,
            LensTransformationType.QUIZ.value,
            LensTransformationType.VOCABULARY_EXPLANATIONS.value,
            LensTransformationType.STRUCTURED_STUDY_NOTES.value,
        ],
    },
    LensPresetType.EXAM_PREPARATION.value: {
        "id": LensPresetType.EXAM_PREPARATION.value,
        "name": "Exam Preparation",
        "description": "Revision notes, quiz, vocabulary explanations, flashcards, and key concepts.",
        "transformations": [
            LensTransformationType.REVISION_NOTES.value,
            LensTransformationType.QUIZ.value,
            LensTransformationType.KEY_CONCEPTS.value,
            LensTransformationType.VOCABULARY_EXPLANATIONS.value,
            LensTransformationType.FLASHCARDS.value,
        ],
    },
    LensPresetType.VISUAL_LEARNING.value: {
        "id": LensPresetType.VISUAL_LEARNING.value,
        "name": "Visual Learning",
        "description": "Mind map, concept map, flowchart, and structured visual summary.",
        "transformations": [
            LensTransformationType.VISUAL_MIND_MAP.value,
            LensTransformationType.CONCEPT_MAP.value,
            LensTransformationType.FLOWCHART.value,
            LensTransformationType.VISUAL_SUMMARY.value,
        ],
    },
    LensPresetType.READING_SUPPORT.value: {
        "id": LensPresetType.READING_SUPPORT.value,
        "name": "Reading Support",
        "description": "Accessible text preparation, simplified explanation, and BLOOM VOICE session.",
        "transformations": [
            LensTransformationType.ACCESSIBLE_READING.value,
            LensTransformationType.SIMPLIFIED_EXPLANATION.value,
            LensTransformationType.TEXT_TO_SPEECH.value,
        ],
    },
}


class StructuredLensVocabularyCandidate(BaseModel):
    word: str = Field(..., min_length=2, max_length=80)
    context_sentence: str = Field(..., min_length=3, max_length=600)


class StructuredLensVocabularyList(BaseModel):
    terms: list[StructuredLensVocabularyCandidate] = Field(..., min_length=1, max_length=10)

    @model_validator(mode="before")
    @classmethod
    def _normalize_vocab_payload(cls, data: Any) -> Any:
        if isinstance(data, list):
            data = {"terms": data}
        if not isinstance(data, dict):
            return data
        terms_raw = (
            data.get("terms")
            or data.get("vocabulary")
            or data.get("words")
            or data.get("items")
        )
        if isinstance(terms_raw, list):
            normalized: list[dict[str, str]] = []
            for item in terms_raw:
                if isinstance(item, str) and len(item.strip()) >= 2:
                    normalized.append(
                        {"word": item.strip()[:80], "context_sentence": item.strip()}
                    )
                elif isinstance(item, dict):
                    word = str(
                        item.get("word") or item.get("term") or item.get("name") or ""
                    ).strip()
                    ctx = str(
                        item.get("context_sentence")
                        or item.get("context")
                        or item.get("sentence")
                        or item.get("example")
                        or word
                    ).strip()
                    if len(word) >= 2:
                        if len(ctx) < 3:
                            ctx = f"Term in source: {word}"
                        normalized.append(
                            {"word": word[:80], "context_sentence": ctx[:600]}
                        )
            data = {**data, "terms": normalized}
        return data


class StructuredLensChunkSummary(BaseModel):
    summary: str = Field(..., min_length=10)
    key_points: list[str] = Field(default_factory=list)
    page_references: list[str] = Field(default_factory=list)


__all__ = [
    "LENS_PRESETS",
    "LensExportFormat",
    "LensJobStatus",
    "LensPresetType",
    "LensRunStatus",
    "LensSourceType",
    "LensTransformationType",
    "StructuredLensChunkSummary",
    "StructuredLensVocabularyCandidate",
    "StructuredLensVocabularyList",
]
