"""Service for managing per-user dyslexia-friendly reading preferences."""

from uuid import UUID

from sqlalchemy.orm import Session

from BLOOM_READER.backend.models import ReadingPreference
from BLOOM_READER.backend.repositories import ReadingPreferenceRepository
from BLOOM_READER.backend.schemas import ReadingPreferenceUpdateRequest


class ReadingPreferenceService:
    def __init__(self, db: Session) -> None:
        self._db = db
        self._repo = ReadingPreferenceRepository(db)

    def get_preferences(self, *, user_id: UUID) -> ReadingPreference:
        pref = self._repo.get_or_create_default(user_id)
        self._db.commit()
        self._db.refresh(pref)
        return pref

    def update_preferences(
        self, *, user_id: UUID, payload: ReadingPreferenceUpdateRequest
    ) -> ReadingPreference:
        pref = self._repo.get_or_create_default(user_id)
        updates = payload.model_dump(exclude_none=True)
        if updates:
            self._repo.update_fields(pref, updates)
        self._db.commit()
        self._db.refresh(pref)
        return pref

    def reset_preferences(self, *, user_id: UUID) -> ReadingPreference:
        pref = self._repo.reset_to_defaults(user_id)
        self._db.commit()
        self._db.refresh(pref)
        return pref


__all__ = ["ReadingPreferenceService"]
