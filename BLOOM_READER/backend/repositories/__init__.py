"""BLOOM_READER repository exports."""

from BLOOM_READER.backend.repositories.document_page_repository import (
    DocumentPageRepository,
)
from BLOOM_READER.backend.repositories.document_repository import DocumentRepository
from BLOOM_READER.backend.repositories.extraction_job_repository import (
    ExtractionJobRepository,
)
from BLOOM_READER.backend.repositories.preference_repository import (
    ReadingPreferenceRepository,
)

__all__ = [
    "DocumentPageRepository",
    "DocumentRepository",
    "ExtractionJobRepository",
    "ReadingPreferenceRepository",
]
