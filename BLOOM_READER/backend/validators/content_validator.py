"""Validation for reading preferences and extracted content bounds."""

from typing import Any

from BLOOM_READER.backend.exceptions import InvalidReadingPreference
from SHARED.preference_schemas import (
    AllowedFocusMode,
    AllowedFontFamily,
    AllowedTextAlignment,
    HEX_COLOR_PATTERN,
    READING_PREFERENCE_LIMITS,
)


def validate_reading_preference_values(payload: dict[str, Any]) -> None:
    """Validate preference fields against strict allowlists and numeric ranges (anti-CSS/script injection)."""
    if "preferred_font_family" in payload:
        allowed_fonts = {f.value for f in AllowedFontFamily}
        if payload["preferred_font_family"] not in allowed_fonts:
            raise InvalidReadingPreference(
                f"Unsupported font family. Allowed: {sorted(allowed_fonts)}"
            )

    if "text_alignment" in payload:
        allowed_align = {a.value for a in AllowedTextAlignment}
        if payload["text_alignment"] not in allowed_align:
            raise InvalidReadingPreference(
                f"Unsupported text alignment. Allowed: {sorted(allowed_align)}"
            )

    if "reading_focus_mode" in payload:
        allowed_modes = {m.value for m in AllowedFocusMode}
        if payload["reading_focus_mode"] not in allowed_modes:
            raise InvalidReadingPreference(
                f"Unsupported reading focus mode. Allowed: {sorted(allowed_modes)}"
            )

    for color_field in ("text_color", "background_color"):
        if color_field in payload:
            val = payload[color_field]
            if not isinstance(val, str) or not HEX_COLOR_PATTERN.match(val):
                raise InvalidReadingPreference(
                    f"'{color_field}' must be a valid 6-digit hex color (e.g. #1F2937)."
                )

    for num_field, (low, high) in READING_PREFERENCE_LIMITS.items():
        if num_field in payload:
            val = payload[num_field]
            if isinstance(val, bool) or not isinstance(val, (int, float)):
                raise InvalidReadingPreference(f"'{num_field}' must be numeric.")
            if val < low or val > high:
                raise InvalidReadingPreference(
                    f"'{num_field}' must be between {low} and {high}."
                )


__all__ = ["validate_reading_preference_values"]
