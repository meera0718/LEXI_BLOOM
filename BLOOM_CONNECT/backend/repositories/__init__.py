"""Repositories for BLOOM_CONNECT sessions, preferences, and real activity aggregation."""

from datetime import datetime, timezone
from urllib.parse import urlparse
from uuid import UUID

from sqlalchemy import desc, select
from sqlalchemy.orm import Session, selectinload

from BLOOM_CONNECT.backend.models import ConnectPreference, ConnectSession
from BLOOM_CONNECT.backend.schemas import (
    ConnectActivityItemResponse,
    ConnectCapturedSourceItem,
    ConnectLibraryItemResponse,
)
from BLOOM_LENS.backend.models import LensJob
from BLOOM_NOTES.backend.models import Note
from BLOOM_QUIZ.backend.models import Quiz
from BLOOM_READER.backend.models import Document
from BLOOM_SIMPLIFY.backend.repositories import SimplificationResultRepository
from BLOOM_SIMPLIFY.backend.services import SimplifyHistoryService
from BLOOM_VISUAL.backend.models import Visualization
from BLOOM_VOICE.backend.models import VoiceSession
from BLOOM_WORDS.backend.models import VocabularyEntry


class ConnectSessionRepository:
    def __init__(self, db: Session) -> None:
        self._db = db

    def create(self, session: ConnectSession) -> ConnectSession:
        self._db.add(session)
        self._db.flush()
        return session

    def get_by_id_for_user(
        self, *, session_id: UUID, user_id: UUID
    ) -> ConnectSession | None:
        return self._db.scalar(
            select(ConnectSession).where(
                ConnectSession.id == session_id,
                ConnectSession.user_id == user_id,
            )
        )

    def get_by_token_hash(self, token_hash: str) -> ConnectSession | None:
        return self._db.scalar(
            select(ConnectSession).where(ConnectSession.refresh_token_hash == token_hash)
        )

    def list_active_for_user(self, user_id: UUID) -> list[ConnectSession]:
        now = datetime.now(timezone.utc)
        rows = self._db.scalars(
            select(ConnectSession)
            .where(
                ConnectSession.user_id == user_id,
                ConnectSession.revoked_at.is_(None),
                ConnectSession.expires_at > now,
            )
            .order_by(desc(ConnectSession.last_active_at))
            .limit(10)
        )
        return list(rows)


class ConnectPreferenceRepository:
    def __init__(self, db: Session) -> None:
        self._db = db

    def get_by_user(self, user_id: UUID) -> ConnectPreference | None:
        return self._db.scalar(
            select(ConnectPreference).where(ConnectPreference.user_id == user_id)
        )

    def create(self, pref: ConnectPreference) -> ConnectPreference:
        self._db.add(pref)
        self._db.flush()
        return pref


class ConnectActivityRepository:
    """Aggregates real persisted recent items across all eight user-owned LEXI BLOOM features."""

    def __init__(self, db: Session) -> None:
        self._db = db

    def list_recent(
        self, *, user_id: UUID, limit: int = 12
    ) -> list[ConnectActivityItemResponse]:
        per_feature = max(2, min(limit, 5))
        items: list[ConnectActivityItemResponse] = []

        docs = self._db.scalars(
            select(Document)
            .where(Document.user_id == user_id, Document.deleted_at.is_(None))
            .order_by(desc(Document.created_at))
            .limit(per_feature)
        )
        for doc in docs:
            items.append(
                ConnectActivityItemResponse(
                    feature="reader",
                    item_id=str(doc.id),
                    title=doc.original_filename,
                    subtitle=f"{doc.original_format.upper()} · {doc.page_count or 1} page(s)",
                    status=doc.processing_status,
                    created_at=doc.created_at,
                    app_path=f"/reader?docId={doc.id}",
                )
            )

        simps, _ = SimplifyHistoryService(self._db).list_history(
            user_id=user_id, page=1, page_size=per_feature
        )
        for simp in simps:
            items.append(
                ConnectActivityItemResponse(
                    feature="simplify",
                    item_id=str(simp.id),
                    title=f"Simplified ({simp.simplification_mode})",
                    subtitle=simp.simplified_preview[:70] or "Simplified explanation",
                    status="completed",
                    created_at=simp.created_at,
                    app_path=f"/simplify?resultId={simp.id}",
                )
            )

        voice_rows = self._db.scalars(
            select(VoiceSession)
            .where(VoiceSession.user_id == user_id)
            .order_by(desc(VoiceSession.updated_at))
            .limit(per_feature)
        )
        for vs in voice_rows:
            items.append(
                ConnectActivityItemResponse(
                    feature="voice",
                    item_id=str(vs.id),
                    title=vs.session_title,
                    subtitle=f"{vs.current_sentence_index + 1}/{vs.total_sentences} sentences",
                    status=vs.playback_status,
                    created_at=vs.updated_at,
                    app_path="/voice",
                )
            )

        visuals = self._db.scalars(
            select(Visualization)
            .where(Visualization.user_id == user_id)
            .order_by(desc(Visualization.updated_at))
            .limit(per_feature)
        )
        for viz in visuals:
            items.append(
                ConnectActivityItemResponse(
                    feature="visual",
                    item_id=str(viz.id),
                    title=viz.title,
                    subtitle=viz.diagram_type.replace("_", " "),
                    status=viz.status,
                    created_at=viz.updated_at,
                    app_path=f"/visual?visualizationId={viz.id}",
                )
            )

        quizzes = self._db.scalars(
            select(Quiz)
            .where(Quiz.user_id == user_id)
            .order_by(desc(Quiz.created_at))
            .limit(per_feature)
        )
        for quiz in quizzes:
            items.append(
                ConnectActivityItemResponse(
                    feature="quiz",
                    item_id=str(quiz.id),
                    title=quiz.title,
                    subtitle=f"{quiz.question_count} questions · {quiz.difficulty}",
                    status=quiz.status,
                    created_at=quiz.created_at,
                    app_path=f"/quiz?quizId={quiz.id}",
                )
            )

        words = self._db.scalars(
            select(VocabularyEntry)
            .where(VocabularyEntry.user_id == user_id)
            .order_by(desc(VocabularyEntry.updated_at))
            .limit(per_feature)
        )
        for word in words:
            items.append(
                ConnectActivityItemResponse(
                    feature="words",
                    item_id=str(word.id),
                    title=word.word,
                    subtitle=word.simple_definition[:70],
                    status="saved" if word.is_saved else "explored",
                    created_at=word.updated_at,
                    app_path=f"/words?entryId={word.id}",
                )
            )

        notes = self._db.scalars(
            select(Note)
            .where(Note.user_id == user_id, Note.is_archived.is_(False))
            .order_by(desc(Note.updated_at))
            .limit(per_feature)
        )
        for note in notes:
            items.append(
                ConnectActivityItemResponse(
                    feature="notes",
                    item_id=str(note.id),
                    title=note.title,
                    subtitle=note.template_type.replace("_", " "),
                    status="saved",
                    created_at=note.updated_at,
                    app_path=f"/notes?noteId={note.id}",
                )
            )

        jobs = self._db.scalars(
            select(LensJob)
            .where(LensJob.user_id == user_id)
            .order_by(desc(LensJob.created_at))
            .limit(per_feature)
        )
        for job in jobs:
            items.append(
                ConnectActivityItemResponse(
                    feature="lens",
                    item_id=str(job.id),
                    title=job.source_title,
                    subtitle=f"{len(job.selected_transformations)} transformation(s)",
                    status=job.status,
                    created_at=job.created_at,
                    app_path=f"/lens?jobId={job.id}",
                )
            )

        items.sort(key=lambda item: item.created_at, reverse=True)
        return items[:limit]

    def list_captured_sources(
        self, *, user_id: UUID, limit: int = 15
    ) -> list[ConnectCapturedSourceItem]:
        docs = self._db.scalars(
            select(Document)
            .options(selectinload(Document.pages))
            .where(Document.user_id == user_id, Document.deleted_at.is_(None))
            .order_by(desc(Document.created_at))
            .limit(40)
        )
        captured: list[ConnectCapturedSourceItem] = []
        for doc in docs:
            meta = (doc.processing_metadata or {}).get("connect_source")
            if not isinstance(meta, dict) or not meta.get("source_url"):
                continue
            page_texts = [p.extracted_text for p in doc.pages if p.extracted_text]
            body = "\n\n".join(page_texts).strip()
            # Strip metadata header lines prepended during ingest
            if body.startswith("Title:") and "\n\n" in body:
                body = body.split("\n\n", 1)[1].strip()
            src_url = str(meta.get("source_url") or "")
            domain = urlparse(src_url).hostname or ""
            captured.append(
                ConnectCapturedSourceItem(
                    document_id=doc.id,
                    title=str(meta.get("page_title") or doc.original_filename),
                    source_url=src_url,
                    domain=domain,
                    source_mode=str(meta.get("source_mode") or "selected_text"),
                    source_type=str(meta.get("source_type") or "webpage"),
                    capture_status=doc.processing_status,
                    character_count=len(body),
                    extracted_text=body,
                    captured_at=doc.created_at,
                    adapter_id=(
                        str(meta["adapter_id"]) if meta.get("adapter_id") else None
                    ),
                )
            )
            if len(captured) >= limit:
                break
        return captured

    def list_library(
        self, *, user_id: UUID, limit_per_category: int = 12
    ) -> list[ConnectLibraryItemResponse]:
        items: list[ConnectLibraryItemResponse] = []

        docs = self._db.scalars(
            select(Document)
            .where(Document.user_id == user_id, Document.deleted_at.is_(None))
            .order_by(desc(Document.created_at))
            .limit(limit_per_category * 2)
        )
        captured_ct = 0
        reader_ct = 0
        for doc in docs:
            conn_meta = (doc.processing_metadata or {}).get("connect_source")
            is_web = isinstance(conn_meta, dict) and bool(conn_meta.get("source_url"))
            if is_web and captured_ct < limit_per_category:
                captured_ct += 1
                src_url = str(conn_meta.get("source_url") or "")
                domain = urlparse(src_url).hostname or src_url
                items.append(
                    ConnectLibraryItemResponse(
                        category="captured_webpages",
                        feature="reader",
                        item_id=str(doc.id),
                        title=str(conn_meta.get("page_title") or doc.original_filename),
                        source_website=domain,
                        content_type=str(conn_meta.get("source_type") or "webpage"),
                        status=doc.processing_status,
                        created_at=doc.created_at,
                        last_activity=doc.updated_at,
                        app_path=f"/reader?docId={doc.id}",
                    )
                )
            elif not is_web and reader_ct < limit_per_category:
                reader_ct += 1
                items.append(
                    ConnectLibraryItemResponse(
                        category="reader_documents",
                        feature="reader",
                        item_id=str(doc.id),
                        title=doc.original_filename,
                        source_website=None,
                        content_type=f"{doc.original_format.upper()} document",
                        status=doc.processing_status,
                        created_at=doc.created_at,
                        last_activity=doc.updated_at,
                        app_path=f"/reader?docId={doc.id}",
                    )
                )

        simp_rows, _ = SimplificationResultRepository(self._db).list_history_for_user(
            user_id=user_id, page=1, page_size=limit_per_category
        )
        for simp in simp_rows:
            items.append(
                ConnectLibraryItemResponse(
                    category="simplifications",
                    feature="simplify",
                    item_id=str(simp.id),
                    title=f"Simplified ({simp.simplification_mode}): {(simp.simplified_text or '')[:55]}",
                    source_website=None,
                    content_type=f"Simplification ({simp.simplification_mode})",
                    status="completed",
                    created_at=simp.created_at,
                    last_activity=simp.created_at,
                    app_path=f"/simplify?resultId={simp.id}",
                )
            )

        visuals = self._db.scalars(
            select(Visualization)
            .where(Visualization.user_id == user_id)
            .order_by(desc(Visualization.updated_at))
            .limit(limit_per_category)
        )
        for viz in visuals:
            items.append(
                ConnectLibraryItemResponse(
                    category="visuals",
                    feature="visual",
                    item_id=str(viz.id),
                    title=viz.title,
                    source_website=None,
                    content_type=viz.diagram_type.replace("_", " ").title(),
                    status=viz.status,
                    created_at=viz.created_at,
                    last_activity=viz.updated_at,
                    app_path=f"/visual?visualizationId={viz.id}",
                )
            )

        quizzes = self._db.scalars(
            select(Quiz)
            .where(Quiz.user_id == user_id)
            .order_by(desc(Quiz.created_at))
            .limit(limit_per_category)
        )
        for quiz in quizzes:
            items.append(
                ConnectLibraryItemResponse(
                    category="quizzes",
                    feature="quiz",
                    item_id=str(quiz.id),
                    title=quiz.title,
                    source_website=None,
                    content_type=f"Quiz ({quiz.question_count} questions)",
                    status=quiz.status,
                    created_at=quiz.created_at,
                    last_activity=quiz.updated_at,
                    app_path=f"/quiz?quizId={quiz.id}",
                )
            )

        words = self._db.scalars(
            select(VocabularyEntry)
            .where(VocabularyEntry.user_id == user_id)
            .order_by(desc(VocabularyEntry.updated_at))
            .limit(limit_per_category)
        )
        for word in words:
            items.append(
                ConnectLibraryItemResponse(
                    category="vocabulary",
                    feature="words",
                    item_id=str(word.id),
                    title=word.word,
                    source_website=None,
                    content_type=word.part_of_speech or "Vocabulary",
                    status="saved" if word.is_saved else "explored",
                    created_at=word.created_at,
                    last_activity=word.updated_at,
                    app_path=f"/words?entryId={word.id}",
                )
            )

        notes = self._db.scalars(
            select(Note)
            .where(Note.user_id == user_id, Note.is_archived.is_(False))
            .order_by(desc(Note.updated_at))
            .limit(limit_per_category)
        )
        for note in notes:
            items.append(
                ConnectLibraryItemResponse(
                    category="notes",
                    feature="notes",
                    item_id=str(note.id),
                    title=note.title,
                    source_website=None,
                    content_type=f"Note ({note.template_type})",
                    status="saved",
                    created_at=note.created_at,
                    last_activity=note.updated_at,
                    app_path=f"/notes?noteId={note.id}",
                )
            )

        jobs = self._db.scalars(
            select(LensJob)
            .where(LensJob.user_id == user_id)
            .order_by(desc(LensJob.created_at))
            .limit(limit_per_category)
        )
        for job in jobs:
            items.append(
                ConnectLibraryItemResponse(
                    category="learning_packs",
                    feature="lens",
                    item_id=str(job.id),
                    title=job.source_title,
                    source_website=None,
                    content_type=f"Learning Pack ({len(job.selected_transformations)} outputs)",
                    status=job.status,
                    created_at=job.created_at,
                    last_activity=job.completed_at or job.created_at,
                    app_path=f"/lens?jobId={job.id}",
                )
            )

        items.sort(key=lambda item: item.last_activity, reverse=True)
        return items


__all__ = [
    "ConnectActivityRepository",
    "ConnectPreferenceRepository",
    "ConnectSessionRepository",
]
