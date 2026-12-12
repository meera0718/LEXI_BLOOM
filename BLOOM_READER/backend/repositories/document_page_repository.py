"""Repository for extracted DocumentPage persistence."""

from uuid import UUID

from sqlalchemy import delete, select
from sqlalchemy.orm import Session

from BLOOM_READER.backend.exceptions import PageNotFound
from BLOOM_READER.backend.models import DocumentPage


class DocumentPageRepository:
    def __init__(self, db: Session) -> None:
        self.db = db

    def replace_pages(
        self, document_id: UUID, pages: list[DocumentPage]
    ) -> list[DocumentPage]:
        self.db.execute(
            delete(DocumentPage).where(DocumentPage.document_id == document_id)
        )
        self.db.flush()
        for page in pages:
            self.db.add(page)
        self.db.flush()
        return pages

    def list_by_document(self, document_id: UUID) -> list[DocumentPage]:
        stmt = (
            select(DocumentPage)
            .where(DocumentPage.document_id == document_id)
            .order_by(DocumentPage.page_number.asc())
        )
        return list(self.db.scalars(stmt).all())

    def get_by_page_number(
        self, document_id: UUID, page_number: int
    ) -> DocumentPage:
        stmt = select(DocumentPage).where(
            DocumentPage.document_id == document_id,
            DocumentPage.page_number == page_number,
        )
        page = self.db.scalar(stmt)
        if page is None:
            raise PageNotFound()
        return page


__all__ = ["DocumentPageRepository"]
