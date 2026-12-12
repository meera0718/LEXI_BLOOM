"""Canonical accessibility and reading preference contracts and bounds."""

from enum import StrEnum
import re


class AllowedFontFamily(StrEnum):
    OPEN_DYSLEXIC = "OpenDyslexic"
    ATKINSON_HYPERLEGIBLE = "Atkinson Hyperlegible"
    LEXEND = "Lexend"
    ARIAL = "Arial"
    VERDANA = "Verdana"
    SANS_SERIF = "sans-serif"


class AllowedTextAlignment(StrEnum):
    LEFT = "left"
    JUSTIFY = "justify"
    CENTER = "center"
    RIGHT = "right"


class AllowedFocusMode(StrEnum):
    NONE = "none"
    LINE = "line"
    PARAGRAPH = "paragraph"


HEX_COLOR_PATTERN = re.compile(r"^#[0-9A-Fa-f]{6}$")

READING_PREFERENCE_LIMITS = {
    "font_size": (12, 48),
    "font_weight": (300, 800),
    "line_spacing": (1.0, 3.0),
    "letter_spacing": (-0.05, 0.5),
    "word_spacing": (0.0, 1.0),
    "paragraph_width": (40, 120),
}

DEFAULT_READING_PREFERENCES = {
    "preferred_font_family": AllowedFontFamily.ATKINSON_HYPERLEGIBLE.value,
    "font_size": 18,
    "font_weight": 400,
    "line_spacing": 1.6,
    "letter_spacing": 0.04,
    "word_spacing": 0.12,
    "text_alignment": AllowedTextAlignment.LEFT.value,
    "paragraph_width": 70,
    "text_color": "#1F2937",
    "background_color": "#FDF8EE",
    "reading_ruler_enabled": False,
    "reading_focus_mode": AllowedFocusMode.NONE.value,
    "keyword_highlighting_enabled": False,
}

__all__ = [
    "AllowedFocusMode",
    "AllowedFontFamily",
    "AllowedTextAlignment",
    "DEFAULT_READING_PREFERENCES",
    "HEX_COLOR_PATTERN",
    "READING_PREFERENCE_LIMITS",
]
