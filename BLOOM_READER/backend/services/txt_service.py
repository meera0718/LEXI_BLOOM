"""Service wrapper for TXT extraction."""

from BLOOM_READER.backend.processors.txt_processor import TXTProcessor
from BLOOM_READER.backend.types import StructuredExtractionResult


class TXTService:
    def __init__(self) -> None:
        self._processor = TXTProcessor()

    def extract(self, data: bytes) -> StructuredExtractionResult:
        return self._processor.process(data)


__all__ = ["TXTService"]
