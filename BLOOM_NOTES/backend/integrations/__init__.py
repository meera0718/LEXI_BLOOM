"""Cross-feature authorized source resolution for BLOOM_NOTES."""

from uuid import UUID

from sqlalchemy.orm import Session

from BLOOM_NOTES.backend.exceptions import InvalidNotesInput
from BLOOM_NOTES.backend.repositories import NoteRepository
from BLOOM_NOTES.backend.types import NoteSourceType
from BLOOM_NOTES.backend.validators import html_to_plain_text
from BLOOM_READER.backend.services import ReadingService
from BLOOM_SIMPLIFY.backend.services import SimplifyHistoryService


class NoteSourceResolver:
    """Fetches and authorizes educational content from Reader, Simplify, or existing Notes."""

    def __init__(self, db: Session) -> None:
        self._db = db
        self._notes = NoteRepository(db)

    def resolve_source(
        self,
        *,
        user_id: UUID,
        source_type: NoteSourceType,
        source_id: UUID | None,
        source_page_number: int | None,
        source_text: str | None,
    ) -> tuple[str, str, UUID | None, int | None]:
        """Returns (plain_text, source_label, resolved_source_id, resolved_page_number)."""
        if source_text and source_text.strip():
            label = "Selected study passage"
            if source_type == NoteSourceType.READER_DOCUMENT and source_id:
                doc, _pages = ReadingService(self._db).get_document_content(
                    document_id=source_id, user_id=user_id
                )
                label = f"{doc.original_filename}"
            elif source_type == NoteSourceType.READER_PAGE and source_id:
                doc, _pages = ReadingService(self._db).get_document_content(
                    document_id=source_id, user_id=user_id
                )
                label = f"{doc.original_filename} (Page {source_page_number or 1})"
            elif source_type == NoteSourceType.SIMPLIFY_RESULT and source_id:
                res = SimplifyHistoryService(self._db).get_result(
                    result_id=source_id, user_id=user_id
                )
                label = f"Simplified text ({res.simplification_mode})"
            elif source_type == NoteSourceType.NOTE and source_id:
                note = self._notes.get_owned_or_raise(source_id, user_id)
                label = note.title
            return source_text.strip(), label, source_id, source_page_number

        if source_type == NoteSourceType.READER_PAGE and source_id:
            reader = ReadingService(self._db)
            page_no = source_page_number or 1
            doc, _ = reader.get_document_content(document_id=source_id, user_id=user_id)
            page = reader.get_document_page(
                document_id=source_id, page_number=page_no, user_id=user_id
            )
            return (
                page.extracted_text or "",
                f"{doc.original_filename} (Page {page_no})",
                doc.id,
                page_no,
            )

        if source_type == NoteSourceType.READER_DOCUMENT and source_id:
            reader = ReadingService(self._db)
            doc, pages = reader.get_document_content(document_id=source_id, user_id=user_id)
            if source_page_number is not None:
                page = reader.get_document_page(
                    document_id=source_id,
                    page_number=source_page_number,
                    user_id=user_id,
                )
                return (
                    page.extracted_text or "",
                    f"{doc.original_filename} (Page {source_page_number})",
                    doc.id,
                    source_page_number,
                )
            combined = "\n\n".join(
                f"[Page {p.page_number}]\n{p.extracted_text}"
                for p in pages
                if p.extracted_text and p.extracted_text.strip()
            )
            return combined, doc.original_filename, doc.id, None

        if source_type == NoteSourceType.SIMPLIFY_RESULT and source_id:
            res = SimplifyHistoryService(self._db).get_result(
                result_id=source_id, user_id=user_id
            )
            return (
                res.simplified_text,
                f"Simplified text ({res.simplification_mode})",
                res.id,
                res.source_page_number,
            )

        if source_type == NoteSourceType.NOTE and source_id:
            note = self._notes.get_owned_or_raise(source_id, user_id)
            plain = html_to_plain_text(note.content)
            return plain, note.title, note.id, None

        raise InvalidNotesInput(
            "Provide source_text or a valid source_id for the chosen source_type."
        )


__all__ = ["NoteSourceResolver"]
