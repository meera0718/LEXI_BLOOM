"""Safe rich-text sanitization and input validation for BLOOM_NOTES."""

from html import unescape
import re

from BLOOM_NOTES.backend.config import NotesSettings
from BLOOM_NOTES.backend.exceptions import InvalidNotesInput, NotesStructureError
from BLOOM_NOTES.backend.types import StructuredNoteAIOutput

_SCRIPT_STYLE_RE = re.compile(
    r"<\s*(script|style|iframe|object|embed|form)[^>]*>.*?<\s*/\s*\1\s*>",
    re.IGNORECASE | re.DOTALL,
)
_SELF_CLOSING_DANGEROUS_RE = re.compile(
    r"<\s*(script|iframe|object|embed|meta|link)[^>]*/?\s*>",
    re.IGNORECASE,
)
_EVENT_ATTR_RE = re.compile(
    r"\s+on[a-z]+\s*=\s*(?:\"[^\"]*\"|'[^']*'|[^\s>]+)",
    re.IGNORECASE,
)
_JS_URI_RE = re.compile(
    r"(href|src)\s*=\s*(['\"])\s*(?:javascript|data|vbscript):[^'\"]*\2",
    re.IGNORECASE,
)
_TAG_STRIP_RE = re.compile(r"<[^>]+>")
_MULTI_SPACE_RE = re.compile(r"\s+")


def sanitize_rich_html(html_text: str) -> str:
    """Strip unsafe script/event/URI vectors while preserving educational formatting."""
    if not html_text:
        return ""
    cleaned = _SCRIPT_STYLE_RE.sub("", html_text)
    cleaned = _SELF_CLOSING_DANGEROUS_RE.sub("", cleaned)
    cleaned = _EVENT_ATTR_RE.sub("", cleaned)
    cleaned = _JS_URI_RE.sub(r'\1="#"', cleaned)
    return cleaned


def html_to_plain_text(html_text: str) -> str:
    """Convert rich HTML into readable plain text with paragraph breaks."""
    with_breaks = re.sub(
        r"<\s*/?\s*(p|h[1-6]|li|blockquote|pre|tr|br|div)\b[^>]*>",
        "\n",
        html_text or "",
        flags=re.IGNORECASE,
    )
    stripped = _TAG_STRIP_RE.sub("", with_breaks)
    lines = [line.strip() for line in unescape(stripped).splitlines()]
    return "\n".join(line for line in lines if line)


def validate_note_content(
    *,
    title: str,
    content: str,
    settings: NotesSettings,
) -> tuple[str, str]:
    cleaned_title = _MULTI_SPACE_RE.sub(" ", (title or "").strip())
    if not cleaned_title:
        raise InvalidNotesInput("Note title is required.")
    if len(cleaned_title) > settings.max_title_chars:
        raise InvalidNotesInput(
            f"Note title must be at most {settings.max_title_chars} characters."
        )
    if len(content or "") > settings.max_content_chars:
        raise InvalidNotesInput(
            f"Note content exceeds maximum allowed length of {settings.max_content_chars} characters."
        )
    return cleaned_title, sanitize_rich_html(content or "")


def validate_generation_source_text(
    *,
    source_text: str,
    settings: NotesSettings,
) -> str:
    cleaned = (source_text or "").strip()
    if len(cleaned) < 20:
        raise InvalidNotesInput(
            "Provide at least 20 characters of source content to generate study notes."
        )
    if len(cleaned) > settings.max_ai_input_chars:
        raise InvalidNotesInput(
            f"Source content exceeds {settings.max_ai_input_chars} characters."
        )
    return cleaned


def validate_generated_note_output(output: StructuredNoteAIOutput) -> str:
    sanitized_html = sanitize_rich_html(output.content_html)
    plain = html_to_plain_text(sanitized_html)
    if len(plain.strip()) < 15:
        raise NotesStructureError("Generated notes content is too short or empty.")
    return sanitized_html


__all__ = [
    "html_to_plain_text",
    "sanitize_rich_html",
    "validate_generated_note_output",
    "validate_generation_source_text",
    "validate_note_content",
]
