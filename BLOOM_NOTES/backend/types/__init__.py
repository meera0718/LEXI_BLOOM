"""Domain enums and AI structured schemas for BLOOM_NOTES."""

from enum import StrEnum

from pydantic import BaseModel, Field


class NoteContentFormat(StrEnum):
    HTML = "html"
    MARKDOWN = "markdown"
    PLAIN_TEXT = "plain_text"


class NoteTemplateType(StrEnum):
    GENERAL = "general"
    CORNELL = "cornell"
    CHAPTER = "chapter"
    LECTURE = "lecture"
    CONCEPT = "concept"
    REVISION = "revision"
    QA = "qa"
    VOCABULARY = "vocabulary"
    SUMMARY = "summary"
    STEP_BY_STEP = "step_by_step"


class NoteGenerationMode(StrEnum):
    QUICK = "quick"
    DETAILED = "detailed"
    REVISION = "revision"
    CORNELL = "cornell"
    QUESTION_BASED = "question_based"
    STEP_BY_STEP = "step_by_step"
    VISUAL_STRUCTURE = "visual_structure"


class NoteDetailLevel(StrEnum):
    BRIEF = "brief"
    STANDARD = "standard"
    COMPREHENSIVE = "comprehensive"


class NoteAnnotationType(StrEnum):
    HIGHLIGHT = "highlight"
    COMMENT = "comment"
    QUESTION = "question"
    IMPORTANT = "important"
    BOOKMARK = "bookmark"


class NoteExportFormat(StrEnum):
    PDF = "pdf"
    DOCX = "docx"
    MARKDOWN = "markdown"
    TXT = "txt"


class NoteSourceType(StrEnum):
    MANUAL = "manual"
    READER_DOCUMENT = "reader_document"
    READER_PAGE = "reader_page"
    SIMPLIFY_RESULT = "simplify_result"
    NOTE = "note"
    TEXT = "text"


class StructuredNoteAIOutput(BaseModel):
    """Structured AI response for generated study notes."""

    title: str = Field(..., min_length=1, max_length=255)
    description: str | None = Field(default=None, max_length=500)
    content_html: str = Field(..., min_length=10, max_length=120000)
    key_points: list[str] = Field(default_factory=list, max_length=15)
    vocabulary_explanations: list[str] = Field(default_factory=list, max_length=15)
    warnings: list[str] = Field(default_factory=list)


__all__ = [
    "NoteAnnotationType",
    "NoteContentFormat",
    "NoteDetailLevel",
    "NoteExportFormat",
    "NoteGenerationMode",
    "NoteSourceType",
    "NoteTemplateType",
    "StructuredNoteAIOutput",
]
