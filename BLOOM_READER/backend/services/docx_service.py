"""Service wrapper for DOCX extraction."""

from BLOOM_READER.backend.processors.docx_processor import DOCXProcessor
from BLOOM_READER.backend.types import StructuredExtractionResult


class DOCXService:
    def __init__(self) -> None:
        self._processor = DOCXProcessor()

    def extract(self, data: bytes) -> StructuredExtractionResult:
        return self._processor.process(data)


__all__ = ["DOCXService"]
