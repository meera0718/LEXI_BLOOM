"""Service layer for BLOOM_LENS source discovery, job orchestration, progress, results, and export."""

from datetime import datetime, timezone
from uuid import UUID

from sqlalchemy.orm import Session, sessionmaker

from AI_ENGINE.configuration import AISettings, get_ai_settings
from AI_ENGINE.providers import BaseAIProvider
from BLOOM_LENS.backend.config import LensSettings, get_lens_settings
from BLOOM_LENS.backend.exceptions import InvalidLensInput, LensJobConflict
from BLOOM_LENS.backend.exports import render_lens_export
from BLOOM_LENS.backend.models import (
    LensJob,
    LensPreference,
    LensResult,
    LensTransformationRun,
)
from BLOOM_LENS.backend.orchestrator import LensJobExecutor, run_lens_job_pipeline
from BLOOM_LENS.backend.repositories import LensJobRepository, LensPreferenceRepository
from BLOOM_LENS.backend.schemas import (
    LensJobCreateRequest,
    LensJobProgressResponse,
    LensPreferenceUpdateRequest,
    LensTransformationRunResponse,
)
from BLOOM_LENS.backend.source_mapping import LensSourceDiscoveryService
from BLOOM_LENS.backend.types import (
    LENS_PRESETS,
    LensExportFormat,
    LensJobStatus,
    LensPresetType,
    LensRunStatus,
    LensSourceType,
    LensTransformationType,
)
from BLOOM_LENS.backend.validators import validate_transformations
from FILE_STORAGE.storage_adapters import StorageAdapter


class LensPreferenceService:
    def __init__(self, db: Session) -> None:
        self._db = db
        self._repo = LensPreferenceRepository(db)

    def get_preferences(self, *, user_id: UUID) -> LensPreference:
        pref = self._repo.get_or_create_default(user_id)
        self._db.commit()
        self._db.refresh(pref)
        return pref

    def update_preferences(
        self, *, user_id: UUID, payload: LensPreferenceUpdateRequest
    ) -> LensPreference:
        pref = self._repo.get_or_create_default(user_id)
        if payload.default_preset is not None:
            pref.default_preset = payload.default_preset.value
        if payload.default_transformations is not None:
            pref.default_transformations = [t.value for t in payload.default_transformations]
        if payload.preferred_detail_level is not None:
            pref.preferred_detail_level = payload.preferred_detail_level
        self._db.commit()
        self._db.refresh(pref)
        return pref


class LensOrchestrationService:
    """Manages persistent Lens orchestration jobs, background execution, retries, cancellations, and exports."""

    def __init__(
        self,
        *,
        db: Session,
        session_factory: sessionmaker[Session],
        settings: LensSettings | None = None,
        storage: StorageAdapter | None = None,
        ai_settings: AISettings | None = None,
        simplify_ai_provider: BaseAIProvider | None = None,
        visual_ai_provider: BaseAIProvider | None = None,
        quiz_ai_provider: BaseAIProvider | None = None,
        words_ai_provider: BaseAIProvider | None = None,
        notes_ai_provider: BaseAIProvider | None = None,
        lens_ai_provider: BaseAIProvider | None = None,
    ) -> None:
        self._db = db
        self._session_factory = session_factory
        self._settings = settings or get_lens_settings()
        self._storage = storage
        self._ai_settings = ai_settings or get_ai_settings()
        self._simplify_ai = simplify_ai_provider
        self._visual_ai = visual_ai_provider
        self._quiz_ai = quiz_ai_provider
        self._words_ai = words_ai_provider
        self._notes_ai = notes_ai_provider
        self._lens_ai = lens_ai_provider
        self._jobs = LensJobRepository(db)
        self._sources = LensSourceDiscoveryService(db, self._settings)

    def list_presets(self) -> list[dict[str, object]]:
        return list(LENS_PRESETS.values())

    def list_sources(self, *, user_id: UUID) -> list[dict[str, object]]:
        return self._sources.list_sources(user_id=user_id)

    def get_source_preview(
        self,
        *,
        user_id: UUID,
        source_type: LensSourceType,
        source_id: UUID,
        page_number: int | None = None,
    ) -> dict[str, object]:
        return self._sources.get_source_preview(
            user_id=user_id,
            source_type=source_type,
            source_id=source_id,
            page_number=page_number,
        )

    def create_job(
        self,
        *,
        user_id: UUID,
        payload: LensJobCreateRequest,
        executor: LensJobExecutor | None = None,
    ) -> LensJob:
        requested_types = list(payload.transformations)
        if not requested_types and payload.preset and payload.preset != LensPresetType.CUSTOM:
            preset_info = LENS_PRESETS.get(payload.preset.value)
            if preset_info:
                requested_types = [
                    LensTransformationType(t) for t in preset_info["transformations"]  # type: ignore[index]
                ]
        validated_types = validate_transformations(
            transformations=requested_types, settings=self._settings
        )

        cleaned_text, resolved_title, _doc_id, resolved_page, source_meta = (
            self._sources.resolve_for_job(
                user_id=user_id,
                source_type=payload.source_type,
                source_id=payload.source_id,
                page_number=payload.page_number,
                source_text=payload.source_text,
                source_title=payload.source_title,
                selection_boundaries=payload.selection_boundaries,
            )
        )

        job = LensJob(
            user_id=user_id,
            source_type=payload.source_type.value,
            source_id=payload.source_id,
            source_title=resolved_title,
            source_metadata=source_meta,
            source_snapshot_reference=cleaned_text,
            selected_transformations=[t.value for t in validated_types],
            preset=payload.preset.value if payload.preset else None,
            configuration=payload.configuration,
            status=LensJobStatus.PENDING.value,
            progress=0,
        )
        for t in validated_types:
            job.transformation_runs.append(
                LensTransformationRun(
                    transformation_type=t.value,
                    status=LensRunStatus.PENDING.value,
                    progress=0,
                    input_reference={
                        "source_type": payload.source_type.value,
                        "source_id": str(payload.source_id) if payload.source_id else None,
                        "page_number": resolved_page,
                    },
                )
            )
        self._jobs.create(job)
        self._db.commit()
        created = self._jobs.get_owned_or_raise(job.id, user_id)

        if payload.auto_start:
            return self.start_job(
                job_id=created.id,
                user_id=user_id,
                async_execution=payload.async_execution,
                executor=executor,
            )
        return created

    def _run_background_worker(self, job_id: UUID) -> None:
        session = self._session_factory()
        try:
            job = session.get(LensJob, job_id)
            if job is None:
                return
            run_lens_job_pipeline(
                db=session,
                session_factory=self._session_factory,
                job_id=job_id,
                user_id=job.user_id,
                settings=self._settings,
                storage=self._storage,
                ai_settings=self._ai_settings,
                simplify_ai_provider=self._simplify_ai,
                visual_ai_provider=self._visual_ai,
                quiz_ai_provider=self._quiz_ai,
                words_ai_provider=self._words_ai,
                notes_ai_provider=self._notes_ai,
                lens_ai_provider=self._lens_ai,
                only_failed_or_pending=True,
            )
        finally:
            session.close()

    def start_job(
        self,
        *,
        job_id: UUID,
        user_id: UUID,
        async_execution: bool = False,
        executor: LensJobExecutor | None = None,
    ) -> LensJob:
        job = self._jobs.get_owned_or_raise(job_id, user_id)
        if job.status == LensJobStatus.RUNNING.value:
            raise LensJobConflict("This BLOOM LENS job is already running.")
        if job.status == LensJobStatus.COMPLETED.value:
            raise LensJobConflict("This BLOOM LENS job has already completed.")
        if job.status == LensJobStatus.CANCELLED.value:
            raise LensJobConflict("Cancelled jobs cannot be started.")

        if async_execution and executor is not None:
            job.status = LensJobStatus.RUNNING.value
            job.started_at = job.started_at or datetime.now(timezone.utc)
            self._db.commit()
            executor.dispatch(job.id, self._run_background_worker)
            return self._jobs.get_owned_or_raise(job.id, user_id)

        return run_lens_job_pipeline(
            db=self._db,
            session_factory=self._session_factory,
            job_id=job.id,
            user_id=user_id,
            settings=self._settings,
            storage=self._storage,
            ai_settings=self._ai_settings,
            simplify_ai_provider=self._simplify_ai,
            visual_ai_provider=self._visual_ai,
            quiz_ai_provider=self._quiz_ai,
            words_ai_provider=self._words_ai,
            notes_ai_provider=self._notes_ai,
            lens_ai_provider=self._lens_ai,
            only_failed_or_pending=True,
        )

    def cancel_job(self, *, job_id: UUID, user_id: UUID) -> LensJob:
        job = self._jobs.get_owned_or_raise(job_id, user_id)
        if job.status in {LensJobStatus.COMPLETED.value, LensJobStatus.CANCELLED.value}:
            raise LensJobConflict(
                f"Cannot cancel a job in '{job.status}' state."
            )
        now = datetime.now(timezone.utc)
        job.status = LensJobStatus.CANCELLED.value
        job.cancelled_at = now
        for run in job.transformation_runs:
            if run.status in {LensRunStatus.PENDING.value, LensRunStatus.RUNNING.value}:
                run.status = LensRunStatus.CANCELLED.value
                run.completed_at = now
        self._db.commit()
        return self._jobs.get_owned_or_raise(job.id, user_id)

    def delete_job(self, *, job_id: UUID, user_id: UUID) -> None:
        job = self._jobs.get_owned_or_raise(job_id, user_id)
        if job.status == LensJobStatus.RUNNING.value:
            raise LensJobConflict(
                "Cannot delete a BLOOM LENS job while it is currently running. Cancel it first."
            )
        self._jobs.delete_owned(job)
        self._db.commit()

    def retry_job(
        self,
        *,
        job_id: UUID,
        user_id: UUID,
        transformation_run_id: UUID | None = None,
        async_execution: bool = False,
        executor: LensJobExecutor | None = None,
    ) -> LensJob:
        job = self._jobs.get_owned_or_raise(job_id, user_id)
        if job.status == LensJobStatus.RUNNING.value:
            raise LensJobConflict("Cannot retry while job is currently running.")
        if job.status == LensJobStatus.CANCELLED.value:
            raise LensJobConflict("Cancelled jobs cannot be retried.")

        if transformation_run_id is not None:
            run = self._jobs.get_run_owned_or_raise(
                job_id=job.id, run_id=transformation_run_id, user_id=user_id
            )
            if run.status != LensRunStatus.FAILED.value:
                raise InvalidLensInput("Only failed transformation runs can be retried.")
        elif not any(
            r.status in {LensRunStatus.FAILED.value, LensRunStatus.PENDING.value}
            for r in job.transformation_runs
        ):
            raise InvalidLensInput("No failed or pending transformations remain to retry.")

        if async_execution and executor is not None:
            job.status = LensJobStatus.RUNNING.value
            self._db.commit()
            executor.dispatch(job.id, self._run_background_worker)
            return self._jobs.get_owned_or_raise(job.id, user_id)

        return run_lens_job_pipeline(
            db=self._db,
            session_factory=self._session_factory,
            job_id=job.id,
            user_id=user_id,
            settings=self._settings,
            storage=self._storage,
            ai_settings=self._ai_settings,
            simplify_ai_provider=self._simplify_ai,
            visual_ai_provider=self._visual_ai,
            quiz_ai_provider=self._quiz_ai,
            words_ai_provider=self._words_ai,
            notes_ai_provider=self._notes_ai,
            lens_ai_provider=self._lens_ai,
            only_failed_or_pending=True,
            target_run_id=transformation_run_id,
        )

    def get_job(self, *, job_id: UUID, user_id: UUID) -> LensJob:
        return self._jobs.get_owned_or_raise(job_id, user_id)

    def list_jobs(
        self,
        *,
        user_id: UUID,
        page: int = 1,
        page_size: int = 20,
        status: str | None = None,
    ) -> tuple[list[LensJob], int]:
        return self._jobs.list_for_user(
            user_id=user_id, page=page, page_size=page_size, status=status
        )

    def get_progress(self, *, job_id: UUID, user_id: UUID) -> LensJobProgressResponse:
        job = self._jobs.get_owned_or_raise(job_id, user_id)
        runs = job.transformation_runs
        statuses = [r.status for r in runs]
        return LensJobProgressResponse(
            job_id=job.id,
            status=job.status,
            progress=job.progress,
            total_runs=len(runs),
            completed_runs=statuses.count(LensRunStatus.COMPLETED.value),
            failed_runs=statuses.count(LensRunStatus.FAILED.value),
            running_runs=statuses.count(LensRunStatus.RUNNING.value),
            pending_runs=statuses.count(LensRunStatus.PENDING.value),
            cancelled_runs=statuses.count(LensRunStatus.CANCELLED.value),
            runs=[LensTransformationRunResponse.model_validate(r) for r in runs],
        )

    def list_transformations(
        self, *, job_id: UUID, user_id: UUID
    ) -> list[LensTransformationRun]:
        return self._jobs.get_owned_or_raise(job_id, user_id).transformation_runs

    def get_transformation_run(
        self, *, job_id: UUID, run_id: UUID, user_id: UUID
    ) -> LensTransformationRun:
        return self._jobs.get_run_owned_or_raise(
            job_id=job_id, run_id=run_id, user_id=user_id
        )

    def list_results(self, *, job_id: UUID, user_id: UUID) -> list[LensResult]:
        return self._jobs.get_owned_or_raise(job_id, user_id).results

    def get_result(self, *, result_id: UUID, user_id: UUID) -> LensResult:
        return self._jobs.get_result_owned_or_raise(
            result_id=result_id, user_id=user_id
        )

    def export_job(
        self,
        *,
        job_id: UUID,
        user_id: UUID,
        export_format: LensExportFormat,
    ) -> tuple[bytes, str, str]:
        job = self._jobs.get_owned_or_raise(job_id, user_id)
        data, mime, ext = render_lens_export(job, export_format)
        safe_slug = "".join(
            ch if ch.isalnum() or ch in {"-", "_"} else "_"
            for ch in job.source_title.strip()
        ).strip("_")[:50] or "lens_pack"
        return data, mime, f"{safe_slug}.{ext}"


__all__ = ["LensOrchestrationService", "LensPreferenceService"]
