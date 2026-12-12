"""Core DocumentService for secure uploads, listing, metadata, and deletion."""

from uuid import UUID, uuid4

from sqlalchemy.orm import Session, sessionmaker

from BLOOM_READER.backend.config import ReaderSettings, get_reader_settings
from BLOOM_READER.backend.exceptions import InvalidDocumentFile, StorageOperationFailed
from BLOOM_READER.backend.models import Document, ExtractionJob
from BLOOM_READER.backend.processors.ocr_processor import OCRProvider
from BLOOM_READER.backend.repositories import DocumentRepository, ExtractionJobRepository
from BLOOM_READER.backend.services.extraction_service import ExtractionService
from BLOOM_READER.backend.services.job_queue import ExtractionJobDispatcher
from BLOOM_READER.backend.services.ocr_service import OCRService
from BLOOM_READER.backend.validators import validate_uploaded_document
from FILE_STORAGE.access_control import build_user_document_key, verify_storage_key_ownership
from FILE_STORAGE.storage_adapters import StorageAdapter, StorageOperationError
from FILE_STORAGE.validation import sanitize_filename
from SHARED.constants import ExtractionStatus, ProcessingStage, ProcessingStatus


class DocumentService:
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
        self._ocr_provider = ocr_provider
        self._ocr_service = OCRService(provider=ocr_provider, settings=self._settings)
        self._docs = DocumentRepository(db)
        self._jobs = ExtractionJobRepository(db)

    def upload_document(
        self,
        *,
        user_id: UUID,
        filename: str | None,
        content_type: str | None,
        data: bytes,
        dispatcher: ExtractionJobDispatcher,
        ocr_language: str | None = None,
    ) -> tuple[Document, ExtractionJob]:
        validated_lang = self._ocr_service.validate_language(ocr_language)
        validated = validate_uploaded_document(
            filename=filename,
            declared_mime_type=content_type,
            data=data,
            settings=self._settings,
        )

        document_id = uuid4()
        storage_key = build_user_document_key(
            user_id=user_id,
            document_id=document_id,
            extension=validated.document_format.value,
        )

        try:
            stored_meta = self._storage.save_bytes(
                storage_key,
                data,
                content_type=validated.mime_type,
            )
        except StorageOperationError as exc:
            raise StorageOperationFailed("Failed to store uploaded document safely.") from exc

        try:
            doc = Document(
                id=document_id,
                user_id=user_id,
                original_filename=validated.sanitized_filename,
                storage_key=stored_meta.storage_key,
                original_format=validated.document_format.value,
                mime_type=validated.mime_type,
                file_size=validated.file_size,
                checksum=validated.checksum_sha256,
                storage_provider=stored_meta.storage_provider,
                processing_status=ProcessingStatus.QUEUED.value,
                extraction_status=ExtractionStatus.PENDING.value,
                page_count=0,
                processing_metadata={
                    "malware_scan": {
                        "scanner_configured": validated.malware_scan.scanner_configured,
                        "status": validated.malware_scan.status,
                    }
                },
            )
            self._docs.create(doc)

            job = ExtractionJob(
                document_id=doc.id,
                user_id=user_id,
                status=ProcessingStatus.QUEUED.value,
                processing_stage=ProcessingStage.UPLOADED.value,
                progress_percentage=0,
            )
            self._jobs.create(job)
            self._db.commit()
            self._db.refresh(doc)
            self._db.refresh(job)
        except Exception:
            self._db.rollback()
            # Compensating cleanup so orphaned blobs do not remain in storage
            try:
                self._storage.delete(storage_key)
            except StorageOperationError:
                pass
            raise

        extraction_service = ExtractionService(
            db=self._db,
            storage=self._storage,
            session_factory=self._session_factory,
            settings=self._settings,
            ocr_provider=self._ocr_provider,
        )
        dispatcher.dispatch(
            job.id,
            extraction_service.run_job_background,
            ocr_language=validated_lang,
        )
        return doc, job

    def list_documents(
        self,
        *,
        user_id: UUID,
        page: int = 1,
        page_size: int = 20,
        original_format: str | None = None,
        processing_status: str | None = None,
    ) -> tuple[list[Document], int]:
        return self._docs.list_for_user(
            user_id=user_id,
            page=page,
            page_size=page_size,
            original_format=original_format,
            processing_status=processing_status,
        )

    def get_document(self, *, document_id: UUID, user_id: UUID) -> Document:
        return self._docs.get_owned_or_raise(document_id, user_id)

    def rename_document(
        self, *, document_id: UUID, user_id: UUID, filename: str
    ) -> Document:
        doc = self._docs.get_owned_or_raise(document_id, user_id)
        cleaned = filename.strip()
        if not cleaned:
            raise InvalidDocumentFile("Document title cannot be empty.")
        safe = sanitize_filename(cleaned, fallback=f"document.{doc.original_format}")
        expected_suffix = f".{doc.original_format}"
        if not safe.lower().endswith(expected_suffix.lower()):
            safe = f"{safe}{expected_suffix}"
        doc.original_filename = safe[:255]
        self._db.commit()
        self._db.refresh(doc)
        return doc

    def delete_document(self, *, document_id: UUID, user_id: UUID) -> None:
        doc = self._docs.get_owned_or_raise(document_id, user_id)
        if verify_storage_key_ownership(doc.storage_key, user_id):
            try:
                self._storage.delete(doc.storage_key)
            except StorageOperationError as exc:
                raise StorageOperationFailed(
                    "Failed to remove stored document bytes during deletion."
                ) from exc
        self._docs.delete(doc)
        self._db.commit()


__all__ = ["DocumentService"]
