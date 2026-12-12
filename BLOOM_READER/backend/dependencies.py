"""FastAPI dependencies for the BLOOM_READER feature."""

from fastapi import Depends
from sqlalchemy.orm import Session, sessionmaker

from BACKEND.app.core.database import get_session_factory
from BACKEND.app.dependencies import (
    AuthenticatedUser,
    get_current_user,
    get_db,
    get_storage_adapter,
    rate_limit_by_ip,
)
from BLOOM_READER.backend.config import ReaderSettings, get_reader_settings
from BLOOM_READER.backend.processors.ocr_processor import OCRProvider, TesseractOCRProvider
from BLOOM_READER.backend.services import (
    DocumentService,
    ExtractionService,
    ReadingPreferenceService,
    ReadingService,
)
from FILE_STORAGE.storage_adapters import StorageAdapter


def get_ocr_provider(
    settings: ReaderSettings = Depends(get_reader_settings),
) -> OCRProvider:
    return TesseractOCRProvider(settings)


def get_db_session_factory() -> sessionmaker[Session]:
    return get_session_factory()


def get_document_service(
    db: Session = Depends(get_db),
    storage: StorageAdapter = Depends(get_storage_adapter),
    session_factory: sessionmaker[Session] = Depends(get_db_session_factory),
    settings: ReaderSettings = Depends(get_reader_settings),
    ocr_provider: OCRProvider = Depends(get_ocr_provider),
) -> DocumentService:
    return DocumentService(
        db=db,
        storage=storage,
        session_factory=session_factory,
        settings=settings,
        ocr_provider=ocr_provider,
    )


def get_extraction_service(
    db: Session = Depends(get_db),
    storage: StorageAdapter = Depends(get_storage_adapter),
    session_factory: sessionmaker[Session] = Depends(get_db_session_factory),
    settings: ReaderSettings = Depends(get_reader_settings),
    ocr_provider: OCRProvider = Depends(get_ocr_provider),
) -> ExtractionService:
    return ExtractionService(
        db=db,
        storage=storage,
        session_factory=session_factory,
        settings=settings,
        ocr_provider=ocr_provider,
    )


def get_reading_service(db: Session = Depends(get_db)) -> ReadingService:
    return ReadingService(db)


def get_preference_service(db: Session = Depends(get_db)) -> ReadingPreferenceService:
    return ReadingPreferenceService(db)


__all__ = [
    "AuthenticatedUser",
    "get_current_user",
    "get_db_session_factory",
    "get_document_service",
    "get_extraction_service",
    "get_ocr_provider",
    "get_preference_service",
    "get_reading_service",
    "rate_limit_by_ip",
]
