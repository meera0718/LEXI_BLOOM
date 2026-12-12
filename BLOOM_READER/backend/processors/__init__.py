"""BLOOM_READER processor exports."""

from BLOOM_READER.backend.processors.document_router import DocumentProcessorRouter
from BLOOM_READER.backend.processors.docx_processor import DOCXProcessor
from BLOOM_READER.backend.processors.image_processor import ImageProcessor
from BLOOM_READER.backend.processors.ocr_processor import OCRProvider, TesseractOCRProvider
from BLOOM_READER.backend.processors.pdf_processor import PDFProcessor
from BLOOM_READER.backend.processors.pptx_processor import PPTXProcessor
from BLOOM_READER.backend.processors.text_normalizer import TextNormalizer
from BLOOM_READER.backend.processors.txt_processor import TXTProcessor

__all__ = [
    "DOCXProcessor",
    "DocumentProcessorRouter",
    "ImageProcessor",
    "OCRProvider",
    "PDFProcessor",
    "PPTXProcessor",
    "TXTProcessor",
    "TesseractOCRProvider",
    "TextNormalizer",
]
