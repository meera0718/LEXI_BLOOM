"""Repositories for BLOOM_VOICE preferences, sessions, and events."""

from datetime import datetime, timezone
from uuid import UUID

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from BLOOM_VOICE.backend.exceptions import VoiceAccessDenied, VoiceSessionNotFound
from BLOOM_VOICE.backend.models import (
    VoicePreference,
    VoiceSession,
    VoiceSessionEvent,
)


class VoicePreferenceRepository:
    def __init__(self, db: Session) -> None:
        self.db = db

    def get_or_create_default(self, user_id: UUID) -> VoicePreference:
        pref = self.db.scalar(
            select(VoicePreference).where(VoicePreference.user_id == user_id)
        )
        if pref is not None:
            return pref
        pref = VoicePreference(user_id=user_id)
        self.db.add(pref)
        self.db.flush()
        return pref

    def update_fields(
        self, pref: VoicePreference, updates: dict[str, object]
    ) -> VoicePreference:
        for k, v in updates.items():
            setattr(pref, k, v)
        pref.updated_at = datetime.now(timezone.utc)
        self.db.flush()
        return pref


class VoiceSessionRepository:
    def __init__(self, db: Session) -> None:
        self.db = db

    def create(self, session: VoiceSession) -> VoiceSession:
        self.db.add(session)
        self.db.flush()
        return session

    def get_owned_or_raise(self, session_id: UUID, user_id: UUID) -> VoiceSession:
        row = self.db.get(VoiceSession, session_id)
        if row is None:
            raise VoiceSessionNotFound()
        if row.user_id != user_id:
            raise VoiceAccessDenied()
        return row

    def list_for_user(
        self, *, user_id: UUID, page: int = 1, page_size: int = 20
    ) -> tuple[list[VoiceSession], int]:
        total = int(
            self.db.scalar(
                select(func.count())
                .select_from(VoiceSession)
                .where(VoiceSession.user_id == user_id)
            )
            or 0
        )
        offset = (page - 1) * page_size
        items = list(
            self.db.scalars(
                select(VoiceSession)
                .where(VoiceSession.user_id == user_id)
                .order_by(VoiceSession.updated_at.desc())
                .offset(offset)
                .limit(page_size)
            ).all()
        )
        return items, total

    def add_event(self, event: VoiceSessionEvent) -> VoiceSessionEvent:
        self.db.add(event)
        self.db.flush()
        return event

    def delete(self, session: VoiceSession) -> None:
        self.db.delete(session)
        self.db.flush()


__all__ = ["VoicePreferenceRepository", "VoiceSessionRepository"]
