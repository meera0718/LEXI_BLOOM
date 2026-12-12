"""Repository for per-user ReadingPreference persistence."""

from datetime import datetime, timezone
from uuid import UUID

from sqlalchemy import select
from sqlalchemy.orm import Session

from BLOOM_READER.backend.models import ReadingPreference
from SHARED.preference_schemas import DEFAULT_READING_PREFERENCES


class ReadingPreferenceRepository:
    def __init__(self, db: Session) -> None:
        self.db = db

    def get_by_user_id(self, user_id: UUID) -> ReadingPreference | None:
        stmt = select(ReadingPreference).where(ReadingPreference.user_id == user_id)
        return self.db.scalar(stmt)

    def get_or_create_default(self, user_id: UUID) -> ReadingPreference:
        pref = self.get_by_user_id(user_id)
        if pref is not None:
            return pref
        pref = ReadingPreference(user_id=user_id, **DEFAULT_READING_PREFERENCES)
        self.db.add(pref)
        self.db.flush()
        return pref

    def update_fields(
        self, pref: ReadingPreference, updates: dict[str, object]
    ) -> ReadingPreference:
        for key, value in updates.items():
            setattr(pref, key, value)
        pref.updated_at = datetime.now(timezone.utc)
        self.db.flush()
        return pref

    def reset_to_defaults(self, user_id: UUID) -> ReadingPreference:
        pref = self.get_or_create_default(user_id)
        return self.update_fields(pref, dict(DEFAULT_READING_PREFERENCES))


__all__ = ["ReadingPreferenceRepository"]
