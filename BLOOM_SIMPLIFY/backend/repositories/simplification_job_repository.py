"""Repository for SimplificationJob persistence and ownership enforcement."""

from uuid import UUID

from sqlalchemy.orm import Session

from BLOOM_SIMPLIFY.backend.exceptions import (
    SimplificationAccessDenied,
    SimplificationJobNotFound,
)
from BLOOM_SIMPLIFY.backend.models import SimplificationJob


class SimplificationJobRepository:
    def __init__(self, db: Session) -> None:
        self.db = db

    def create(self, job: SimplificationJob) -> SimplificationJob:
        self.db.add(job)
        self.db.flush()
        return job

    def get_by_id(self, job_id: UUID) -> SimplificationJob | None:
        return self.db.get(SimplificationJob, job_id)

    def get_owned_or_raise(self, job_id: UUID, user_id: UUID) -> SimplificationJob:
        job = self.get_by_id(job_id)
        if job is None:
            raise SimplificationJobNotFound()
        if job.user_id != user_id:
            raise SimplificationAccessDenied()
        return job


__all__ = ["SimplificationJobRepository"]
