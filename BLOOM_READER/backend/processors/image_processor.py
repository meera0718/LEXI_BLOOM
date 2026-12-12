"""Image extraction processor applying EXIF orientation correction and OCR."""

import io

from PIL import Image, ImageOps, UnidentifiedImageError

from BLOOM_READER.backend.config import ReaderSettings, get_reader_settings
from BLOOM_READER.backend.exceptions import DocumentTooLarge, InvalidDocumentFile
from BLOOM_READER.backend.processors.ocr_processor import OCRProvider, TesseractOCRProvider
from BLOOM_READER.backend.processors.text_normalizer import TextNormalizer
from BLOOM_READER.backend.types import ExtractedPageSection, StructuredExtractionResult
from BLOOM_READER.backend.utils.text_utils import make_section_id
from SHARED.constants import DocumentFormat, ExtractionMethod, ExtractionStatus


class ImageProcessor:
    """Validates image metadata/orientation and extracts text via OCR."""

    def __init__(
        self,
        *,
        settings: ReaderSettings | None = None,
        ocr_provider: OCRProvider | None = None,
        normalizer: TextNormalizer | None = None,
    ) -> None:
        self._settings = settings or get_reader_settings()
        self._ocr_provider = ocr_provider or TesseractOCRProvider(self._settings)
        self._normalizer = normalizer or TextNormalizer()

    def process(
        self,
        data: bytes,
        *,
        source_format: DocumentFormat,
        ocr_language: str | None = None,
    ) -> StructuredExtractionResult:
        lang = ocr_language or self._settings.ocr_default_language
        prev_max = Image.MAX_IMAGE_PIXELS
        Image.MAX_IMAGE_PIXELS = self._settings.max_image_pixels
        try:
            with Image.open(io.BytesIO(data)) as img:
                img.load()
                width, height = img.size
                if (
                    width > self._settings.max_image_dimension
                    or height > self._settings.max_image_dimension
                    or width * height > self._settings.max_image_pixels
                ):
                    raise DocumentTooLarge("Image dimensions exceed configured limits.")

                exif = img.getexif()
                orientation = exif.get(274) if exif else None
                corrected = ImageOps.exif_transpose(img)
                corrected_w, corrected_h = corrected.size
                image_meta: dict[str, object] = {
                    "image_format": img.format,
                    "original_width": width,
                    "original_height": height,
                    "oriented_width": corrected_w,
                    "oriented_height": corrected_h,
                    "exif_orientation": orientation,
                    "mode": img.mode,
                }
                ocr_result = self._ocr_provider.extract_text(corrected, language=lang)
        except (DocumentTooLarge, InvalidDocumentFile):
            raise
        except (Image.DecompressionBombError, UnidentifiedImageError, OSError, ValueError) as exc:
            raise InvalidDocumentFile("Image file is corrupted or unreadable.") from exc
        finally:
            Image.MAX_IMAGE_PIXELS = prev_max

        normalized = self._normalizer.normalize(ocr_result.text)
        page_meta = {**image_meta, **ocr_result.metadata}
        has_text = bool(normalized)
        status = (
            ExtractionStatus.COMPLETED if has_text else ExtractionStatus.NO_TEXT_FOUND
        )
        if has_text and ocr_result.warnings:
            status = ExtractionStatus.COMPLETED_WITH_WARNINGS

        return StructuredExtractionResult(
            source_format=source_format,
            extraction_status=status,
            pages=[
                ExtractedPageSection(
                    page_number=1,
                    section_id=make_section_id("page", 1),
                    raw_text=ocr_result.text,
                    normalized_text=normalized,
                    extraction_method=(
                        ExtractionMethod.OCR if has_text else ExtractionMethod.NONE
                    ),
                    ocr_used=True,
                    ocr_engine=ocr_result.engine,
                    ocr_language=ocr_result.language,
                    ocr_confidence=ocr_result.confidence,
                    warnings=list(ocr_result.warnings),
                    metadata=page_meta,
                )
            ],
            language=ocr_result.language,
            warnings=list(ocr_result.warnings),
            processing_metadata=page_meta,
        )


__all__ = ["ImageProcessor"]
