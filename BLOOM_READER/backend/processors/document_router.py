"""Central processor router dispatching validated documents to format processors."""

from uuid import UUID

from BLOOM_READER.backend.config import ReaderSettings, get_reader_settings
from BLOOM_READER.backend.exceptions import UnsupportedDocumentFormat
from BLOOM_READER.backend.processors.docx_processor import DOCXProcessor
from BLOOM_READER.backend.processors.image_processor import ImageProcessor
from BLOOM_READER.backend.processors.ocr_processor import OCRProvider, TesseractOCRProvider
from BLOOM_READER.backend.processors.pdf_processor import PDFProcessor
from BLOOM_READER.backend.processors.pptx_processor import PPTXProcessor
from BLOOM_READER.backend.processors.text_normalizer import TextNormalizer
from BLOOM_READER.backend.processors.txt_processor import TXTProcessor
from BLOOM_READER.backend.types import StructuredExtractionResult
from SHARED.constants import DocumentFormat


class DocumentProcessorRouter:
    """Routes validated document bytes to the appropriate extraction processor."""

    def __init__(
        self,
        *,
        settings: ReaderSettings | None = None,
        ocr_provider: OCRProvider | None = None,
        normalizer: TextNormalizer | None = None,
    ) -> None:
        cfg = settings or get_reader_settings()
        norm = normalizer or TextNormalizer()
        ocr = ocr_provider or TesseractOCRProvider(cfg)

        self._pdf = PDFProcessor(settings=cfg, ocr_provider=ocr, normalizer=norm)
        self._docx = DOCXProcessor(normalizer=norm)
        self._txt = TXTProcessor(normalizer=norm)
        self._pptx = PPTXProcessor(settings=cfg, normalizer=norm)
        self._image = ImageProcessor(settings=cfg, ocr_provider=ocr, normalizer=norm)

    def extract(
        self,
        *,
        document_id: UUID | None = None,
        document_format: DocumentFormat,
        data: bytes,
        ocr_language: str | None = None,
    ) -> StructuredExtractionResult:
        if document_format == DocumentFormat.PDF:
            result = self._pdf.process(data, ocr_language=ocr_language)
        elif document_format == DocumentFormat.DOCX:
            result = self._docx.process(data)
        elif document_format == DocumentFormat.TXT:
            result = self._txt.process(data)
        elif document_format == DocumentFormat.PPTX:
            result = self._pptx.process(data)
        elif document_format in {DocumentFormat.JPG, DocumentFormat.JPEG, DocumentFormat.PNG}:
            result = self._image.process(
                data, source_format=document_format, ocr_language=ocr_language
            )
        else:
            raise UnsupportedDocumentFormat(
                f"No processor registered for format '{document_format}'."
            )

        result.document_id = document_id
        return result


__all__ = ["DocumentProcessorRouter"]
