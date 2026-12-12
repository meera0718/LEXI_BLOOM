"""Service for retrieving extracted reading content and individual pages."""

from datetime import datetime, timezone
from uuid import UUID

from sqlalchemy.orm import Session

from BLOOM_READER.backend.models import Document, DocumentPage
from BLOOM_READER.backend.repositories import DocumentPageRepository, DocumentRepository


class ReadingService:
    def __init__(self, db: Session) -> None:
        self._db = db
        self._docs = DocumentRepository(db)
        self._pages = DocumentPageRepository(db)

    def get_document_content(
        self, *, document_id: UUID, user_id: UUID
    ) -> tuple[Document, list[DocumentPage]]:
        doc = self._docs.get_owned_or_raise(document_id, user_id)
        pages = self._pages.list_by_document(doc.id)
        meta = dict(doc.processing_metadata or {})
        meta["last_opened_at"] = datetime.now(timezone.utc).isoformat()
        doc.processing_metadata = meta
        self._db.commit()
        self._db.refresh(doc)
        return doc, pages

    def get_document_page(
        self, *, document_id: UUID, page_number: int, user_id: UUID
    ) -> DocumentPage:
        doc = self._docs.get_owned_or_raise(document_id, user_id)
        return self._pages.get_by_page_number(doc.id, page_number)


__all__ = ["ReadingService"]
