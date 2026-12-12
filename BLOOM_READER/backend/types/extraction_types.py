"""Structured extraction data types shared across processors, services, and future BLOOM features."""

from dataclasses import dataclass, field
from typing import Any
from uuid import UUID

from SHARED.constants import DocumentFormat, ExtractionMethod, ExtractionStatus


@dataclass(frozen=True)
class OCRResult:
    text: str
    engine: str
    language: str
    confidence: float | None = None
    warnings: list[str] = field(default_factory=list)
    metadata: dict[str, Any] = field(default_factory=dict)


@dataclass
class ExtractedPageSection:
    page_number: int
    section_id: str
    raw_text: str
    normalized_text: str
    extraction_method: ExtractionMethod
    ocr_used: bool = False
    ocr_engine: str | None = None
    ocr_language: str | None = None
    ocr_confidence: float | None = None
    warnings: list[str] = field(default_factory=list)
    metadata: dict[str, Any] = field(default_factory=dict)


@dataclass
class StructuredExtractionResult:
    source_format: DocumentFormat
    extraction_status: ExtractionStatus
    pages: list[ExtractedPageSection] = field(default_factory=list)
    document_id: UUID | None = None
    language: str | None = None
    warnings: list[str] = field(default_factory=list)
    processing_metadata: dict[str, Any] = field(default_factory=dict)

    @property
    def extracted_text(self) -> str:
        return "\n\n".join(
            p.normalized_text for p in self.pages if p.normalized_text
        ).strip()

    @property
    def page_count(self) -> int:
        return len(self.pages)

    @property
    def ocr_used(self) -> bool:
        return any(p.ocr_used for p in self.pages)

    @property
    def extraction_method(self) -> ExtractionMethod:
        if not self.pages:
            return ExtractionMethod.NONE
        methods = {p.extraction_method for p in self.pages}
        if methods == {ExtractionMethod.OCR}:
            return ExtractionMethod.OCR
        if methods == {ExtractionMethod.NATIVE_TEXT}:
            return ExtractionMethod.NATIVE_TEXT
        if ExtractionMethod.OCR in methods and ExtractionMethod.NATIVE_TEXT in methods:
            return ExtractionMethod.MIXED
        if ExtractionMethod.MIXED in methods:
            return ExtractionMethod.MIXED
        return ExtractionMethod.NATIVE_TEXT if self.extracted_text else ExtractionMethod.NONE
