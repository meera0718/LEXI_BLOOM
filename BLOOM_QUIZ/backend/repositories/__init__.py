"""Repositories for BLOOM_QUIZ quizzes, attempts, responses, and preferences."""

from datetime import datetime, timezone
from uuid import UUID

from sqlalchemy import func, select
from sqlalchemy.orm import Session, selectinload

from BLOOM_QUIZ.backend.exceptions import (
    QuizAccessDenied,
    QuizAttemptNotFound,
    QuizNotFound,
    QuizQuestionNotFound,
)
from BLOOM_QUIZ.backend.models import (
    Quiz,
    QuizAttempt,
    QuizPreference,
    QuizQuestion,
    QuizResponse,
)


class QuizRepository:
    def __init__(self, db: Session) -> None:
        self.db = db

    def create(self, quiz: Quiz) -> Quiz:
        self.db.add(quiz)
        self.db.flush()
        return quiz

    def get_owned_or_raise(self, quiz_id: UUID, user_id: UUID) -> Quiz:
        stmt = (
            select(Quiz)
            .options(selectinload(Quiz.questions))
            .where(Quiz.id == quiz_id)
        )
        quiz = self.db.scalar(stmt)
        if quiz is None:
            raise QuizNotFound()
        if quiz.user_id != user_id:
            raise QuizAccessDenied()
        return quiz

    def list_for_user(
        self,
        *,
        user_id: UUID,
        page: int = 1,
        page_size: int = 20,
        difficulty: str | None = None,
        status: str | None = None,
        search: str | None = None,
    ) -> tuple[list[Quiz], int]:
        filters = [Quiz.user_id == user_id]
        if difficulty:
            filters.append(Quiz.difficulty == difficulty.lower())
        if status:
            filters.append(Quiz.status == status.lower())
        if search and search.strip():
            filters.append(Quiz.title.ilike(f"%{search.strip()}%"))

        total = int(
            self.db.scalar(select(func.count()).select_from(Quiz).where(*filters)) or 0
        )
        offset = (page - 1) * page_size
        items = list(
            self.db.scalars(
                select(Quiz)
                .where(*filters)
                .order_by(Quiz.created_at.desc())
                .offset(offset)
                .limit(page_size)
            ).all()
        )
        return items, total

    def get_question_for_quiz(self, quiz_id: UUID, question_id: UUID) -> QuizQuestion:
        q = self.db.scalar(
            select(QuizQuestion).where(
                QuizQuestion.id == question_id, QuizQuestion.quiz_id == quiz_id
            )
        )
        if q is None:
            raise QuizQuestionNotFound()
        return q

    def delete(self, quiz: Quiz) -> None:
        self.db.delete(quiz)
        self.db.flush()


class QuizAttemptRepository:
    def __init__(self, db: Session) -> None:
        self.db = db

    def create(self, attempt: QuizAttempt) -> QuizAttempt:
        self.db.add(attempt)
        self.db.flush()
        return attempt

    def get_owned_or_raise(self, attempt_id: UUID, user_id: UUID) -> QuizAttempt:
        stmt = (
            select(QuizAttempt)
            .options(
                selectinload(QuizAttempt.responses),
                selectinload(QuizAttempt.quiz).selectinload(Quiz.questions),
            )
            .where(QuizAttempt.id == attempt_id)
        )
        attempt = self.db.scalar(stmt)
        if attempt is None:
            raise QuizAttemptNotFound()
        if attempt.user_id != user_id:
            raise QuizAccessDenied()
        return attempt

    def list_for_user(
        self,
        *,
        user_id: UUID,
        page: int = 1,
        page_size: int = 20,
        status: str | None = None,
    ) -> tuple[list[QuizAttempt], int]:
        filters = [QuizAttempt.user_id == user_id]
        if status:
            filters.append(QuizAttempt.status == status.lower())
        total = int(
            self.db.scalar(
                select(func.count()).select_from(QuizAttempt).where(*filters)
            )
            or 0
        )
        offset = (page - 1) * page_size
        items = list(
            self.db.scalars(
                select(QuizAttempt)
                .options(selectinload(QuizAttempt.quiz))
                .where(*filters)
                .order_by(QuizAttempt.created_at.desc())
                .offset(offset)
                .limit(page_size)
            ).all()
        )
        return items, total

    def upsert_response(
        self, *, attempt_id: UUID, question_id: UUID
    ) -> QuizResponse:
        existing = self.db.scalar(
            select(QuizResponse).where(
                QuizResponse.attempt_id == attempt_id,
                QuizResponse.question_id == question_id,
            )
        )
        if existing is not None:
            return existing
        created = QuizResponse(attempt_id=attempt_id, question_id=question_id)
        self.db.add(created)
        self.db.flush()
        return created


class QuizPreferenceRepository:
    def __init__(self, db: Session) -> None:
        self.db = db

    def get_or_create_default(self, user_id: UUID) -> QuizPreference:
        pref = self.db.scalar(
            select(QuizPreference).where(QuizPreference.user_id == user_id)
        )
        if pref is not None:
            return pref
        pref = QuizPreference(user_id=user_id)
        self.db.add(pref)
        self.db.flush()
        return pref

    def update_fields(
        self, pref: QuizPreference, updates: dict[str, object]
    ) -> QuizPreference:
        for k, v in updates.items():
            setattr(pref, k, v)
        pref.updated_at = datetime.now(timezone.utc)
        self.db.flush()
        return pref


__all__ = [
    "QuizAttemptRepository",
    "QuizPreferenceRepository",
    "QuizRepository",
]
