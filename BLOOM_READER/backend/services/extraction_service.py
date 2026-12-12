"""Extraction job orchestration, stage tracking, retries, and persistence."""

from datetime import datetime, timezone
from uuid import UUID

from sqlalchemy.orm import Session, sessionmaker

from BACKEND.app.core.logging import get_logger
from BLOOM_READER.backend.config import ReaderSettings, get_reader_settings
from BLOOM_READER.backend.exceptions import (
    ExtractionConflict,
    StorageOperationFailed,
)
from BLOOM_READER.backend.models import Document, DocumentPage, ExtractionJob
from BLOOM_READER.backend.processors import DocumentProcessorRouter, OCRProvider
from BLOOM_READER.backend.repositories import (
    DocumentPageRepository,
    DocumentRepository,
    ExtractionJobRepository,
)
from BLOOM_READER.backend.services.job_queue import ExtractionJobDispatcher
from BLOOM_READER.backend.services.ocr_service import OCRService
from FILE_STORAGE.storage_adapters import StorageAdapter, StorageOperationError
from SHARED.constants import (
    DocumentFormat,
    ExtractionStatus,
    ProcessingStage,
    ProcessingStatus,
)
from SHARED.errors import AppBaseError

_logger = get_logger("bloom_reader.extraction")


class ExtractionService:
    """Coordinates background extraction jobs and document reprocessing."""

    def __init__(
        self,
        *,
        db: Session,
        storage: StorageAdapter,
        session_factory: sessionmaker[Session],
        settings: ReaderSettings | None = None,
        ocr_provider: OCRProvider | None = None,
    ) -> None:
        self._db = db
        self._storage = storage
        self._session_factory = session_factory
        self._settings = settings or get_reader_settings()
        self._ocr_service = OCRService(provider=ocr_provider, settings=self._settings)
        self._docs = DocumentRepository(db)
        self._pages = DocumentPageRepository(db)
        self._jobs = ExtractionJobRepository(db)

    def get_status(self, *, document_id: UUID, user_id: UUID) -> tuple[Document, ExtractionJob | None]:
        doc = self._docs.get_owned_or_raise(document_id, user_id)
        latest_job = self._jobs.get_latest_for_document(document_id)
        return doc, latest_job

    def get_job(self, *, job_id: UUID, user_id: UUID) -> ExtractionJob:
        return self._jobs.get_owned_or_raise(job_id, user_id)

    def request_reprocess(
        self,
        *,
        document_id: UUID,
        user_id: UUID,
        dispatcher: ExtractionJobDispatcher,
        ocr_language: str | None = None,
    ) -> ExtractionJob:
        doc = self._docs.get_owned_or_raise(document_id, user_id)
        active = self._jobs.get_active_for_document(document_id)
        if active is not None:
            raise ExtractionConflict(
                "An extraction job is already queued or running for this document."
            )

        validated_lang = self._ocr_service.validate_language(ocr_language)
        job = ExtractionJob(
            document_id=doc.id,
            user_id=user_id,
            status=ProcessingStatus.QUEUED.value,
            processing_stage=ProcessingStage.UPLOADED.value,
            progress_percentage=0,
        )
        self._jobs.create(job)
        doc.processing_status = ProcessingStatus.QUEUED.value
        doc.extraction_status = ExtractionStatus.PENDING.value
        self._db.commit()

        dispatcher.dispatch(
            job.id,
            self.run_job_background,
            ocr_language=validated_lang,
        )
        return job

    def run_job_background(
        self, job_id: UUID, *, ocr_language: str | None = None
    ) -> None:
        """
        Execute an extraction job inside an isolated database session.
        Safe to invoke from BackgroundTasks or a future Redis worker.
        """
        session = self._session_factory()
        try:
            self._execute_job_in_session(
                session=session,
                job_id=job_id,
                ocr_language=ocr_language,
            )
        finally:
            session.close()

    def _execute_job_in_session(
        self,
        *,
        session: Session,
        job_id: UUID,
        ocr_language: str | None = None,
    ) -> None:
        job_repo = ExtractionJobRepository(session)
        page_repo = DocumentPageRepository(session)
        job = job_repo.get_by_id(job_id)
        if job is None:
            _logger.warning("extraction_job_missing", extra={"extra_fields": {"job_id": str(job_id)}})
            return

        doc = session.get(Document, job.document_id)
        if doc is None or doc.deleted_at is not None:
            job.status = ProcessingStatus.FAILED.value
            job.processing_stage = ProcessingStage.FAILED.value
            job.error_code = "DOCUMENT_NOT_FOUND"
            job.error_message = "Associated document is no longer available."
            job.completed_at = datetime.now(timezone.utc)
            session.commit()
            return

        router = DocumentProcessorRouter(
            settings=self._settings,
            ocr_provider=self._ocr_service.provider,
        )

        max_attempts = max(1, 1 + self._settings.max_job_retries)
        last_error: Exception | None = None

        for attempt in range(1, max_attempts + 1):
            try:
                job.attempt_count = attempt
                job.status = ProcessingStatus.PROCESSING.value
                job.processing_stage = ProcessingStage.EXTRACTING.value
                job.progress_percentage = 20
                job.started_at = job.started_at or datetime.now(timezone.utc)
                job.error_code = None
                job.error_message = None
                doc.processing_status = ProcessingStatus.PROCESSING.value
                doc.extraction_status = ExtractionStatus.IN_PROGRESS.value
                session.commit()

                raw_bytes = self._storage.read_bytes(doc.storage_key)

                job.processing_stage = ProcessingStage.OCR_PROCESSING.value
                job.progress_percentage = 50
                session.commit()

                result = router.extract(
                    document_id=doc.id,
                    document_format=DocumentFormat(doc.original_format),
                    data=raw_bytes,
                    ocr_language=ocr_language,
                )

                job.processing_stage = ProcessingStage.PERSISTING.value
                job.progress_percentage = 85
                session.commit()

                page_models = [
                    DocumentPage(
                        document_id=doc.id,
                        page_number=p.page_number,
                        section_id=p.section_id,
                        raw_text=p.raw_text,
                        extracted_text=p.normalized_text,
                        extraction_method=p.extraction_method.value,
                        ocr_used=p.ocr_used,
                        ocr_engine=p.ocr_engine,
                        ocr_language=p.ocr_language,
                        ocr_confidence=p.ocr_confidence,
                        processing_status=ProcessingStatus.COMPLETED.value,
                        page_metadata=p.metadata or None,
                    )
                    for p in result.pages
                ]
                page_repo.replace_pages(doc.id, page_models)

                doc.processing_status = ProcessingStatus.COMPLETED.value
                doc.extraction_status = result.extraction_status.value
                doc.page_count = result.page_count
                doc.language = result.language
                doc.warnings = result.warnings or None
                merged_meta = dict(doc.processing_metadata or {})
                merged_meta["extraction"] = result.processing_metadata
                doc.processing_metadata = merged_meta

                job.status = ProcessingStatus.COMPLETED.value
                job.processing_stage = ProcessingStage.COMPLETED.value
                job.progress_percentage = 100
                job.completed_at = datetime.now(timezone.utc)
                session.commit()
                return

            except StorageOperationError as exc:
                last_error = StorageOperationFailed("Unable to retrieve document from storage.")
                session.rollback()
                if attempt < max_attempts:
                    continue
            except AppBaseError as exc:
                last_error = exc
                session.rollback()
                break
            except Exception as exc:
                _logger.exception(
                    "extraction_unexpected_failure",
                    extra={"extra_fields": {"job_id": str(job_id), "error_type": type(exc).__name__}},
                )
                last_error = AppBaseError(
                    "Document extraction failed due to an unexpected processing error.",
                    error_code="EXTRACTION_FAILED",
                    status_code=422,
                )
                session.rollback()
                break

        # Persist failure state cleanly without leaking internal paths
        job = job_repo.get_by_id(job_id)
        doc = session.get(Document, doc.id)
        error_code = (
            last_error.error_code if isinstance(last_error, AppBaseError) else "EXTRACTION_FAILED"
        )
        safe_message = (
            last_error.message
            if isinstance(last_error, AppBaseError)
            else "Document extraction failed."
        )[:480]

        if job is not None:
            job.status = ProcessingStatus.FAILED.value
            job.processing_stage = ProcessingStage.FAILED.value
            job.error_code = error_code
            job.error_message = safe_message
            job.completed_at = datetime.now(timezone.utc)
        if doc is not None:
            doc.processing_status = ProcessingStatus.FAILED.value
            doc.extraction_status = ExtractionStatus.FAILED.value
        session.commit()


__all__ = ["ExtractionService"]
