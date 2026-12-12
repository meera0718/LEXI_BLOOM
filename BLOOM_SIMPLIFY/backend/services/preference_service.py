"""Preference management service for BLOOM_SIMPLIFY."""

from uuid import UUID

from sqlalchemy.orm import Session

from BLOOM_SIMPLIFY.backend.models import SimplificationPreference
from BLOOM_SIMPLIFY.backend.repositories import SimplificationPreferenceRepository
from BLOOM_SIMPLIFY.backend.schemas import SimplificationPreferenceUpdateRequest


class SimplifyPreferenceService:
    def __init__(self, db: Session) -> None:
        self._db = db
        self._repo = SimplificationPreferenceRepository(db)

    def get_preferences(self, *, user_id: UUID) -> SimplificationPreference:
        pref = self._repo.get_or_create_default(user_id)
        self._db.commit()
        self._db.refresh(pref)
        return pref

    def update_preferences(
        self, *, user_id: UUID, payload: SimplificationPreferenceUpdateRequest
    ) -> SimplificationPreference:
        pref = self._repo.get_or_create_default(user_id)
        raw_updates = payload.model_dump(exclude_none=True)
        updates: dict[str, object] = {}
        for key, val in raw_updates.items():
            updates[key] = val.value if hasattr(val, "value") else val
        if updates:
            self._repo.update_fields(pref, updates)
        self._db.commit()
        self._db.refresh(pref)
        return pref


__all__ = ["SimplifyPreferenceService"]
