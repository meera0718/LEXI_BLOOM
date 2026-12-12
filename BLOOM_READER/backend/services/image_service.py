"""Service wrapper for image extraction with OCR."""

from BLOOM_READER.backend.config import ReaderSettings
from BLOOM_READER.backend.processors.image_processor import ImageProcessor
from BLOOM_READER.backend.processors.ocr_processor import OCRProvider
from BLOOM_READER.backend.types import StructuredExtractionResult
from SHARED.constants import DocumentFormat


class ImageService:
    def __init__(
        self,
        *,
        settings: ReaderSettings | None = None,
        ocr_provider: OCRProvider | None = None,
    ) -> None:
        self._processor = ImageProcessor(settings=settings, ocr_provider=ocr_provider)

    def extract(
        self,
        data: bytes,
        *,
        source_format: DocumentFormat,
        ocr_language: str | None = None,
    ) -> StructuredExtractionResult:
        return self._processor.process(
            data, source_format=source_format, ocr_language=ocr_language
        )


__all__ = ["ImageService"]
