"""Repositories for BLOOM_NOTES with user ownership checks."""

from uuid import UUID

from sqlalchemy import func, or_, select
from sqlalchemy.orm import Session, selectinload

from BLOOM_NOTES.backend.exceptions import (
    AnnotationNotFound,
    FolderNotFound,
    NoteConflictError,
    NoteGenerationJobNotFound,
    NoteNotFound,
    NotesAccessDenied,
    TagNotFound,
)
from BLOOM_NOTES.backend.models import (
    Note,
    NoteAnnotation,
    NoteFolder,
    NoteGenerationJob,
    NotePreference,
    NoteSource,
    NoteTag,
    NoteTagAssignment,
)


class NoteFolderRepository:
    def __init__(self, db: Session) -> None:
        self.db = db

    def get_owned_or_raise(self, folder_id: UUID, user_id: UUID) -> NoteFolder:
        folder = self.db.scalar(select(NoteFolder).where(NoteFolder.id == folder_id))
        if folder is None:
            raise FolderNotFound()
        if folder.user_id != user_id:
            raise NotesAccessDenied()
        return folder

    def list_for_user(self, *, user_id: UUID) -> list[NoteFolder]:
        return list(
            self.db.scalars(
                select(NoteFolder)
                .where(NoteFolder.user_id == user_id)
                .order_by(NoteFolder.name.asc())
            ).all()
        )

    def create(self, folder: NoteFolder) -> NoteFolder:
        existing = self.db.scalar(
            select(NoteFolder).where(
                NoteFolder.user_id == folder.user_id,
                func.lower(NoteFolder.name) == folder.name.strip().lower(),
                NoteFolder.parent_folder_id == folder.parent_folder_id,
            )
        )
        if existing is not None:
            raise NoteConflictError(f"Folder '{folder.name}' already exists.")
        self.db.add(folder)
        self.db.flush()
        return folder

    def delete(self, folder: NoteFolder) -> None:
        self.db.delete(folder)
        self.db.flush()


class NoteTagRepository:
    def __init__(self, db: Session) -> None:
        self.db = db

    def get_owned_or_raise(self, tag_id: UUID, user_id: UUID) -> NoteTag:
        tag = self.db.scalar(select(NoteTag).where(NoteTag.id == tag_id))
        if tag is None:
            raise TagNotFound()
        if tag.user_id != user_id:
            raise NotesAccessDenied()
        return tag

    def list_for_user(self, *, user_id: UUID) -> list[NoteTag]:
        return list(
            self.db.scalars(
                select(NoteTag)
                .where(NoteTag.user_id == user_id)
                .order_by(NoteTag.name.asc())
            ).all()
        )

    def resolve_owned_tags(self, *, tag_ids: list[UUID], user_id: UUID) -> list[NoteTag]:
        if not tag_ids:
            return []
        tags = []
        for tid in dict.fromkeys(tag_ids):
            tags.append(self.get_owned_or_raise(tid, user_id))
        return tags

    def create(self, tag: NoteTag) -> NoteTag:
        existing = self.db.scalar(
            select(NoteTag).where(
                NoteTag.user_id == tag.user_id,
                func.lower(NoteTag.name) == tag.name.strip().lower(),
            )
        )
        if existing is not None:
            raise NoteConflictError(f"Tag '{tag.name}' already exists.")
        self.db.add(tag)
        self.db.flush()
        return tag

    def delete(self, tag: NoteTag) -> None:
        self.db.delete(tag)
        self.db.flush()


class NoteRepository:
    def __init__(self, db: Session) -> None:
        self.db = db

    def get_owned_or_raise(self, note_id: UUID, user_id: UUID) -> Note:
        stmt = (
            select(Note)
            .options(
                selectinload(Note.tags),
                selectinload(Note.annotations),
                selectinload(Note.sources),
            )
            .where(Note.id == note_id)
        )
        note = self.db.scalar(stmt)
        if note is None:
            raise NoteNotFound()
        if note.user_id != user_id:
            raise NotesAccessDenied()
        return note

    def create(self, note: Note) -> Note:
        self.db.add(note)
        self.db.flush()
        return note

    def list_for_user(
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
        stmt = select(Note).options(selectinload(Note.tags)).where(Note.user_id == user_id)

        if archived is True:
            stmt = stmt.where(Note.is_archived.is_(True))
        elif archived is False:
            stmt = stmt.where(Note.is_archived.is_(False))
        if folder_id is not None:
            stmt = stmt.where(Note.folder_id == folder_id)
        if pinned_only is True:
            stmt = stmt.where(Note.is_pinned.is_(True))
        if favourite_only is True:
            stmt = stmt.where(Note.is_favourite.is_(True))
        if tag_id is not None:
            stmt = stmt.join(
                NoteTagAssignment, NoteTagAssignment.note_id == Note.id
            ).where(NoteTagAssignment.tag_id == tag_id)
        if source_type:
            stmt = stmt.join(NoteSource, NoteSource.note_id == Note.id).where(
                NoteSource.source_type == source_type
            )
        if search and search.strip():
            pattern = f"%{search.strip()}%"
            stmt = stmt.where(
                or_(
                    Note.title.ilike(pattern),
                    Note.description.ilike(pattern),
                    Note.content.ilike(pattern),
                )
            )

        count_stmt = select(func.count()).select_from(stmt.subquery())
        total = int(self.db.scalar(count_stmt) or 0)

        sort_col = {
            "title": Note.title,
            "created_at": Note.created_at,
            "updated_at": Note.updated_at,
        }.get(sort_by, Note.updated_at)
        order_expr = sort_col.asc() if sort_order == "asc" else sort_col.desc()

        rows = list(
            self.db.scalars(
                stmt.order_by(Note.is_pinned.desc(), order_expr)
                .offset((page - 1) * page_size)
                .limit(page_size)
            ).all()
        )
        return rows, total

    def delete(self, note: Note) -> None:
        self.db.delete(note)
        self.db.flush()


class NoteAnnotationRepository:
    def __init__(self, db: Session) -> None:
        self.db = db

    def get_owned_or_raise(self, annotation_id: UUID, user_id: UUID) -> NoteAnnotation:
        ann = self.db.scalar(
            select(NoteAnnotation).where(NoteAnnotation.id == annotation_id)
        )
        if ann is None:
            raise AnnotationNotFound()
        if ann.user_id != user_id:
            raise NotesAccessDenied()
        return ann

    def list_for_note(self, *, note_id: UUID) -> list[NoteAnnotation]:
        return list(
            self.db.scalars(
                select(NoteAnnotation)
                .where(NoteAnnotation.note_id == note_id)
                .order_by(NoteAnnotation.created_at.asc())
            ).all()
        )

    def create(self, ann: NoteAnnotation) -> NoteAnnotation:
        self.db.add(ann)
        self.db.flush()
        return ann

    def delete(self, ann: NoteAnnotation) -> None:
        self.db.delete(ann)
        self.db.flush()


class NoteGenerationJobRepository:
    def __init__(self, db: Session) -> None:
        self.db = db

    def get_owned_or_raise(self, job_id: UUID, user_id: UUID) -> NoteGenerationJob:
        job = self.db.scalar(
            select(NoteGenerationJob).where(NoteGenerationJob.id == job_id)
        )
        if job is None:
            raise NoteGenerationJobNotFound()
        if job.user_id != user_id:
            raise NotesAccessDenied()
        return job

    def create(self, job: NoteGenerationJob) -> NoteGenerationJob:
        self.db.add(job)
        self.db.flush()
        return job


class NotePreferenceRepository:
    def __init__(self, db: Session) -> None:
        self.db = db

    def get_or_create_default(self, user_id: UUID) -> NotePreference:
        pref = self.db.scalar(
            select(NotePreference).where(NotePreference.user_id == user_id)
        )
        if pref is None:
            pref = NotePreference(user_id=user_id)
            self.db.add(pref)
            self.db.flush()
        return pref


__all__ = [
    "NoteAnnotationRepository",
    "NoteFolderRepository",
    "NoteGenerationJobRepository",
    "NotePreferenceRepository",
    "NoteRepository",
    "NoteTagRepository",
]
