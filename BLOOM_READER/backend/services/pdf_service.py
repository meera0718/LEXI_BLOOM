"""Service wrapper for PDF extraction."""

from BLOOM_READER.backend.config import ReaderSettings
from BLOOM_READER.backend.processors.ocr_processor import OCRProvider
from BLOOM_READER.backend.processors.pdf_processor import PDFProcessor
from BLOOM_READER.backend.types import StructuredExtractionResult


class PDFService:
    def __init__(
        self,
        *,
        settings: ReaderSettings | None = None,
        ocr_provider: OCRProvider | None = None,
    ) -> None:
        self._processor = PDFProcessor(settings=settings, ocr_provider=ocr_provider)

    def extract(
        self, data: bytes, *, ocr_language: str | None = None
    ) -> StructuredExtractionResult:
        return self._processor.process(data, ocr_language=ocr_language)


__all__ = ["PDFService"]
