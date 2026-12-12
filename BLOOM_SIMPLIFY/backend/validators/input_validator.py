"""Input validation for BLOOM_SIMPLIFY text and mode requests."""

from BLOOM_SIMPLIFY.backend.config import SimplifySettings, get_simplify_settings
from BLOOM_SIMPLIFY.backend.exceptions import (
    InvalidSimplificationInput,
    SimplificationInputTooLarge,
    UnsupportedSimplificationMode,
)
from BLOOM_SIMPLIFY.backend.types import SimplificationMode


def validate_simplification_input(
    *,
    source_text: str,
    mode: str,
    settings: SimplifySettings | None = None,
) -> tuple[str, SimplificationMode]:
    cfg = settings or get_simplify_settings()
    if source_text is None:
        raise InvalidSimplificationInput("Source text is required.")

    cleaned = source_text.replace("\r\n", "\n").replace("\r", "\n").strip()
    if len(cleaned) < cfg.min_input_chars:
        raise InvalidSimplificationInput(
            f"Source text must contain at least {cfg.min_input_chars} non-whitespace characters."
        )
    if len(cleaned) > cfg.max_input_chars:
        raise SimplificationInputTooLarge(
            f"Source text ({len(cleaned)} chars) exceeds maximum allowed {cfg.max_input_chars} characters."
        )

    try:
        validated_mode = SimplificationMode(mode.strip().lower())
    except ValueError as exc:
        raise UnsupportedSimplificationMode(
            "Simplification mode must be 'simple', 'very_simple', or 'balanced'."
        ) from exc

    return cleaned, validated_mode


__all__ = ["validate_simplification_input"]
