"""Repositories for BLOOM_LENS jobs, transformation runs, results, and preferences."""

from uuid import UUID

from sqlalchemy import func, select
from sqlalchemy.orm import Session, selectinload

from BLOOM_LENS.backend.exceptions import (
    LensAccessDenied,
    LensJobNotFound,
    LensResultNotFound,
    LensTransformationNotFound,
)
from BLOOM_LENS.backend.models import (
    LensJob,
    LensPreference,
    LensResult,
    LensTransformationRun,
)


class LensJobRepository:
    def __init__(self, db: Session) -> None:
        self.db = db

    def create(self, job: LensJob) -> LensJob:
        self.db.add(job)
        self.db.flush()
        return job

    def get_owned_or_raise(self, job_id: UUID, user_id: UUID) -> LensJob:
        stmt = (
            select(LensJob)
            .options(
                selectinload(LensJob.transformation_runs),
                selectinload(LensJob.results),
            )
            .where(LensJob.id == job_id)
        )
        job = self.db.scalar(stmt)
        if job is None:
            raise LensJobNotFound()
        if job.user_id != user_id:
            raise LensAccessDenied()
        return job

    def list_for_user(
        self,
        *,
        user_id: UUID,
        page: int = 1,
        page_size: int = 20,
        status: str | None = None,
    ) -> tuple[list[LensJob], int]:
        stmt = select(LensJob).where(LensJob.user_id == user_id)
        if status:
            stmt = stmt.where(LensJob.status == status)
        total = int(
            self.db.scalar(select(func.count()).select_from(stmt.subquery())) or 0
        )
        rows = list(
            self.db.scalars(
                stmt.order_by(LensJob.created_at.desc())
                .offset((page - 1) * page_size)
                .limit(page_size)
            ).all()
        )
        return rows, total

    def get_run_owned_or_raise(
        self, *, job_id: UUID, run_id: UUID, user_id: UUID
    ) -> LensTransformationRun:
        self.get_owned_or_raise(job_id, user_id)
        run = self.db.scalar(
            select(LensTransformationRun).where(
                LensTransformationRun.id == run_id,
                LensTransformationRun.lens_job_id == job_id,
            )
        )
        if run is None:
            raise LensTransformationNotFound()
        return run

    def get_result_owned_or_raise(
        self, *, result_id: UUID, user_id: UUID
    ) -> LensResult:
        res = self.db.scalar(
            select(LensResult)
            .options(selectinload(LensResult.job))
            .where(LensResult.id == result_id)
        )
        if res is None:
            raise LensResultNotFound()
        if res.job.user_id != user_id:
            raise LensAccessDenied()
        return res

    def delete_owned(self, job: LensJob) -> None:
        self.db.delete(job)
        self.db.flush()

    def upsert_result(self, result: LensResult) -> LensResult:
        existing = self.db.scalar(
            select(LensResult).where(
                LensResult.transformation_run_id == result.transformation_run_id
            )
        )
        if existing is not None:
            existing.result_type = result.result_type
            existing.result_reference = result.result_reference
            existing.result_metadata = result.result_metadata
            existing.provenance_metadata = result.provenance_metadata
            self.db.flush()
            return existing
        self.db.add(result)
        self.db.flush()
        return result


class LensPreferenceRepository:
    def __init__(self, db: Session) -> None:
        self.db = db

    def get_or_create_default(self, user_id: UUID) -> LensPreference:
        pref = self.db.scalar(
            select(LensPreference).where(LensPreference.user_id == user_id)
        )
        if pref is None:
            pref = LensPreference(user_id=user_id)
            self.db.add(pref)
            self.db.flush()
        return pref


__all__ = ["LensJobRepository", "LensPreferenceRepository"]
