"""Database integration tests for documents, pages, jobs, preferences, and ownership."""

from uuid import uuid4

import pytest

from BLOOM_READER.backend.exceptions import (
    DocumentAccessDenied,
    DocumentNotFound,
    ExtractionConflict,
)
from BLOOM_READER.backend.models import Document, DocumentPage, ExtractionJob
from BLOOM_READER.backend.repositories import (
    DocumentPageRepository,
    DocumentRepository,
    ExtractionJobRepository,
    ReadingPreferenceRepository,
)
from BLOOM_READER.backend.services import ExtractionService
from BLOOM_READER.backend.services.job_queue import ExtractionJobDispatcher
from SHARED.constants import ExtractionMethod, ExtractionStatus, ProcessingStage, ProcessingStatus


def test_document_page_job_and_preference_persistence(db_session, user_a, user_b):
    doc_repo = DocumentRepository(db_session)
    page_repo = DocumentPageRepository(db_session)
    job_repo = ExtractionJobRepository(db_session)
    pref_repo = ReadingPreferenceRepository(db_session)

    doc = Document(
        id=uuid4(),
        user_id=user_a.id,
        original_filename="biology.pdf",
        storage_key=f"users/{user_a.id}/documents/{uuid4()}.pdf",
        original_format="pdf",
        mime_type="application/pdf",
        file_size=1234,
        checksum="a" * 64,
        storage_provider="local_private",
        processing_status=ProcessingStatus.COMPLETED.value,
        extraction_status=ExtractionStatus.COMPLETED.value,
        page_count=2,
    )
    doc_repo.create(doc)

    pages = [
        DocumentPage(
            document_id=doc.id,
            page_number=1,
            section_id="page-1",
            raw_text="Raw page 1",
            extracted_text="Normalized page 1",
            extraction_method=ExtractionMethod.NATIVE_TEXT.value,
        ),
        DocumentPage(
            document_id=doc.id,
            page_number=2,
            section_id="page-2",
            raw_text="Raw page 2",
            extracted_text="Normalized page 2",
            extraction_method=ExtractionMethod.OCR.value,
            ocr_used=True,
            ocr_engine="tesseract",
            ocr_language="eng",
            ocr_confidence=95.0,
        ),
    ]
    page_repo.replace_pages(doc.id, pages)

    job = ExtractionJob(
        document_id=doc.id,
        user_id=user_a.id,
        status=ProcessingStatus.COMPLETED.value,
        processing_stage=ProcessingStage.COMPLETED.value,
        progress_percentage=100,
    )
    job_repo.create(job)

    pref = pref_repo.get_or_create_default(user_a.id)
    pref_repo.update_fields(pref, {"font_size": 22, "reading_ruler_enabled": True})
    db_session.commit()

    # Verify retrieval & ownership enforcement
    owned_doc = doc_repo.get_owned_or_raise(doc.id, user_a.id)
    assert owned_doc.page_count == 2
    assert len(page_repo.list_by_document(doc.id)) == 2
    assert job_repo.get_owned_or_raise(job.id, user_a.id).progress_percentage == 100
    assert pref_repo.get_by_user_id(user_a.id).font_size == 22

    with pytest.raises(DocumentAccessDenied):
        doc_repo.get_owned_or_raise(doc.id, user_b.id)

    with pytest.raises(DocumentAccessDenied):
        job_repo.get_owned_or_raise(job.id, user_b.id)

    # Verify soft delete hides document cleanly
    doc_repo.delete(owned_doc)
    db_session.commit()
    with pytest.raises(DocumentNotFound):
        doc_repo.get_owned_or_raise(doc.id, user_a.id)


def test_reprocess_rejects_duplicate_active_job(
    db_session, db_session_factory, tmp_storage, user_a
):
    doc = Document(
        id=uuid4(),
        user_id=user_a.id,
        original_filename="active.txt",
        storage_key=f"users/{user_a.id}/documents/{uuid4()}.txt",
        original_format="txt",
        mime_type="text/plain",
        file_size=10,
        checksum="b" * 64,
        storage_provider="local_private",
        processing_status=ProcessingStatus.PROCESSING.value,
        extraction_status=ExtractionStatus.IN_PROGRESS.value,
    )
    db_session.add(doc)
    db_session.add(
        ExtractionJob(
            document_id=doc.id,
            user_id=user_a.id,
            status=ProcessingStatus.PROCESSING.value,
            processing_stage=ProcessingStage.EXTRACTING.value,
            progress_percentage=50,
        )
    )
    db_session.commit()

    class _NoopDispatcher(ExtractionJobDispatcher):
        def dispatch(self, job_id, runner, *, ocr_language=None):
            pass

    svc = ExtractionService(
        db=db_session,
        storage=tmp_storage,
        session_factory=db_session_factory,
    )
    with pytest.raises(ExtractionConflict):
        svc.request_reprocess(
            document_id=doc.id,
            user_id=user_a.id,
            dispatcher=_NoopDispatcher(),
        )
