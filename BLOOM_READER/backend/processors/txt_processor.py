"""TXT extraction processor with encoding detection and binary rejection."""

from BLOOM_READER.backend.exceptions import InvalidDocumentFile
from BLOOM_READER.backend.processors.text_normalizer import TextNormalizer
from BLOOM_READER.backend.types import ExtractedPageSection, StructuredExtractionResult
from BLOOM_READER.backend.utils.text_utils import looks_like_binary_bytes, make_section_id
from SHARED.constants import DocumentFormat, ExtractionMethod, ExtractionStatus

_CANDIDATE_ENCODINGS = ("utf-8-sig", "utf-8", "cp1252", "latin-1")


class TXTProcessor:
    """Safely decodes and normalizes plain-text files while rejecting binary payloads."""

    def __init__(self, normalizer: TextNormalizer | None = None) -> None:
        self._normalizer = normalizer or TextNormalizer()

    def process(self, data: bytes) -> StructuredExtractionResult:
        if looks_like_binary_bytes(data):
            raise InvalidDocumentFile("TXT file contains binary content and was rejected.")

        decoded_text: str | None = None
        detected_encoding: str | None = None

        if data.startswith((b"\xff\xfe", b"\xfe\xff")):
            try:
                decoded_text = data.decode("utf-16")
                detected_encoding = "utf-16"
            except UnicodeDecodeError as exc:
                raise InvalidDocumentFile("TXT UTF-16 file could not be decoded.") from exc
        else:
            for encoding in _CANDIDATE_ENCODINGS:
                try:
                    decoded_text = data.decode(encoding)
                    detected_encoding = encoding
                    break
                except UnicodeDecodeError:
                    continue

        if decoded_text is None:
            raise InvalidDocumentFile("TXT file encoding could not be safely decoded.")

        normalized = self._normalizer.normalize(decoded_text)
        metadata = {"encoding": detected_encoding}

        if not normalized:
            return StructuredExtractionResult(
                source_format=DocumentFormat.TXT,
                extraction_status=ExtractionStatus.NO_TEXT_FOUND,
                pages=[
                    ExtractedPageSection(
                        page_number=1,
                        section_id=make_section_id("section", 1),
                        raw_text=decoded_text,
                        normalized_text="",
                        extraction_method=ExtractionMethod.NONE,
                        warnings=["TXT file contains no readable text."],
                        metadata=metadata,
                    )
                ],
                warnings=["TXT file contains no readable text."],
                processing_metadata=metadata,
            )

        return StructuredExtractionResult(
            source_format=DocumentFormat.TXT,
            extraction_status=ExtractionStatus.COMPLETED,
            pages=[
                ExtractedPageSection(
                    page_number=1,
                    section_id=make_section_id("section", 1),
                    raw_text=decoded_text,
                    normalized_text=normalized,
                    extraction_method=ExtractionMethod.NATIVE_TEXT,
                    metadata=metadata,
                )
            ],
            processing_metadata=metadata,
        )


__all__ = ["TXTProcessor"]
