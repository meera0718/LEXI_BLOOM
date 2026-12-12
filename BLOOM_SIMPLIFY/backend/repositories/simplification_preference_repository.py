"""Repository for per-user SimplificationPreference persistence."""

from datetime import datetime, timezone
from uuid import UUID

from sqlalchemy import select
from sqlalchemy.orm import Session

from BLOOM_SIMPLIFY.backend.models import SimplificationPreference


class SimplificationPreferenceRepository:
    def __init__(self, db: Session) -> None:
        self.db = db

    def get_or_create_default(self, user_id: UUID) -> SimplificationPreference:
        pref = self.db.scalar(
            select(SimplificationPreference).where(
                SimplificationPreference.user_id == user_id
            )
        )
        if pref is not None:
            return pref
        pref = SimplificationPreference(user_id=user_id)
        self.db.add(pref)
        self.db.flush()
        return pref

    def update_fields(
        self, pref: SimplificationPreference, updates: dict[str, object]
    ) -> SimplificationPreference:
        for k, v in updates.items():
            setattr(pref, k, v)
        pref.updated_at = datetime.now(timezone.utc)
        self.db.flush()
        return pref


__all__ = ["SimplificationPreferenceRepository"]
