"""Source text and mode validation service for BLOOM_SIMPLIFY."""

from BLOOM_SIMPLIFY.backend.config import SimplifySettings, get_simplify_settings
from BLOOM_SIMPLIFY.backend.types import SimplificationMode
from BLOOM_SIMPLIFY.backend.validators import validate_simplification_input


class SourceTextValidationService:
    def __init__(self, settings: SimplifySettings | None = None) -> None:
        self._settings = settings or get_simplify_settings()

    def validate(
        self, *, source_text: str, mode: str
    ) -> tuple[str, SimplificationMode]:
        return validate_simplification_input(
            source_text=source_text,
            mode=mode,
            settings=self._settings,
        )


__all__ = ["SourceTextValidationService"]
