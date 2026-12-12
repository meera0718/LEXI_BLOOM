"""Repository for ExtractionJob persistence and concurrency guards."""

from uuid import UUID

from sqlalchemy import select
from sqlalchemy.orm import Session

from BLOOM_READER.backend.exceptions import DocumentAccessDenied, ExtractionJobNotFound
from BLOOM_READER.backend.models import ExtractionJob
from SHARED.constants import ProcessingStatus


class ExtractionJobRepository:
    def __init__(self, db: Session) -> None:
        self.db = db

    def create(self, job: ExtractionJob) -> ExtractionJob:
        self.db.add(job)
        self.db.flush()
        return job

    def get_by_id(self, job_id: UUID) -> ExtractionJob | None:
        return self.db.get(ExtractionJob, job_id)

    def get_owned_or_raise(self, job_id: UUID, user_id: UUID) -> ExtractionJob:
        job = self.get_by_id(job_id)
        if job is None:
            raise ExtractionJobNotFound()
        if job.user_id != user_id:
            raise DocumentAccessDenied("You do not have permission to access this job.")
        return job

    def get_active_for_document(self, document_id: UUID) -> ExtractionJob | None:
        stmt = (
            select(ExtractionJob)
            .where(
                ExtractionJob.document_id == document_id,
                ExtractionJob.status.in_(
                    [ProcessingStatus.QUEUED.value, ProcessingStatus.PROCESSING.value]
                ),
            )
            .order_by(ExtractionJob.created_at.desc())
        )
        return self.db.scalar(stmt)

    def get_latest_for_document(self, document_id: UUID) -> ExtractionJob | None:
        stmt = (
            select(ExtractionJob)
            .where(ExtractionJob.document_id == document_id)
            .order_by(ExtractionJob.created_at.desc())
            .limit(1)
        )
        return self.db.scalar(stmt)


__all__ = ["ExtractionJobRepository"]
