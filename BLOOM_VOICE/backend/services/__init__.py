"""Service layer for BLOOM_VOICE preferences and guided listening sessions."""

from datetime import datetime, timezone
from uuid import UUID

from sqlalchemy.orm import Session

from BLOOM_READER.backend.services import ReadingService
from BLOOM_SIMPLIFY.backend.services import SimplifyHistoryService
from BLOOM_VOICE.backend.exceptions import InvalidVoiceSession
from BLOOM_VOICE.backend.models import (
    VoicePreference,
    VoiceSession,
    VoiceSessionEvent,
)
from BLOOM_VOICE.backend.repositories import (
    VoicePreferenceRepository,
    VoiceSessionRepository,
)
from BLOOM_VOICE.backend.schemas import (
    VoicePreferenceUpdateRequest,
    VoiceSessionCreateRequest,
    VoiceSessionProgressRequest,
    VoiceSessionResponse,
    VoiceSessionUpdateRequest,
)
from BLOOM_VOICE.backend.types import (
    VoiceEventType,
    VoicePlaybackStatus,
    VoiceSourceType,
)


class VoicePreferenceService:
    def __init__(self, db: Session) -> None:
        self._db = db
        self._repo = VoicePreferenceRepository(db)

    def get_preferences(self, *, user_id: UUID) -> VoicePreference:
        pref = self._repo.get_or_create_default(user_id)
        self._db.commit()
        self._db.refresh(pref)
        return pref

    def update_preferences(
        self, *, user_id: UUID, payload: VoicePreferenceUpdateRequest
    ) -> VoicePreference:
        pref = self._repo.get_or_create_default(user_id)
        updates = payload.model_dump(exclude_unset=True)
        if updates:
            self._repo.update_fields(pref, updates)
        self._db.commit()
        self._db.refresh(pref)
        return pref


class VoiceSessionService:
    def __init__(self, db: Session) -> None:
        self._db = db
        self._repo = VoiceSessionRepository(db)

    def _resolve_authorized_source_text(
        self,
        *,
        user_id: UUID,
        source_type: str,
        source_document_id: UUID | None,
        source_result_id: UUID | None,
        source_page_number: int | None,
    ) -> str | None:
        if source_type == VoiceSourceType.READER_DOCUMENT.value and source_document_id:
            reader = ReadingService(self._db)
            if source_page_number is not None:
                page = reader.get_document_page(
                    document_id=source_document_id,
                    page_number=source_page_number,
                    user_id=user_id,
                )
                return page.extracted_text
            _doc, pages = reader.get_document_content(
                document_id=source_document_id, user_id=user_id
            )
            return "\n\n".join(p.extracted_text for p in pages if p.extracted_text).strip()

        if source_type == VoiceSourceType.SIMPLIFY_RESULT.value and source_result_id:
            simplify = SimplifyHistoryService(self._db)
            res = simplify.get_result(result_id=source_result_id, user_id=user_id)
            return res.simplified_text

        return None

    def create_session(
        self, *, user_id: UUID, payload: VoiceSessionCreateRequest
    ) -> VoiceSessionResponse:
        resolved_text = self._resolve_authorized_source_text(
            user_id=user_id,
            source_type=payload.source_type.value,
            source_document_id=payload.source_document_id,
            source_result_id=payload.source_result_id,
            source_page_number=payload.source_page_number,
        )

        row = VoiceSession(
            user_id=user_id,
            source_type=payload.source_type.value,
            source_document_id=payload.source_document_id,
            source_result_id=payload.source_result_id,
            source_page_number=payload.source_page_number,
            session_title=payload.session_title.strip(),
            total_sentences=payload.total_sentences,
            current_sentence_index=0,
            progress_percentage=0.0,
            playback_status=VoicePlaybackStatus.READY.value,
        )
        self._repo.create(row)
        self._db.commit()
        self._db.refresh(row)

        out = VoiceSessionResponse.model_validate(row)
        out.resolved_text = resolved_text
        return out

    def list_sessions(
        self, *, user_id: UUID, page: int = 1, page_size: int = 20
    ) -> tuple[list[VoiceSession], int]:
        return self._repo.list_for_user(
            user_id=user_id, page=page, page_size=page_size
        )

    def get_session(
        self, *, session_id: UUID, user_id: UUID, include_text: bool = True
    ) -> VoiceSessionResponse:
        row = self._repo.get_owned_or_raise(session_id, user_id)
        out = VoiceSessionResponse.model_validate(row)
        if include_text:
            try:
                out.resolved_text = self._resolve_authorized_source_text(
                    user_id=user_id,
                    source_type=row.source_type,
                    source_document_id=row.source_document_id,
                    source_result_id=row.source_result_id,
                    source_page_number=row.source_page_number,
                )
            except Exception:
                # Source document may have been deleted; keep session metadata accessible
                out.resolved_text = None
        return out

    def update_session(
        self,
        *,
        session_id: UUID,
        user_id: UUID,
        payload: VoiceSessionUpdateRequest,
    ) -> VoiceSession:
        row = self._repo.get_owned_or_raise(session_id, user_id)
        if payload.session_title is not None:
            row.session_title = payload.session_title.strip()
        if payload.playback_status is not None:
            row.playback_status = payload.playback_status.value
            if payload.playback_status == VoicePlaybackStatus.PLAYING and row.started_at is None:
                row.started_at = datetime.now(timezone.utc)
        row.updated_at = datetime.now(timezone.utc)
        self._db.commit()
        self._db.refresh(row)
        return row

    def update_progress(
        self,
        *,
        session_id: UUID,
        user_id: UUID,
        payload: VoiceSessionProgressRequest,
    ) -> VoiceSession:
        row = self._repo.get_owned_or_raise(session_id, user_id)
        if payload.current_sentence_index >= row.total_sentences:
            raise InvalidVoiceSession(
                f"current_sentence_index ({payload.current_sentence_index}) must be less than total_sentences ({row.total_sentences})."
            )

        now = datetime.now(timezone.utc)
        row.current_sentence_index = payload.current_sentence_index
        row.progress_percentage = round(
            ((payload.current_sentence_index + 1) / max(row.total_sentences, 1)) * 100.0,
            2,
        )
        row.last_position_at = now
        if row.started_at is None:
            row.started_at = now
        if payload.playback_status is not None:
            row.playback_status = payload.playback_status.value
        row.updated_at = now

        event_type = (
            payload.event_type.value
            if payload.event_type is not None
            else VoiceEventType.SENTENCE_CHANGED.value
        )
        self._repo.add_event(
            VoiceSessionEvent(
                session_id=row.id,
                event_type=event_type,
                sentence_index=payload.current_sentence_index,
                event_metadata=payload.event_metadata,
            )
        )
        self._db.commit()
        self._db.refresh(row)
        return row

    def complete_session(self, *, session_id: UUID, user_id: UUID) -> VoiceSession:
        row = self._repo.get_owned_or_raise(session_id, user_id)
        now = datetime.now(timezone.utc)
        row.current_sentence_index = max(0, row.total_sentences - 1)
        row.progress_percentage = 100.0
        row.playback_status = VoicePlaybackStatus.COMPLETED.value
        row.last_position_at = now
        row.completed_at = now
        if row.started_at is None:
            row.started_at = now
        row.updated_at = now

        self._repo.add_event(
            VoiceSessionEvent(
                session_id=row.id,
                event_type=VoiceEventType.COMPLETED.value,
                sentence_index=row.current_sentence_index,
            )
        )
        self._db.commit()
        self._db.refresh(row)
        return row

    def delete_session(self, *, session_id: UUID, user_id: UUID) -> None:
        row = self._repo.get_owned_or_raise(session_id, user_id)
        self._repo.delete(row)
        self._db.commit()


__all__ = ["VoicePreferenceService", "VoiceSessionService"]
