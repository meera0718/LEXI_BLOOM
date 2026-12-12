"""Repository for SimplificationResult persistence, history, and ownership enforcement."""

from uuid import UUID

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from BLOOM_SIMPLIFY.backend.exceptions import (
    SimplificationAccessDenied,
    SimplificationNotFound,
)
from BLOOM_SIMPLIFY.backend.models import SimplificationResult


class SimplificationResultRepository:
    def __init__(self, db: Session) -> None:
        self.db = db

    def create(self, result: SimplificationResult) -> SimplificationResult:
        self.db.add(result)
        self.db.flush()
        return result

    def get_by_id(self, result_id: UUID) -> SimplificationResult | None:
        return self.db.get(SimplificationResult, result_id)

    def get_by_job_id(self, job_id: UUID) -> SimplificationResult | None:
        stmt = select(SimplificationResult).where(SimplificationResult.job_id == job_id)
        return self.db.scalar(stmt)

    def get_owned_or_raise(
        self, result_id: UUID, user_id: UUID
    ) -> SimplificationResult:
        res = self.get_by_id(result_id)
        if res is None:
            raise SimplificationNotFound()
        if res.user_id != user_id:
            raise SimplificationAccessDenied()
        return res

    def list_history_for_user(
        self,
        *,
        user_id: UUID,
        page: int = 1,
        page_size: int = 20,
        simplification_mode: str | None = None,
        source_document_id: UUID | None = None,
    ) -> tuple[list[SimplificationResult], int]:
        filters = [SimplificationResult.user_id == user_id]
        if simplification_mode:
            filters.append(
                SimplificationResult.simplification_mode == simplification_mode.lower()
            )
        if source_document_id:
            filters.append(
                SimplificationResult.source_document_id == source_document_id
            )

        total = int(
            self.db.scalar(
                select(func.count()).select_from(SimplificationResult).where(*filters)
            )
            or 0
        )
        offset = (page - 1) * page_size
        items = list(
            self.db.scalars(
                select(SimplificationResult)
                .where(*filters)
                .order_by(SimplificationResult.created_at.desc())
                .offset(offset)
                .limit(page_size)
            ).all()
        )
        return items, total

    def delete(self, result: SimplificationResult) -> None:
        self.db.delete(result)
        self.db.flush()


__all__ = ["SimplificationResultRepository"]
