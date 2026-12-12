"""Dedicated text normalization service preserving original meaning and structure."""

import re


_TRAILING_SPACES_RE = re.compile(r"[ \t]+\n")
_MULTI_SPACE_RE = re.compile(r"[ \t]{2,}")
_EXCESS_NEWLINES_RE = re.compile(r"\n{3,}")
_CONTROL_CHARS_RE = re.compile(r"[\x00-\x08\x0b\x0e-\x1f\x7f]")


class TextNormalizer:
    """
    Normalizes extracted document text for reliable storage and accessible reading.

    Deliberately preserves paragraph boundaries, headings, punctuation, and
    meaning without rewriting or simplifying educational content.
    """

    def normalize(self, raw_text: str) -> str:
        if not raw_text:
            return ""

        text = raw_text.replace("\r\n", "\n").replace("\r", "\n")
        text = text.replace("\f", "\n\n")
        text = _CONTROL_CHARS_RE.sub("", text)

        normalized_lines: list[str] = []
        for line in text.split("\n"):
            cleaned_line = _MULTI_SPACE_RE.sub(" ", line.strip())
            normalized_lines.append(cleaned_line)

        joined = "\n".join(normalized_lines)
        joined = _TRAILING_SPACES_RE.sub("\n", joined)
        joined = _EXCESS_NEWLINES_RE.sub("\n\n", joined)
        return joined.strip()


__all__ = ["TextNormalizer"]
