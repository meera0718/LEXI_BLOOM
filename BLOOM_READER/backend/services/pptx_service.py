"""Service wrapper for PPTX extraction."""

from BLOOM_READER.backend.config import ReaderSettings
from BLOOM_READER.backend.processors.pptx_processor import PPTXProcessor
from BLOOM_READER.backend.types import StructuredExtractionResult


class PPTXService:
    def __init__(self, *, settings: ReaderSettings | None = None) -> None:
        self._processor = PPTXProcessor(settings=settings)

    def extract(self, data: bytes) -> StructuredExtractionResult:
        return self._processor.process(data)


__all__ = ["PPTXService"]
