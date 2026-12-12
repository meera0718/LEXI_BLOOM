"""Repositories for BLOOM_WORDS with strict user ownership enforcement."""

from datetime import datetime, timezone
from uuid import UUID

from sqlalchemy import func, or_, select
from sqlalchemy.orm import Session, selectinload

from BLOOM_WORDS.backend.exceptions import (
    FlashcardSessionNotFound,
    VocabularyCollectionConflict,
    VocabularyCollectionNotFound,
    WordEntryNotFound,
    WordsAccessDenied,
)
from BLOOM_WORDS.backend.models import (
    VocabularyCollection,
    VocabularyCollectionItem,
    VocabularyEntry,
    VocabularyFlashcardSession,
    VocabularyPreference,
    VocabularyReview,
)


class VocabularyEntryRepository:
    def __init__(self, db: Session) -> None:
        self.db = db

    def get_by_word_context(
        self,
        *,
        user_id: UUID,
        normalized_word: str,
        language: str,
        context_hash: str,
    ) -> VocabularyEntry | None:
        stmt = (
            select(VocabularyEntry)
            .options(selectinload(VocabularyEntry.collection_items))
            .where(
                VocabularyEntry.user_id == user_id,
                VocabularyEntry.normalized_word == normalized_word,
                VocabularyEntry.language == language,
                VocabularyEntry.context_hash == context_hash,
            )
        )
        return self.db.scalar(stmt)

    def get_owned(self, *, entry_id: UUID, user_id: UUID) -> VocabularyEntry:
        stmt = (
            select(VocabularyEntry)
            .options(selectinload(VocabularyEntry.collection_items))
            .where(VocabularyEntry.id == entry_id)
        )
        entry = self.db.scalar(stmt)
        if entry is None:
            raise WordEntryNotFound()
        if entry.user_id != user_id:
            raise WordsAccessDenied()
        return entry

    def get_many_owned(self, *, entry_ids: list[UUID], user_id: UUID) -> list[VocabularyEntry]:
        if not entry_ids:
            return []
        stmt = (
            select(VocabularyEntry)
            .options(selectinload(VocabularyEntry.collection_items))
            .where(
                VocabularyEntry.id.in_(entry_ids),
                VocabularyEntry.user_id == user_id,
            )
        )
        rows = list(self.db.scalars(stmt).all())
        by_id = {row.id: row for row in rows}
        return [by_id[eid] for eid in entry_ids if eid in by_id]

    def list_entries(
        self,
        *,
        user_id: UUID,
        page: int = 1,
        page_size: int = 20,
        saved_only: bool | None = None,
        difficult_only: bool | None = None,
        review_status: str | None = None,
        category: str | None = None,
        collection_id: UUID | None = None,
        search: str | None = None,
        due_only: bool = False,
    ) -> tuple[list[VocabularyEntry], int]:
        stmt = (
            select(VocabularyEntry)
            .options(selectinload(VocabularyEntry.collection_items))
            .where(VocabularyEntry.user_id == user_id)
        )
        if saved_only is True:
            stmt = stmt.where(VocabularyEntry.is_saved.is_(True))
        elif saved_only is False:
            stmt = stmt.where(VocabularyEntry.is_saved.is_(False))
        if difficult_only is True:
            stmt = stmt.where(VocabularyEntry.is_difficult.is_(True))
        if review_status:
            stmt = stmt.where(VocabularyEntry.review_status == review_status)
        if category:
            stmt = stmt.where(VocabularyEntry.category.ilike(category))
        if collection_id is not None:
            stmt = stmt.join(
                VocabularyCollectionItem,
                VocabularyCollectionItem.entry_id == VocabularyEntry.id,
            ).where(VocabularyCollectionItem.collection_id == collection_id)
        if search:
            pattern = f"%{search.strip()}%"
            stmt = stmt.where(
                or_(
                    VocabularyEntry.word.ilike(pattern),
                    VocabularyEntry.simple_definition.ilike(pattern),
                    VocabularyEntry.context_sentence.ilike(pattern),
                )
            )
        if due_only:
            now = datetime.now(timezone.utc)
            stmt = stmt.where(
                or_(
                    VocabularyEntry.next_review_at.is_(None),
                    VocabularyEntry.next_review_at <= now,
                )
            )

        count_stmt = select(func.count()).select_from(stmt.subquery())
        total = int(self.db.scalar(count_stmt) or 0)
        rows = list(
            self.db.scalars(
                stmt.order_by(VocabularyEntry.updated_at.desc())
                .offset((page - 1) * page_size)
                .limit(page_size)
            ).all()
        )
        return rows, total

    def create(self, entry: VocabularyEntry) -> VocabularyEntry:
        self.db.add(entry)
        self.db.commit()
        self.db.refresh(entry)
        return self.get_owned(entry_id=entry.id, user_id=entry.user_id)

    def save(self, entry: VocabularyEntry) -> VocabularyEntry:
        self.db.add(entry)
        self.db.commit()
        return self.get_owned(entry_id=entry.id, user_id=entry.user_id)

    def delete(self, entry: VocabularyEntry) -> None:
        self.db.delete(entry)
        self.db.commit()


class VocabularyCollectionRepository:
    def __init__(self, db: Session) -> None:
        self.db = db

    def get_owned(self, *, collection_id: UUID, user_id: UUID) -> VocabularyCollection:
        stmt = (
            select(VocabularyCollection)
            .options(selectinload(VocabularyCollection.items))
            .where(VocabularyCollection.id == collection_id)
        )
        col = self.db.scalar(stmt)
        if col is None:
            raise VocabularyCollectionNotFound()
        if col.user_id != user_id:
            raise WordsAccessDenied()
        return col

    def list_owned(self, *, user_id: UUID) -> list[VocabularyCollection]:
        stmt = (
            select(VocabularyCollection)
            .options(selectinload(VocabularyCollection.items))
            .where(VocabularyCollection.user_id == user_id)
            .order_by(VocabularyCollection.name.asc())
        )
        return list(self.db.scalars(stmt).all())

    def get_by_name(self, *, user_id: UUID, name: str) -> VocabularyCollection | None:
        return self.db.scalar(
            select(VocabularyCollection).where(
                VocabularyCollection.user_id == user_id,
                func.lower(VocabularyCollection.name) == name.strip().lower(),
            )
        )

    def create(self, col: VocabularyCollection) -> VocabularyCollection:
        existing = self.get_by_name(user_id=col.user_id, name=col.name)
        if existing is not None:
            raise VocabularyCollectionConflict(
                f"Collection '{col.name}' already exists."
            )
        self.db.add(col)
        self.db.commit()
        return self.get_owned(collection_id=col.id, user_id=col.user_id)

    def save(self, col: VocabularyCollection) -> VocabularyCollection:
        self.db.add(col)
        self.db.commit()
        return self.get_owned(collection_id=col.id, user_id=col.user_id)

    def delete(self, col: VocabularyCollection) -> None:
        self.db.delete(col)
        self.db.commit()

    def attach_entry(
        self,
        *,
        collection: VocabularyCollection,
        entry_id: UUID,
    ) -> VocabularyCollection:
        existing = self.db.scalar(
            select(VocabularyCollectionItem).where(
                VocabularyCollectionItem.collection_id == collection.id,
                VocabularyCollectionItem.entry_id == entry_id,
            )
        )
        if existing is None:
            self.db.add(
                VocabularyCollectionItem(collection_id=collection.id, entry_id=entry_id)
            )
            self.db.commit()
        return self.get_owned(collection_id=collection.id, user_id=collection.user_id)

    def detach_entry(
        self,
        *,
        collection: VocabularyCollection,
        entry_id: UUID,
    ) -> VocabularyCollection:
        existing = self.db.scalar(
            select(VocabularyCollectionItem).where(
                VocabularyCollectionItem.collection_id == collection.id,
                VocabularyCollectionItem.entry_id == entry_id,
            )
        )
        if existing is not None:
            self.db.delete(existing)
            self.db.commit()
        return self.get_owned(collection_id=collection.id, user_id=collection.user_id)


class FlashcardAndReviewRepository:
    def __init__(self, db: Session) -> None:
        self.db = db

    def get_session_owned(
        self,
        *,
        session_id: UUID,
        user_id: UUID,
    ) -> VocabularyFlashcardSession:
        session_obj = self.db.scalar(
            select(VocabularyFlashcardSession).where(
                VocabularyFlashcardSession.id == session_id
            )
        )
        if session_obj is None:
            raise FlashcardSessionNotFound()
        if session_obj.user_id != user_id:
            raise WordsAccessDenied()
        return session_obj

    def create_session(
        self, session_obj: VocabularyFlashcardSession
    ) -> VocabularyFlashcardSession:
        self.db.add(session_obj)
        self.db.commit()
        self.db.refresh(session_obj)
        return session_obj

    def save_session(
        self, session_obj: VocabularyFlashcardSession
    ) -> VocabularyFlashcardSession:
        self.db.add(session_obj)
        self.db.commit()
        self.db.refresh(session_obj)
        return session_obj

    def create_review(self, review: VocabularyReview) -> VocabularyReview:
        self.db.add(review)
        self.db.commit()
        self.db.refresh(review)
        return review

    def list_reviews_for_user(self, *, user_id: UUID) -> list[VocabularyReview]:
        return list(
            self.db.scalars(
                select(VocabularyReview).where(VocabularyReview.user_id == user_id)
            ).all()
        )


class VocabularyPreferenceRepository:
    def __init__(self, db: Session) -> None:
        self.db = db

    def get_or_create(self, *, user_id: UUID) -> VocabularyPreference:
        pref = self.db.scalar(
            select(VocabularyPreference).where(VocabularyPreference.user_id == user_id)
        )
        if pref is None:
            pref = VocabularyPreference(user_id=user_id)
            self.db.add(pref)
            self.db.commit()
            self.db.refresh(pref)
        return pref

    def save(self, pref: VocabularyPreference) -> VocabularyPreference:
        self.db.add(pref)
        self.db.commit()
        self.db.refresh(pref)
        return pref


__all__ = [
    "FlashcardAndReviewRepository",
    "VocabularyCollectionRepository",
    "VocabularyEntryRepository",
    "VocabularyPreferenceRepository",
]
