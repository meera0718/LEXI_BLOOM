"""Dedicated OCR service decoupling OCR engine lifecycle from HTTP upload routes."""

from PIL import Image

from BLOOM_READER.backend.config import ReaderSettings, get_reader_settings
from BLOOM_READER.backend.exceptions import OCRUnavailable
from BLOOM_READER.backend.processors.ocr_processor import OCRProvider, TesseractOCRProvider
from BLOOM_READER.backend.types import OCRResult


class OCRService:
    """Provides OCR health inspection, language checks, and text extraction."""

    def __init__(
        self,
        *,
        provider: OCRProvider | None = None,
        settings: ReaderSettings | None = None,
    ) -> None:
        self._settings = settings or get_reader_settings()
        self._provider = provider or TesseractOCRProvider(self._settings)

    @property
    def provider(self) -> OCRProvider:
        return self._provider

    @property
    def engine_name(self) -> str:
        return self._provider.engine_name

    def is_available(self) -> bool:
        return self._provider.is_available()

    def available_languages(self) -> set[str]:
        return self._provider.available_languages()

    def validate_language(self, language: str | None) -> str:
        lang = (language or self._settings.ocr_default_language).strip()
        if lang not in self._settings.allowed_ocr_languages_set:
            raise OCRUnavailable(
                f"OCR language '{lang}' is not permitted by configuration."
            )
        return lang

    def extract_text(self, image: Image.Image, *, language: str | None = None) -> OCRResult:
        lang = self.validate_language(language)
        return self._provider.extract_text(image, language=lang)


__all__ = ["OCRService"]
