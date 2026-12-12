"""PDF extraction processor with page-level OCR fallback using PyMuPDF."""

import io

import pymupdf as fitz
from PIL import Image

from BLOOM_READER.backend.config import ReaderSettings, get_reader_settings
from BLOOM_READER.backend.exceptions import (
    DocumentTooLarge,
    EncryptedDocumentUnsupported,
    InvalidDocumentFile,
    OCRProcessingFailed,
    OCRUnavailable,
)
from BLOOM_READER.backend.processors.ocr_processor import OCRProvider, TesseractOCRProvider
from BLOOM_READER.backend.processors.text_normalizer import TextNormalizer
from BLOOM_READER.backend.types import ExtractedPageSection, StructuredExtractionResult
from BLOOM_READER.backend.utils.text_utils import count_meaningful_chars, make_section_id
from SHARED.constants import DocumentFormat, ExtractionMethod, ExtractionStatus


class PDFProcessor:
    """Extracts text page-by-page from PDFs, selectively running OCR on scanned pages."""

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
        self, data: bytes, *, ocr_language: str | None = None
    ) -> StructuredExtractionResult:
        lang = ocr_language or self._settings.ocr_default_language
        try:
            doc = fitz.open(stream=data, filetype="pdf")
        except Exception as exc:
            raise InvalidDocumentFile("PDF file is malformed or unreadable.") from exc

        try:
            if doc.needs_pass:
                raise EncryptedDocumentUnsupported()
            if doc.page_count > self._settings.max_pdf_pages:
                raise DocumentTooLarge(
                    f"PDF page count ({doc.page_count}) exceeds limit of {self._settings.max_pdf_pages}."
                )

            if doc.page_count == 0:
                return StructuredExtractionResult(
                    source_format=DocumentFormat.PDF,
                    extraction_status=ExtractionStatus.NO_TEXT_FOUND,
                    pages=[],
                    warnings=["PDF contains zero pages."],
                    processing_metadata={"page_count": 0},
                )

            pages: list[ExtractedPageSection] = []
            doc_warnings: list[str] = []

            for page_idx in range(doc.page_count):
                page_number = page_idx + 1
                page = doc.load_page(page_idx)
                blocks = page.get_text("blocks", sort=True)
                native_chunks = [
                    str(b[4]).strip()
                    for b in blocks
                    if len(b) >= 7 and b[6] == 0 and str(b[4]).strip()
                ]
                native_raw = "\n\n".join(native_chunks)
                native_norm = self._normalizer.normalize(native_raw)
                meaningful_chars = count_meaningful_chars(native_norm)

                page_meta: dict[str, object] = {
                    "width": round(float(page.rect.width), 2),
                    "height": round(float(page.rect.height), 2),
                    "rotation": int(page.rotation),
                    "native_meaningful_chars": meaningful_chars,
                }

                if meaningful_chars >= self._settings.pdf_min_meaningful_chars_per_page:
                    pages.append(
                        ExtractedPageSection(
                            page_number=page_number,
                            section_id=make_section_id("page", page_number),
                            raw_text=native_raw,
                            normalized_text=native_norm,
                            extraction_method=ExtractionMethod.NATIVE_TEXT,
                            ocr_used=False,
                            metadata=page_meta,
                        )
                    )
                else:
                    # Scanned or sparse page: render to image and invoke OCR
                    ocr_section = self._ocr_page(
                        page=page,
                        page_number=page_number,
                        native_raw=native_raw,
                        native_norm=native_norm,
                        page_meta=page_meta,
                        language=lang,
                    )
                    pages.append(ocr_section)
                    doc_warnings.extend(ocr_section.warnings)

            has_any_text = any(bool(p.normalized_text) for p in pages)
            if not has_any_text:
                status = ExtractionStatus.NO_TEXT_FOUND
                doc_warnings.append("No extractable text was found across any PDF page.")
            elif doc_warnings:
                status = ExtractionStatus.COMPLETED_WITH_WARNINGS
            else:
                status = ExtractionStatus.COMPLETED

            return StructuredExtractionResult(
                source_format=DocumentFormat.PDF,
                extraction_status=status,
                pages=pages,
                language=lang if any(p.ocr_used for p in pages) else None,
                warnings=list(dict.fromkeys(doc_warnings)),
                processing_metadata={
                    "page_count": doc.page_count,
                    "ocr_pages": sum(1 for p in pages if p.ocr_used),
                    "native_pages": sum(1 for p in pages if not p.ocr_used and p.normalized_text),
                },
            )
        finally:
            doc.close()

    def _ocr_page(
        self,
        *,
        page: fitz.Page,
        page_number: int,
        native_raw: str,
        native_norm: str,
        page_meta: dict[str, object],
        language: str,
    ) -> ExtractedPageSection:
        scale = self._settings.pdf_render_dpi / 72.0
        # Guard pixel dimensions when rendering oversized PDF page boxes
        max_dim = self._settings.max_image_dimension
        if page.rect.width * scale > max_dim or page.rect.height * scale > max_dim:
            safe_scale = min(
                max_dim / max(page.rect.width, 1.0),
                max_dim / max(page.rect.height, 1.0),
            )
            scale = max(0.5, safe_scale)

        pix = page.get_pixmap(matrix=fitz.Matrix(scale, scale), alpha=False)
        img_bytes = pix.tobytes("png")
        with Image.open(io.BytesIO(img_bytes)) as img:
            try:
                ocr_res = self._ocr_provider.extract_text(img, language=language)
            except (OCRUnavailable, OCRProcessingFailed):
                raise

        ocr_norm = self._normalizer.normalize(ocr_res.text)
        combined_raw = ocr_res.text if ocr_norm else native_raw
        combined_norm = ocr_norm if ocr_norm else native_norm

        method = ExtractionMethod.OCR if ocr_norm else ExtractionMethod.NONE
        if native_norm and ocr_norm:
            combined_raw = f"{native_raw}\n\n{ocr_res.text}".strip()
            combined_norm = self._normalizer.normalize(f"{native_norm}\n\n{ocr_norm}")
            method = ExtractionMethod.MIXED

        page_meta["render_dpi"] = round(scale * 72.0, 1)
        page_meta.update(ocr_res.metadata)

        return ExtractedPageSection(
            page_number=page_number,
            section_id=make_section_id("page", page_number),
            raw_text=combined_raw,
            normalized_text=combined_norm,
            extraction_method=method,
            ocr_used=True,
            ocr_engine=ocr_res.engine,
            ocr_language=ocr_res.language,
            ocr_confidence=ocr_res.confidence,
            warnings=list(ocr_res.warnings),
            metadata=page_meta,
        )


__all__ = ["PDFProcessor"]
