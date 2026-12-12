"""Core SimplificationService coordinating validation, jobs, AI_ENGINE, and persistence."""

from datetime import datetime, timezone
from uuid import UUID

from fastapi import BackgroundTasks
from sqlalchemy.orm import Session, sessionmaker

from AI_ENGINE.configuration import AISettings
from AI_ENGINE.providers import BaseAIProvider
from BACKEND.app.core.logging import get_logger
from BLOOM_SIMPLIFY.backend.config import SimplifySettings, get_simplify_settings
from BLOOM_SIMPLIFY.backend.models import (
    SimplificationJob,
    SimplificationPreference,
    SimplificationResult,
)
from BLOOM_SIMPLIFY.backend.repositories import (
    SimplificationJobRepository,
    SimplificationPreferenceRepository,
    SimplificationResultRepository,
)
from BLOOM_SIMPLIFY.backend.schemas import SimplificationCreateRequest
from BLOOM_SIMPLIFY.backend.services.ai_orchestration_service import (
    SimplifyAIOrchestrationService,
)
from BLOOM_SIMPLIFY.backend.services.prompt_service import PromptConstructionService
from BLOOM_SIMPLIFY.backend.services.result_validation_service import (
    ResultValidationService,
)
from BLOOM_SIMPLIFY.backend.services.source_validation_service import (
    SourceTextValidationService,
)
from BLOOM_SIMPLIFY.backend.types import SimplificationMode
from SHARED.constants import ProcessingStage, ProcessingStatus
from SHARED.errors import AppBaseError

_logger = get_logger("bloom_simplify.service")


class SimplificationService:
    def __init__(
        self,
        *,
        db: Session,
        session_factory: sessionmaker[Session],
        settings: SimplifySettings | None = None,
        ai_provider: BaseAIProvider | None = None,
        ai_settings: AISettings | None = None,
    ) -> None:
        self._db = db
        self._session_factory = session_factory
        self._settings = settings or get_simplify_settings()
        self._ai_provider = ai_provider
        self._ai_settings = ai_settings
        self._jobs = SimplificationJobRepository(db)
        self._results = SimplificationResultRepository(db)
        self._prefs = SimplificationPreferenceRepository(db)
        self._validator = SourceTextValidationService(self._settings)
        self._prompts = PromptConstructionService()
        self._result_validator = ResultValidationService()

    def get_job(self, *, job_id: UUID, user_id: UUID) -> SimplificationJob:
        return self._jobs.get_owned_or_raise(job_id, user_id)

    def submit_request(
        self,
        *,
        user_id: UUID,
        payload: SimplificationCreateRequest,
        background_tasks: BackgroundTasks | None = None,
    ) -> tuple[SimplificationJob, SimplificationResult | None]:
        prefs = self._prefs.get_or_create_default(user_id)
        requested_mode = (
            payload.simplification_mode.value
            if payload.simplification_mode is not None
            else prefs.default_simplification_mode
        )
        cleaned_text, validated_mode = self._validator.validate(
            source_text=payload.source_text,
            mode=requested_mode,
        )

        job = SimplificationJob(
            user_id=user_id,
            status=ProcessingStatus.QUEUED.value,
            simplification_mode=validated_mode.value,
            source_type=payload.source_type.value,
            source_document_id=payload.source_document_id,
            source_page_number=payload.source_page_number,
            source_section_id=payload.source_section_id,
            input_character_count=len(cleaned_text),
            processing_stage=ProcessingStage.UPLOADED.value,
        )
        self._jobs.create(job)
        self._db.commit()
        self._db.refresh(job)

        if payload.async_mode and background_tasks is not None:
            background_tasks.add_task(
                self.run_job_background,
                job.id,
                source_text=cleaned_text,
                mode=validated_mode,
                preferences_snapshot=prefs,
            )
            return job, None

        result = self._execute_in_session(
            session=self._db,
            job=job,
            source_text=cleaned_text,
            mode=validated_mode,
            preferences=prefs,
        )
        return job, result

    def regenerate_result(
        self,
        *,
        result_id: UUID,
        user_id: UUID,
        mode_override: SimplificationMode | None = None,
    ) -> tuple[SimplificationJob, SimplificationResult]:
        existing = self._results.get_owned_or_raise(result_id, user_id)
        prefs = self._prefs.get_or_create_default(user_id)
        target_mode = mode_override or SimplificationMode(existing.simplification_mode)

        job = SimplificationJob(
            user_id=user_id,
            status=ProcessingStatus.QUEUED.value,
            simplification_mode=target_mode.value,
            source_type=(
                "reader_passage" if existing.source_document_id else "text"
            ),
            source_document_id=existing.source_document_id,
            source_page_number=existing.source_page_number,
            source_section_id=existing.source_section_id,
            input_character_count=len(existing.original_text),
            processing_stage=ProcessingStage.UPLOADED.value,
        )
        self._jobs.create(job)
        self._db.commit()
        self._db.refresh(job)

        new_result = self._execute_in_session(
            session=self._db,
            job=job,
            source_text=existing.original_text,
            mode=target_mode,
            preferences=prefs,
        )
        return job, new_result

    def run_job_background(
        self,
        job_id: UUID,
        *,
        source_text: str,
        mode: SimplificationMode,
        preferences_snapshot: SimplificationPreference | None = None,
    ) -> None:
        session = self._session_factory()
        try:
            job = session.get(SimplificationJob, job_id)
            if job is None:
                return
            prefs = SimplificationPreferenceRepository(session).get_or_create_default(
                job.user_id
            )
            try:
                self._execute_in_session(
                    session=session,
                    job=job,
                    source_text=source_text,
                    mode=mode,
                    preferences=prefs,
                )
            except AppBaseError:
                # Failure details are persisted on `job` inside _execute_in_session
                pass
        finally:
            session.close()

    def _execute_in_session(
        self,
        *,
        session: Session,
        job: SimplificationJob,
        source_text: str,
        mode: SimplificationMode,
        preferences: SimplificationPreference,
    ) -> SimplificationResult:
        orchestrator = SimplifyAIOrchestrationService(
            provider=self._ai_provider,
            ai_settings=self._ai_settings,
        )
        job.status = ProcessingStatus.PROCESSING.value
        job.processing_stage = ProcessingStage.EXTRACTING.value
        job.started_at = datetime.now(timezone.utc)
        session.commit()

        try:
            system_prompt, user_prompt = self._prompts.build(
                source_text=source_text,
                mode=mode,
                preferences=preferences,
            )
            ai_output, metadata = orchestrator.simplify(
                system_prompt=system_prompt,
                user_prompt=user_prompt,
            )

            job.processing_stage = ProcessingStage.NORMALIZING.value
            session.commit()

            validated_output, safe_meta = self._result_validator.validate(
                original_text=source_text,
                ai_output=ai_output,
                provider_metadata=metadata.to_safe_dict(),
            )

            result = SimplificationResult(
                job_id=job.id,
                user_id=job.user_id,
                source_document_id=job.source_document_id,
                source_page_number=job.source_page_number,
                source_section_id=job.source_section_id,
                original_text=source_text,
                simplified_text=validated_output.simplified_text,
                simplification_mode=mode.value,
                key_concepts=validated_output.key_concepts,
                difficult_terms=[
                    term.model_dump() for term in validated_output.difficult_terms
                ],
                explanation_notes=[
                    note.model_dump() for note in validated_output.explanation_notes
                ],
                warnings=validated_output.warnings,
                provider_metadata=safe_meta,
            )
            SimplificationResultRepository(session).create(result)

            job.status = ProcessingStatus.COMPLETED.value
            job.processing_stage = ProcessingStage.COMPLETED.value
            job.completed_at = datetime.now(timezone.utc)
            session.commit()
            session.refresh(job)
            session.refresh(result)
            return result

        except AppBaseError as exc:
            session.rollback()
            tracked = session.get(SimplificationJob, job.id)
            if tracked is not None:
                tracked.status = ProcessingStatus.FAILED.value
                tracked.processing_stage = ProcessingStage.FAILED.value
                tracked.error_code = exc.error_code
                tracked.error_message = exc.message[:480]
                tracked.completed_at = datetime.now(timezone.utc)
                session.commit()
                session.refresh(tracked)
            raise
        except Exception as exc:
            _logger.exception(
                "simplification_unexpected_failure",
                extra={"extra_fields": {"job_id": str(job.id), "error": type(exc).__name__}},
            )
            session.rollback()
            tracked = session.get(SimplificationJob, job.id)
            if tracked is not None:
                tracked.status = ProcessingStatus.FAILED.value
                tracked.processing_stage = ProcessingStage.FAILED.value
                tracked.error_code = "SIMPLIFICATION_FAILED"
                tracked.error_message = "Simplification failed due to an unexpected internal error."
                tracked.completed_at = datetime.now(timezone.utc)
                session.commit()
            raise AppBaseError(
                "Simplification failed due to an unexpected internal error.",
                error_code="SIMPLIFICATION_FAILED",
                status_code=500,
            ) from exc


__all__ = ["SimplificationService"]
