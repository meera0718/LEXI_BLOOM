"""SQLAlchemy models for BLOOM_WORDS vocabulary entries, collections, reviews, flashcards, and preferences."""

from datetime import datetime, timezone
from typing import Any
import uuid

from sqlalchemy import (
    Boolean,
    DateTime,
    Float,
    ForeignKey,
    Index,
    Integer,
    JSON,
    String,
    Text,
    UniqueConstraint,
    Uuid,
)
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.orm import Mapped, mapped_column, relationship

from BACKEND.app.core.database import Base
from BLOOM_WORDS.backend.types import VocabularyReviewStatus, VocabularySourceType


class VocabularyEntry(Base):
    __tablename__ = "vocabulary_entries"
    __table_args__ = (
        UniqueConstraint(
            "user_id",
            "normalized_word",
            "language",
            "context_hash",
            name="uq_vocabulary_entries_user_word_ctx",
        ),
        Index("ix_vocabulary_entries_user_saved_updated", "user_id", "is_saved", "updated_at"),
        Index("ix_vocabulary_entries_user_next_review", "user_id", "next_review_at"),
    )

    id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True), primary_key=True, default=uuid.uuid4
    )
    user_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("users.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    word: Mapped[str] = mapped_column(String(120), nullable=False)
    normalized_word: Mapped[str] = mapped_column(String(120), nullable=False, index=True)
    language: Mapped[str] = mapped_column(String(32), nullable=False, default="English")
    context_hash: Mapped[str] = mapped_column(String(32), nullable=False)
    part_of_speech: Mapped[str] = mapped_column(String(64), nullable=False, default="unknown")

    simple_definition: Mapped[str] = mapped_column(Text, nullable=False)
    detailed_definition: Mapped[str] = mapped_column(Text, nullable=False)
    context_sentence: Mapped[str | None] = mapped_column(Text, nullable=True)
    context_meaning: Mapped[str] = mapped_column(Text, nullable=False)
    context_explanation: Mapped[dict[str, Any]] = mapped_column(
        JSON().with_variant(JSONB(), "postgresql"), nullable=False, default=dict
    )
    simpler_sentence: Mapped[str | None] = mapped_column(Text, nullable=True)
    alternative_meanings: Mapped[list[str]] = mapped_column(
        JSON().with_variant(JSONB(), "postgresql"), nullable=False, default=list
    )
    example_sentences: Mapped[dict[str, Any]] = mapped_column(
        JSON().with_variant(JSONB(), "postgresql"), nullable=False, default=dict
    )
    pronunciation_metadata: Mapped[dict[str, Any]] = mapped_column(
        JSON().with_variant(JSONB(), "postgresql"), nullable=False, default=dict
    )
    syllable_breakdown: Mapped[dict[str, Any]] = mapped_column(
        JSON().with_variant(JSONB(), "postgresql"), nullable=False, default=dict
    )
    word_forms: Mapped[dict[str, Any]] = mapped_column(
        JSON().with_variant(JSONB(), "postgresql"), nullable=False, default=dict
    )
    learning_tips: Mapped[dict[str, Any]] = mapped_column(
        JSON().with_variant(JSONB(), "postgresql"), nullable=False, default=dict
    )

    category: Mapped[str] = mapped_column(String(64), nullable=False, default="general", index=True)
    difficulty_level: Mapped[str] = mapped_column(String(32), nullable=False, default="intermediate")
    is_saved: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False, index=True)
    is_difficult: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False, index=True)
    review_status: Mapped[str] = mapped_column(
        String(32),
        nullable=False,
        default=VocabularyReviewStatus.NEW.value,
        index=True,
    )
    personal_notes: Mapped[str | None] = mapped_column(Text, nullable=True)

    source_type: Mapped[str] = mapped_column(
        String(32), nullable=False, default=VocabularySourceType.MANUAL.value
    )
    source_document_id: Mapped[uuid.UUID | None] = mapped_column(
        Uuid(as_uuid=True), nullable=True, index=True
    )
    source_result_id: Mapped[uuid.UUID | None] = mapped_column(
        Uuid(as_uuid=True), nullable=True, index=True
    )
    source_quiz_id: Mapped[uuid.UUID | None] = mapped_column(
        Uuid(as_uuid=True), nullable=True, index=True
    )
    source_page_number: Mapped[int | None] = mapped_column(Integer, nullable=True)
    source_reference_metadata: Mapped[dict[str, Any]] = mapped_column(
        JSON().with_variant(JSONB(), "postgresql"), nullable=False, default=dict
    )

    review_count: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    correct_streak: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    next_review_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    last_reviewed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)

    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=lambda: datetime.now(timezone.utc), nullable=False
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        default=lambda: datetime.now(timezone.utc),
        onupdate=lambda: datetime.now(timezone.utc),
        nullable=False,
    )

    collection_items: Mapped[list["VocabularyCollectionItem"]] = relationship(
        back_populates="entry",
        cascade="all, delete-orphan",
    )
    reviews: Mapped[list["VocabularyReview"]] = relationship(
        back_populates="entry",
        cascade="all, delete-orphan",
        order_by="VocabularyReview.reviewed_at.desc()",
    )


class VocabularyCollection(Base):
    __tablename__ = "vocabulary_collections"
    __table_args__ = (
        UniqueConstraint("user_id", "name", name="uq_vocabulary_collections_user_name"),
    )

    id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True), primary_key=True, default=uuid.uuid4
    )
    user_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("users.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    name: Mapped[str] = mapped_column(String(120), nullable=False)
    description: Mapped[str | None] = mapped_column(Text, nullable=True)
    color_tag: Mapped[str] = mapped_column(String(32), nullable=False, default="#2563EB")
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=lambda: datetime.now(timezone.utc), nullable=False
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        default=lambda: datetime.now(timezone.utc),
        onupdate=lambda: datetime.now(timezone.utc),
        nullable=False,
    )

    items: Mapped[list["VocabularyCollectionItem"]] = relationship(
        back_populates="collection",
        cascade="all, delete-orphan",
    )


class VocabularyCollectionItem(Base):
    __tablename__ = "vocabulary_collection_items"
    __table_args__ = (
        UniqueConstraint("collection_id", "entry_id", name="uq_vocabulary_collection_item"),
    )

    id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True), primary_key=True, default=uuid.uuid4
    )
    collection_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("vocabulary_collections.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    entry_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("vocabulary_entries.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    added_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=lambda: datetime.now(timezone.utc), nullable=False
    )

    collection: Mapped["VocabularyCollection"] = relationship(back_populates="items")
    entry: Mapped["VocabularyEntry"] = relationship(back_populates="collection_items")


class VocabularyFlashcardSession(Base):
    __tablename__ = "vocabulary_flashcard_sessions"
    __table_args__ = (
        Index("ix_flashcard_sessions_user_status", "user_id", "status"),
    )

    id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True), primary_key=True, default=uuid.uuid4
    )
    user_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("users.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    title: Mapped[str] = mapped_column(String(200), nullable=False, default="Vocabulary Practice")
    collection_id: Mapped[uuid.UUID | None] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("vocabulary_collections.id", ondelete="SET NULL"),
        nullable=True,
        index=True,
    )
    entry_ids: Mapped[list[str]] = mapped_column(
        JSON().with_variant(JSONB(), "postgresql"), nullable=False, default=list
    )
    current_index: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    reviewed_count: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    known_count: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    needs_practice_count: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    shuffled: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    status: Mapped[str] = mapped_column(String(32), nullable=False, default="in_progress")
    started_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=lambda: datetime.now(timezone.utc), nullable=False
    )
    completed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=lambda: datetime.now(timezone.utc), nullable=False
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        default=lambda: datetime.now(timezone.utc),
        onupdate=lambda: datetime.now(timezone.utc),
        nullable=False,
    )


class VocabularyReview(Base):
    __tablename__ = "vocabulary_reviews"
    __table_args__ = (
        Index("ix_vocabulary_reviews_user_reviewed", "user_id", "reviewed_at"),
    )

    id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True), primary_key=True, default=uuid.uuid4
    )
    user_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("users.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    entry_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("vocabulary_entries.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    session_id: Mapped[uuid.UUID | None] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("vocabulary_flashcard_sessions.id", ondelete="SET NULL"),
        nullable=True,
        index=True,
    )
    outcome: Mapped[str] = mapped_column(String(32), nullable=False)
    previous_status: Mapped[str] = mapped_column(String(32), nullable=False)
    new_status: Mapped[str] = mapped_column(String(32), nullable=False)
    scheduled_interval_days: Mapped[int] = mapped_column(Integer, nullable=False, default=1)
    next_review_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    response_time_ms: Mapped[int | None] = mapped_column(Integer, nullable=True)
    reviewed_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=lambda: datetime.now(timezone.utc), nullable=False
    )

    entry: Mapped["VocabularyEntry"] = relationship(back_populates="reviews")


class VocabularyPreference(Base):
    __tablename__ = "vocabulary_preferences"

    id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True), primary_key=True, default=uuid.uuid4
    )
    user_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("users.id", ondelete="CASCADE"),
        nullable=False,
        unique=True,
    )
    preferred_language: Mapped[str] = mapped_column(String(32), nullable=False, default="English")
    show_syllables_by_default: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True)
    auto_pronounce: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    speech_rate: Mapped[float] = mapped_column(Float, nullable=False, default=0.95)
    font_size: Mapped[int] = mapped_column(Integer, nullable=False, default=19)
    daily_review_goal: Mapped[int] = mapped_column(Integer, nullable=False, default=10)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        default=lambda: datetime.now(timezone.utc),
        onupdate=lambda: datetime.now(timezone.utc),
        nullable=False,
    )


__all__ = [
    "VocabularyCollection",
    "VocabularyCollectionItem",
    "VocabularyEntry",
    "VocabularyFlashcardSession",
    "VocabularyPreference",
    "VocabularyReview",
]
