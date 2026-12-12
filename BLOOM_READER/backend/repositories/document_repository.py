"""Repository for Document persistence and ownership enforcement."""

from datetime import datetime, timezone
from uuid import UUID

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from BLOOM_READER.backend.exceptions import DocumentAccessDenied, DocumentNotFound
from BLOOM_READER.backend.models import Document


class DocumentRepository:
    def __init__(self, db: Session) -> None:
        self.db = db

    def create(self, document: Document) -> Document:
        self.db.add(document)
        self.db.flush()
        return document

    def get_by_id(self, document_id: UUID) -> Document | None:
        stmt = select(Document).where(
            Document.id == document_id,
            Document.deleted_at.is_(None),
        )
        return self.db.scalar(stmt)

    def get_owned_or_raise(self, document_id: UUID, user_id: UUID) -> Document:
        doc = self.get_by_id(document_id)
        if doc is None:
            raise DocumentNotFound()
        if doc.user_id != user_id:
            raise DocumentAccessDenied()
        return doc

    def list_for_user(
        self,
        *,
        user_id: UUID,
        page: int = 1,
        page_size: int = 20,
        original_format: str | None = None,
        processing_status: str | None = None,
    ) -> tuple[list[Document], int]:
        filters = [Document.user_id == user_id, Document.deleted_at.is_(None)]
        if original_format:
            filters.append(Document.original_format == original_format.lower())
        if processing_status:
            filters.append(Document.processing_status == processing_status.lower())

        count_stmt = select(func.count()).select_from(Document).where(*filters)
        total_items = int(self.db.scalar(count_stmt) or 0)

        offset = (page - 1) * page_size
        items_stmt = (
            select(Document)
            .where(*filters)
            .order_by(Document.created_at.desc())
            .offset(offset)
            .limit(page_size)
        )
        items = list(self.db.scalars(items_stmt).all())
        return items, total_items

    def delete(self, document: Document) -> None:
        document.deleted_at = datetime.now(timezone.utc)
        self.db.flush()


__all__ = ["DocumentRepository"]
