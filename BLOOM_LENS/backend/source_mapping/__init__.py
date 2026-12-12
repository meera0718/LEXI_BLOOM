"""Authorized source discovery and provenance-preserving source resolution for BLOOM_LENS."""

import re
from typing import Any
from uuid import UUID

from sqlalchemy.orm import Session

from BLOOM_LENS.backend.config import LensSettings
from BLOOM_LENS.backend.exceptions import InvalidLensInput, LensSourceNotFound
from BLOOM_LENS.backend.types import LensSourceType
from BLOOM_LENS.backend.validators import validate_lens_source_text
from BLOOM_NOTES.backend.repositories import NoteRepository
from BLOOM_NOTES.backend.validators import html_to_plain_text
from BLOOM_READER.backend.repositories import DocumentRepository
from BLOOM_READER.backend.services import ReadingService
from BLOOM_SIMPLIFY.backend.services import SimplifyHistoryService
from BLOOM_WORDS.backend.repositories import VocabularyEntryRepository


def _measure_source_stats(text: str) -> dict[str, int]:
    cleaned = text or ""
    words = len(re.findall(r"\S+", cleaned))
    return {
        "char_count": len(cleaned),
        "word_count": words,
        "estimated_tokens": max(1, len(cleaned) // 4),
    }


class LensSourceDiscoveryService:
    """Discovers and reads learning sources strictly owned by the authenticated user."""

    def __init__(self, db: Session, settings: LensSettings) -> None:
        self._db = db
        self._settings = settings
        self._docs = DocumentRepository(db)
        self._notes = NoteRepository(db)
        self._simplify = SimplifyHistoryService(db)
        self._vocab = VocabularyEntryRepository(db)

    def list_sources(self, *, user_id: UUID) -> list[dict[str, Any]]:
        sources: list[dict[str, Any]] = []

        docs, _ = self._docs.list_for_user(
            user_id=user_id, page=1, page_size=25, processing_status="completed"
        )
        for doc in docs:
            sources.append(
                {
                    "source_type": LensSourceType.READER_DOCUMENT.value,
                    "source_id": str(doc.id),
                    "title": doc.original_filename,
                    "subtitle": f"{doc.original_format.upper()} · {doc.page_count or 1} page(s)",
                    "page_count": doc.page_count,
                    "created_at": doc.created_at.isoformat(),
                }
            )

        simp_items, _ = self._simplify.list_history(
            user_id=user_id, page=1, page_size=20
        )
        for item in simp_items:
            sources.append(
                {
                    "source_type": LensSourceType.SIMPLIFY_RESULT.value,
                    "source_id": str(item.id),
                    "title": f"Simplified ({item.simplification_mode})",
                    "subtitle": item.simplified_preview[:90],
                    "page_count": 1,
                    "created_at": item.created_at.isoformat(),
                }
            )

        notes, _ = self._notes.list_for_user(user_id=user_id, page=1, page_size=20)
        for note in notes:
            sources.append(
                {
                    "source_type": LensSourceType.NOTE.value,
                    "source_id": str(note.id),
                    "title": note.title,
                    "subtitle": f"Note ({note.template_type})",
                    "page_count": None,
                    "created_at": note.updated_at.isoformat(),
                }
            )

        vocab_entries, _ = self._vocab.list_entries(
            user_id=user_id, page=1, page_size=20, saved_only=True
        )
        for v in vocab_entries:
            sources.append(
                {
                    "source_type": LensSourceType.VOCABULARY_ENTRY.value,
                    "source_id": str(v.id),
                    "title": f"{v.word} ({v.part_of_speech or 'word'})",
                    "subtitle": (v.simple_definition or "")[:90],
                    "page_count": None,
                    "created_at": v.updated_at.isoformat(),
                }
            )
        return sources

    def get_source_preview(
        self,
        *,
        user_id: UUID,
        source_type: LensSourceType,
        source_id: UUID,
        page_number: int | None = None,
    ) -> dict[str, Any]:
        if source_type in {LensSourceType.READER_DOCUMENT, LensSourceType.READER_PAGE}:
            reader = ReadingService(self._db)
            doc, pages = reader.get_document_content(
                document_id=source_id, user_id=user_id
            )
            if doc.processing_status != "completed":
                raise InvalidLensInput(
                    f"Document '{doc.original_filename}' extraction is '{doc.processing_status}'. Wait for completion or retry extraction in BLOOM READER first."
                )
            if page_number is not None:
                page = reader.get_document_page(
                    document_id=source_id, page_number=page_number, user_id=user_id
                )
                text = page.extracted_text or ""
            else:
                text = "\n\n".join(
                    f"[Page {p.page_number}]\n{p.extracted_text}"
                    for p in pages
                    if p.extracted_text
                )
            return {
                "source_type": source_type.value,
                "source_id": str(doc.id),
                "source_document_id": str(doc.id),
                "title": doc.original_filename,
                "page_count": doc.page_count,
                "page_number": page_number,
                "preview_text": text[:1200],
                "full_text": text,
                "metadata": {
                    "format": doc.original_format,
                    "language": doc.language,
                    **_measure_source_stats(text),
                },
            }

        if source_type == LensSourceType.SIMPLIFY_RESULT:
            res = self._simplify.get_result(result_id=source_id, user_id=user_id)
            return {
                "source_type": source_type.value,
                "source_id": str(res.id),
                "source_document_id": (
                    str(res.source_document_id) if res.source_document_id else None
                ),
                "title": f"Simplified Reading ({res.simplification_mode})",
                "page_count": 1,
                "page_number": res.source_page_number,
                "preview_text": res.simplified_text[:1200],
                "full_text": res.simplified_text,
                "metadata": {
                    "simplification_mode": res.simplification_mode,
                    "original_text": (res.original_text or "")[:1200],
                    "simplified_text": (res.simplified_text or "")[:1200],
                    **_measure_source_stats(res.simplified_text),
                },
            }

        if source_type == LensSourceType.NOTE:
            note = self._notes.get_owned_or_raise(source_id, user_id)
            plain = html_to_plain_text(note.content)
            return {
                "source_type": source_type.value,
                "source_id": str(note.id),
                "source_document_id": None,
                "title": note.title,
                "page_count": None,
                "page_number": None,
                "preview_text": plain[:1200],
                "full_text": plain,
                "metadata": {
                    "template_type": note.template_type,
                    **_measure_source_stats(plain),
                },
            }

        if source_type == LensSourceType.VOCABULARY_ENTRY:
            entry = self._vocab.get_owned(entry_id=source_id, user_id=user_id)
            parts = [
                f"Word: {entry.word} ({entry.part_of_speech or 'term'})",
                f"Simple definition: {entry.simple_definition}",
            ]
            if entry.detailed_definition:
                parts.append(f"Detailed definition: {entry.detailed_definition}")
            if entry.context_sentence:
                parts.append(f"Context sentence: {entry.context_sentence}")
            if entry.context_meaning:
                parts.append(f"Meaning in context: {entry.context_meaning}")
            for ex_key in ("simple", "everyday", "context_specific"):
                ex_val = (entry.example_sentences or {}).get(ex_key)
                if ex_val:
                    parts.append(f"Example ({ex_key}): {ex_val}")
            composed = "\n".join(parts)
            return {
                "source_type": source_type.value,
                "source_id": str(entry.id),
                "source_document_id": (
                    str(entry.source_document_id) if entry.source_document_id else None
                ),
                "title": f"Vocabulary: {entry.word}",
                "page_count": None,
                "page_number": entry.source_page_number,
                "preview_text": composed[:1200],
                "full_text": composed,
                "metadata": {
                    "word": entry.word,
                    "part_of_speech": entry.part_of_speech,
                    **_measure_source_stats(composed),
                },
            }

        raise LensSourceNotFound()

    def resolve_for_job(
        self,
        *,
        user_id: UUID,
        source_type: LensSourceType,
        source_id: UUID | None,
        page_number: int | None,
        source_text: str | None,
        source_title: str | None,
        selection_boundaries: dict[str, Any] | None = None,
    ) -> tuple[str, str, UUID | None, int | None, dict[str, Any]]:
        """
        Resolve authoritative text + provenance metadata for a Lens job.
        Returns (cleaned_text, title, source_document_id, resolved_page, source_metadata).
        """
        meta: dict[str, Any] = {
            "source_type": source_type.value,
            "origin": "user_supplied",
        }
        if selection_boundaries:
            meta["selection_boundaries"] = selection_boundaries

        resolved_doc_id: UUID | None = None
        resolved_page: int | None = page_number
        resolved_title = (source_title or "").strip()

        if source_id is not None and source_type in {
            LensSourceType.READER_DOCUMENT,
            LensSourceType.READER_PAGE,
            LensSourceType.SIMPLIFY_RESULT,
            LensSourceType.NOTE,
            LensSourceType.VOCABULARY_ENTRY,
        }:
            preview = self.get_source_preview(
                user_id=user_id,
                source_type=source_type,
                source_id=source_id,
                page_number=page_number,
            )
            text_candidate = (
                source_text.strip()
                if source_text and source_text.strip()
                else preview["full_text"]
            )
            cleaned = validate_lens_source_text(
                source_text=text_candidate,
                settings=self._settings,
                source_type=source_type,
            )
            resolved_title = resolved_title or preview["title"]
            if preview["source_document_id"]:
                resolved_doc_id = UUID(preview["source_document_id"])
            resolved_page = preview["page_number"]
            meta.update(preview["metadata"])
            meta.update(_measure_source_stats(cleaned))
            meta["origin"] = "authorized_feature_record"
            meta["source_document_id"] = (
                str(resolved_doc_id) if resolved_doc_id else None
            )
            meta["page_number"] = resolved_page
            return cleaned, resolved_title[:255], resolved_doc_id, resolved_page, meta

        if source_type in {
            LensSourceType.SELECTED_TEXT,
            LensSourceType.WEBPAGE_TEXT,
            LensSourceType.TEXT,
        }:
            if not source_text or not source_text.strip():
                raise InvalidLensInput(
                    "Provide source_text when transforming selected, webpage, or plain text."
                )
            cleaned = validate_lens_source_text(
                source_text=source_text,
                settings=self._settings,
                source_type=source_type,
            )
            meta.update(_measure_source_stats(cleaned))
            if not resolved_title:
                resolved_title = (
                    "Webpage Selection"
                    if source_type == LensSourceType.WEBPAGE_TEXT
                    else "Study Passage"
                )
            return cleaned, resolved_title[:255], None, None, meta

        raise InvalidLensInput(
            "Provide a valid source_id or source_text for the selected source_type."
        )


__all__ = ["LensSourceDiscoveryService"]
