"""Input validation for BLOOM_LENS source texts and transformations."""

import re

from BLOOM_LENS.backend.config import LensSettings
from BLOOM_LENS.backend.exceptions import InvalidLensInput
from BLOOM_LENS.backend.types import LensSourceType, LensTransformationType

_BARE_URL_RE = re.compile(r"^https?://\S+$", re.IGNORECASE)


def validate_lens_source_text(
    *,
    source_text: str,
    settings: LensSettings,
    source_type: LensSourceType | None = None,
) -> str:
    cleaned = (source_text or "").strip()
    non_whitespace = re.sub(r"\s+", "", cleaned)
    if source_type == LensSourceType.WEBPAGE_TEXT and _BARE_URL_RE.match(cleaned):
        raise InvalidLensInput(
            "Paste the extracted webpage text rather than a bare URL, or capture the webpage via BLOOM CONNECT."
        )
    if len(non_whitespace) < 20:
        raise InvalidLensInput(
            "Provide at least 20 non-whitespace characters of educational content to transform with BLOOM LENS."
        )
    if len(cleaned) > settings.max_source_chars:
        raise InvalidLensInput(
            f"Source content exceeds {settings.max_source_chars} characters."
        )
    return cleaned


def validate_transformations(
    *,
    transformations: list[LensTransformationType],
    settings: LensSettings,
) -> list[LensTransformationType]:
    if not transformations:
        raise InvalidLensInput("Select at least one BLOOM LENS transformation.")
    unique_list = list(dict.fromkeys(transformations))
    if len(unique_list) > settings.max_transformations_per_job:
        raise InvalidLensInput(
            f"At most {settings.max_transformations_per_job} transformations can run in one job."
        )
    return unique_list


__all__ = ["validate_lens_source_text", "validate_transformations"]
