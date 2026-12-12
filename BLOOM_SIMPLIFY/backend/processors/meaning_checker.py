"""Deterministic meaning-preservation heuristics for simplified outputs."""

import re

_NUMBER_TOKEN_RE = re.compile(r"\b\d+(?:[.,]\d+)?%?\b")


def check_meaning_preservation_warnings(
    *, original_text: str, simplified_text: str
) -> list[str]:
    """
    Compare numerical values, percentages, and years between source and simplified text.
    Flags missing numeric tokens as warnings rather than silently ignoring omissions.
    """
    warnings: list[str] = []
    source_numbers = set(_NUMBER_TOKEN_RE.findall(original_text))
    if source_numbers:
        simplified_numbers = set(_NUMBER_TOKEN_RE.findall(simplified_text))
        missing = sorted(source_numbers - simplified_numbers)
        if missing:
            sample = ", ".join(missing[:5])
            warnings.append(
                f"Review numeric accuracy: source value(s) [{sample}] were not matched verbatim in the simplified text."
            )
    return warnings


__all__ = ["check_meaning_preservation_warnings"]
