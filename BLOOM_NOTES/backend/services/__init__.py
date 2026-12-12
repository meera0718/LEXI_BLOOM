"""Service layer for BLOOM_NOTES workspace, organization, annotations, AI generation, and export."""

from datetime import datetime, timezone
from uuid import UUID

from sqlalchemy.orm import Session

from AI_ENGINE.adapters import create_ai_provider
from AI_ENGINE.configuration import AISettings, get_ai_settings
from AI_ENGINE.error_handling import AIProviderResponseError
from AI_ENGINE.orchestration import AIOrchestrator
from AI_ENGINE.providers import BaseAIProvider
from AI_ENGINE.types import AIRequest
from BLOOM_NOTES.backend.config import NotesSettings, get_notes_settings
from BLOOM_NOTES.backend.exceptions import (
    InvalidNotesInput,
    NoteConflictError,
    NoteVersionConflict,
    NotesStructureError,
)
from BLOOM_NOTES.backend.exports import render_note_export
from BLOOM_NOTES.backend.integrations import NoteSourceResolver
from BLOOM_NOTES.backend.models import (
    Note,
    NoteAnnotation,
    NoteFolder,
    NoteGenerationJob,
    NotePreference,
    NoteSource,
    NoteTag,
)
from BLOOM_NOTES.backend.prompts import build_note_generation_prompts
from BLOOM_NOTES.backend.repositories import (
    NoteAnnotationRepository,
    NoteFolderRepository,
    NoteGenerationJobRepository,
    NotePreferenceRepository,
    NoteRepository,
    NoteTagRepository,
)
from BLOOM_NOTES.backend.schemas import (
    NoteAnnotationCreateRequest,
    NoteAnnotationUpdateRequest,
    NoteCreateRequest,
    NoteFolderCreateRequest,
    NoteFolderUpdateRequest,
    NoteGenerateRequest,
    NotePreferenceUpdateRequest,
    NoteTagCreateRequest,
    NoteTagUpdateRequest,
    NoteUpdateRequest,
)
from BLOOM_NOTES.backend.types import (
    NoteContentFormat,
    NoteExportFormat,
    NoteGenerationMode,
    NoteSourceType,
    NoteTemplateType,
    StructuredNoteAIOutput,
)
from BLOOM_NOTES.backend.validators import (
    sanitize_rich_html,
    validate_generated_note_output,
    validate_generation_source_text,
    validate_note_content,
)
from BLOOM_READER.backend.repositories import DocumentRepository
from SHARED.errors import AppBaseError


def _map_generation_mode_to_template(mode: NoteGenerationMode) -> NoteTemplateType:
    mapping = {
        NoteGenerationMode.QUICK: NoteTemplateType.SUMMARY,
        NoteGenerationMode.DETAILED: NoteTemplateType.CHAPTER,
        NoteGenerationMode.REVISION: NoteTemplateType.REVISION,
        NoteGenerationMode.CORNELL: NoteTemplateType.CORNELL,
        NoteGenerationMode.QUESTION_BASED: NoteTemplateType.QA,
        NoteGenerationMode.STEP_BY_STEP: NoteTemplateType.STEP_BY_STEP,
        NoteGenerationMode.VISUAL_STRUCTURE: NoteTemplateType.CONCEPT,
    }
    return mapping.get(mode, NoteTemplateType.GENERAL)


class NoteFolderService:
    def __init__(self, db: Session) -> None:
        self._db = db
        self._repo = NoteFolderRepository(db)

    def create_folder(
        self, *, user_id: UUID, payload: NoteFolderCreateRequest
    ) -> NoteFolder:
        if payload.parent_folder_id is not None:
            self._repo.get_owned_or_raise(payload.parent_folder_id, user_id)
        folder = NoteFolder(
            user_id=user_id,
            name=payload.name.strip(),
            description=payload.description,
            parent_folder_id=payload.parent_folder_id,
        )
        self._repo.create(folder)
        self._db.commit()
        self._db.refresh(folder)
        return folder

    def list_folders(self, *, user_id: UUID) -> list[NoteFolder]:
        return self._repo.list_for_user(user_id=user_id)

    def get_folder(self, *, folder_id: UUID, user_id: UUID) -> NoteFolder:
        return self._repo.get_owned_or_raise(folder_id, user_id)

    def update_folder(
        self, *, folder_id: UUID, user_id: UUID, payload: NoteFolderUpdateRequest
    ) -> NoteFolder:
        folder = self._repo.get_owned_or_raise(folder_id, user_id)
        if payload.name is not None:
            folder.name = payload.name.strip()
        if payload.description is not None:
            folder.description = payload.description
        if payload.parent_folder_id is not None:
            if payload.parent_folder_id == folder.id:
                raise InvalidNotesInput("A folder cannot be its own parent.")
            self._repo.get_owned_or_raise(payload.parent_folder_id, user_id)
            folder.parent_folder_id = payload.parent_folder_id
        self._db.commit()
        self._db.refresh(folder)
        return folder

    def delete_folder(self, *, folder_id: UUID, user_id: UUID) -> None:
        folder = self._repo.get_owned_or_raise(folder_id, user_id)
        self._repo.delete(folder)
        self._db.commit()


class NoteTagService:
    def __init__(self, db: Session) -> None:
        self._db = db
        self._repo = NoteTagRepository(db)

    def create_tag(self, *, user_id: UUID, payload: NoteTagCreateRequest) -> NoteTag:
        tag = NoteTag(user_id=user_id, name=payload.name.strip())
        self._repo.create(tag)
        self._db.commit()
        self._db.refresh(tag)
        return tag

    def list_tags(self, *, user_id: UUID) -> list[NoteTag]:
        return self._repo.list_for_user(user_id=user_id)

    def update_tag(
        self, *, tag_id: UUID, user_id: UUID, payload: NoteTagUpdateRequest
    ) -> NoteTag:
        tag = self._repo.get_owned_or_raise(tag_id, user_id)
        tag.name = payload.name.strip()
        self._db.commit()
        self._db.refresh(tag)
        return tag

    def delete_tag(self, *, tag_id: UUID, user_id: UUID) -> None:
        tag = self._repo.get_owned_or_raise(tag_id, user_id)
        self._repo.delete(tag)
        self._db.commit()


class NoteService:
    def __init__(
        self,
        *,
        db: Session,
        settings: NotesSettings | None = None,
    ) -> None:
        self._db = db
        self._settings = settings or get_notes_settings()
        self._notes = NoteRepository(db)
        self._folders = NoteFolderRepository(db)
        self._tags = NoteTagRepository(db)

    def create_note(self, *, user_id: UUID, payload: NoteCreateRequest) -> Note:
        title, content = validate_note_content(
            title=payload.title,
            content=payload.content,
            settings=self._settings,
        )
        if payload.folder_id is not None:
            self._folders.get_owned_or_raise(payload.folder_id, user_id)
        tags = self._tags.resolve_owned_tags(tag_ids=payload.tag_ids, user_id=user_id)

        note = Note(
            user_id=user_id,
            folder_id=payload.folder_id,
            title=title,
            content=content,
            content_format=payload.content_format.value,
            template_type=payload.template_type.value,
            description=payload.description,
            version=1,
            is_pinned=payload.is_pinned,
            is_favourite=payload.is_favourite,
            is_archived=False,
        )
        note.tags = tags
        for src in payload.sources:
            note.sources.append(
                NoteSource(
                    source_type=src.source_type.value,
                    source_id=src.source_id,
                    source_page_number=src.source_page_number,
                    source_reference=src.source_reference,
                )
            )
        self._notes.create(note)
        self._db.commit()
        return self._notes.get_owned_or_raise(note.id, user_id)

    def get_note(self, *, note_id: UUID, user_id: UUID) -> Note:
        return self._notes.get_owned_or_raise(note_id, user_id)

    def list_notes(
        self,
        *,
        user_id: UUID,
        page: int = 1,
        page_size: int = 20,
        folder_id: UUID | None = None,
        tag_id: UUID | None = None,
        source_type: str | None = None,
        pinned_only: bool | None = None,
        favourite_only: bool | None = None,
        archived: bool | None = False,
        search: str | None = None,
        sort_by: str = "updated_at",
        sort_order: str = "desc",
    ) -> tuple[list[Note], int]:
        return self._notes.list_for_user(
            user_id=user_id,
            page=page,
            page_size=page_size,
            folder_id=folder_id,
            tag_id=tag_id,
            source_type=source_type,
            pinned_only=pinned_only,
            favourite_only=favourite_only,
            archived=archived,
            search=search,
            sort_by=sort_by,
            sort_order=sort_order,
        )

    def update_note(
        self, *, note_id: UUID, user_id: UUID, payload: NoteUpdateRequest
    ) -> Note:
        note = self._notes.get_owned_or_raise(note_id, user_id)
        if payload.expected_version is not None and note.version != payload.expected_version:
            raise NoteVersionConflict(
                f"Expected version {payload.expected_version}, but current note version is {note.version}."
            )

        next_title = payload.title if payload.title is not None else note.title
        next_content = payload.content if payload.content is not None else note.content
        clean_title, clean_content = validate_note_content(
            title=next_title,
            content=next_content,
            settings=self._settings,
        )
        note.title = clean_title
        note.content = clean_content

        if payload.content_format is not None:
            note.content_format = payload.content_format.value
        if payload.template_type is not None:
            note.template_type = payload.template_type.value
        if payload.description is not None:
            note.description = payload.description
        if payload.clear_folder:
            note.folder_id = None
        elif payload.folder_id is not None:
            self._folders.get_owned_or_raise(payload.folder_id, user_id)
            note.folder_id = payload.folder_id
        if payload.tag_ids is not None:
            note.tags = self._tags.resolve_owned_tags(
                tag_ids=payload.tag_ids, user_id=user_id
            )
        if payload.is_pinned is not None:
            note.is_pinned = payload.is_pinned
        if payload.is_favourite is not None:
            note.is_favourite = payload.is_favourite
        if payload.is_archived is not None:
            note.is_archived = payload.is_archived

        note.version += 1
        self._db.commit()
        return self._notes.get_owned_or_raise(note.id, user_id)

    def toggle_flag(
        self,
        *,
        note_id: UUID,
        user_id: UUID,
        field_name: str,
        value: bool | None = None,
    ) -> Note:
        note = self._notes.get_owned_or_raise(note_id, user_id)
        current = bool(getattr(note, field_name))
        setattr(note, field_name, (not current) if value is None else value)
        self._db.commit()
        return self._notes.get_owned_or_raise(note.id, user_id)

    def duplicate_note(self, *, note_id: UUID, user_id: UUID) -> Note:
        original = self._notes.get_owned_or_raise(note_id, user_id)
        copy_note = Note(
            user_id=user_id,
            folder_id=original.folder_id,
            title=f"{original.title} (Copy)"[:255],
            content=original.content,
            content_format=original.content_format,
            template_type=original.template_type,
            description=original.description,
            version=1,
            is_pinned=False,
            is_favourite=original.is_favourite,
            is_archived=False,
        )
        copy_note.tags = list(original.tags)
        for src in original.sources:
            copy_note.sources.append(
                NoteSource(
                    source_type=src.source_type,
                    source_id=src.source_id,
                    source_page_number=src.source_page_number,
                    source_reference=src.source_reference,
                )
            )
        self._notes.create(copy_note)
        self._db.commit()
        return self._notes.get_owned_or_raise(copy_note.id, user_id)

    def delete_note(self, *, note_id: UUID, user_id: UUID) -> None:
        note = self._notes.get_owned_or_raise(note_id, user_id)
        self._notes.delete(note)
        self._db.commit()

    def export_note(
        self,
        *,
        note_id: UUID,
        user_id: UUID,
        export_format: NoteExportFormat,
    ) -> tuple[bytes, str, str]:
        note = self._notes.get_owned_or_raise(note_id, user_id)
        data, mime, ext = render_note_export(note, export_format)
        safe_slug = "".join(
            ch if ch.isalnum() or ch in {"-", "_"} else "_" for ch in note.title.strip()
        ).strip("_")[:60] or "bloom_note"
        return data, mime, f"{safe_slug}.{ext}"


class NoteAnnotationService:
    def __init__(self, db: Session) -> None:
        self._db = db
        self._notes = NoteRepository(db)
        self._annotations = NoteAnnotationRepository(db)

    def create_annotation(
        self,
        *,
        note_id: UUID,
        user_id: UUID,
        payload: NoteAnnotationCreateRequest,
    ) -> NoteAnnotation:
        self._notes.get_owned_or_raise(note_id, user_id)
        if payload.source_document_id is not None:
            DocumentRepository(self._db).get_owned_or_raise(
                payload.source_document_id, user_id
            )
        ann = NoteAnnotation(
            note_id=note_id,
            user_id=user_id,
            selected_text=payload.selected_text.strip(),
            annotation_type=payload.annotation_type.value,
            annotation_content=payload.annotation_content.strip(),
            start_position=payload.start_position,
            end_position=payload.end_position,
            source_document_id=payload.source_document_id,
            source_page_number=payload.source_page_number,
        )
        self._annotations.create(ann)
        self._db.commit()
        self._db.refresh(ann)
        return ann

    def list_annotations(self, *, note_id: UUID, user_id: UUID) -> list[NoteAnnotation]:
        self._notes.get_owned_or_raise(note_id, user_id)
        return self._annotations.list_for_note(note_id=note_id)

    def update_annotation(
        self,
        *,
        note_id: UUID,
        annotation_id: UUID,
        user_id: UUID,
        payload: NoteAnnotationUpdateRequest,
    ) -> NoteAnnotation:
        self._notes.get_owned_or_raise(note_id, user_id)
        ann = self._annotations.get_owned_or_raise(annotation_id, user_id)
        if ann.note_id != note_id:
            raise InvalidNotesInput("Annotation does not belong to the specified note.")
        if payload.selected_text is not None:
            ann.selected_text = payload.selected_text.strip()
        if payload.annotation_type is not None:
            ann.annotation_type = payload.annotation_type.value
        if payload.annotation_content is not None:
            ann.annotation_content = payload.annotation_content.strip()
        if payload.start_position is not None:
            ann.start_position = payload.start_position
        if payload.end_position is not None:
            ann.end_position = payload.end_position
        self._db.commit()
        self._db.refresh(ann)
        return ann

    def delete_annotation(
        self, *, note_id: UUID, annotation_id: UUID, user_id: UUID
    ) -> None:
        self._notes.get_owned_or_raise(note_id, user_id)
        ann = self._annotations.get_owned_or_raise(annotation_id, user_id)
        if ann.note_id != note_id:
            raise InvalidNotesInput("Annotation does not belong to the specified note.")
        self._annotations.delete(ann)
        self._db.commit()


class NoteGenerationService:
    def __init__(
        self,
        *,
        db: Session,
        settings: NotesSettings | None = None,
        ai_provider: BaseAIProvider | None = None,
        ai_settings: AISettings | None = None,
    ) -> None:
        self._db = db
        self._settings = settings or get_notes_settings()
        self._ai_settings = ai_settings or get_ai_settings()
        self._ai_provider = ai_provider or create_ai_provider(self._ai_settings)
        self._jobs = NoteGenerationJobRepository(db)
        self._notes = NoteRepository(db)
        self._folders = NoteFolderRepository(db)
        self._resolver = NoteSourceResolver(db)

    def generate_note(
        self, *, user_id: UUID, payload: NoteGenerateRequest
    ) -> tuple[NoteGenerationJob, Note]:
        if payload.folder_id is not None:
            self._folders.get_owned_or_raise(payload.folder_id, user_id)

        raw_text, source_label, resolved_source_id, resolved_page = (
            self._resolver.resolve_source(
                user_id=user_id,
                source_type=payload.source_type,
                source_id=payload.source_id,
                source_page_number=payload.source_page_number,
                source_text=payload.source_text,
            )
        )
        cleaned_source = validate_generation_source_text(
            source_text=raw_text, settings=self._settings
        )

        job = NoteGenerationJob(
            user_id=user_id,
            source_type=payload.source_type.value,
            source_reference=source_label[:500],
            generation_mode=payload.generation_mode.value,
            detail_level=payload.detail_level.value,
            status="running",
        )
        self._jobs.create(job)
        self._db.commit()
        self._db.refresh(job)

        system_prompt, user_prompt = build_note_generation_prompts(
            source_text=cleaned_source,
            generation_mode=payload.generation_mode,
            detail_level=payload.detail_level,
            source_label=source_label,
            language=payload.language,
            instructions=payload.instructions,
        )
        orchestrator = AIOrchestrator(
            provider=self._ai_provider, settings=self._ai_settings
        )

        parsed: StructuredNoteAIOutput | None = None
        sanitized_html = ""
        last_err: Exception | None = None

        try:
            for attempt in range(2):
                prompt_text = (
                    user_prompt
                    if attempt == 0
                    else (
                        f"{user_prompt}\n\n"
                        f"CORRECTION REQUIRED: Previous note output failed validation ({last_err}). "
                        "Provide complete semantic HTML inside content_html."
                    )
                )
                try:
                    candidate, _meta = orchestrator.run_structured(
                        request=AIRequest(
                            system_prompt=system_prompt,
                            user_prompt=prompt_text,
                            temperature=0.2,
                            max_output_tokens=self._ai_settings.ai_max_output_tokens,
                            json_mode=True,
                        ),
                        schema=StructuredNoteAIOutput,
                    )
                    sanitized_html = validate_generated_note_output(candidate)
                    parsed = candidate
                    break
                except (AIProviderResponseError, NotesStructureError) as exc:
                    last_err = exc
                    continue

            if parsed is None:
                raise NotesStructureError(
                    f"AI note generation failed validation: {last_err}"
                )
        except AppBaseError as exc:
            job.status = "failed"
            job.error_message = exc.message
            job.completed_at = datetime.now(timezone.utc)
            self._db.commit()
            raise

        template_type = (
            payload.template_type
            or _map_generation_mode_to_template(payload.generation_mode)
        )
        final_title = (payload.title or parsed.title).strip()[:255]
        extra_sections: list[str] = []
        if parsed.vocabulary_explanations:
            vocab_items = "".join(
                f"<li>{sanitize_rich_html(v)}</li>" for v in parsed.vocabulary_explanations
            )
            extra_sections.append(
                f"<h3>Key Terms Explained</h3><ul>{vocab_items}</ul>"
            )
        full_html = sanitize_rich_html(
            f"{sanitized_html}\n{''.join(extra_sections)}"
        )

        note = Note(
            user_id=user_id,
            folder_id=payload.folder_id,
            title=final_title,
            content=full_html,
            content_format=NoteContentFormat.HTML.value,
            template_type=template_type.value,
            description=parsed.description
            or f"AI-generated {payload.generation_mode.value} notes from {source_label}.",
            version=1,
        )
        note.sources.append(
            NoteSource(
                source_type=payload.source_type.value,
                source_id=resolved_source_id,
                source_page_number=resolved_page,
                source_reference=source_label[:500],
            )
        )
        self._notes.create(note)
        job.note_id = note.id
        job.status = "completed"
        job.completed_at = datetime.now(timezone.utc)
        self._db.commit()
        return (
            self._jobs.get_owned_or_raise(job.id, user_id),
            self._notes.get_owned_or_raise(note.id, user_id),
        )

    def get_job(self, *, job_id: UUID, user_id: UUID) -> NoteGenerationJob:
        return self._jobs.get_owned_or_raise(job_id, user_id)

    def cancel_job(self, *, job_id: UUID, user_id: UUID) -> NoteGenerationJob:
        job = self._jobs.get_owned_or_raise(job_id, user_id)
        if job.status in {"completed", "failed", "cancelled"}:
            raise NoteConflictError(
                f"Cannot cancel generation job in '{job.status}' status."
            )
        job.status = "cancelled"
        job.completed_at = datetime.now(timezone.utc)
        self._db.commit()
        self._db.refresh(job)
        return job


class NotePreferenceService:
    def __init__(self, db: Session) -> None:
        self._db = db
        self._repo = NotePreferenceRepository(db)

    def get_preferences(self, *, user_id: UUID) -> NotePreference:
        pref = self._repo.get_or_create_default(user_id)
        self._db.commit()
        self._db.refresh(pref)
        return pref

    def update_preferences(
        self, *, user_id: UUID, payload: NotePreferenceUpdateRequest
    ) -> NotePreference:
        pref = self._repo.get_or_create_default(user_id)
        for field, value in payload.model_dump(exclude_unset=True).items():
            setattr(pref, field, value)
        self._db.commit()
        self._db.refresh(pref)
        return pref


__all__ = [
    "NoteAnnotationService",
    "NoteFolderService",
    "NoteGenerationService",
    "NotePreferenceService",
    "NoteService",
    "NoteTagService",
]
