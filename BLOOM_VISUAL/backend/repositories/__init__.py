"""Repositories for BLOOM_VISUAL visualizations, nodes, edges, revisions, and preferences."""

from datetime import datetime, timezone
from uuid import UUID

from sqlalchemy import delete, func, select
from sqlalchemy.orm import Session, selectinload

from BLOOM_VISUAL.backend.exceptions import (
    VisualizationAccessDenied,
    VisualizationNotFound,
)
from BLOOM_VISUAL.backend.models import (
    Visualization,
    VisualizationEdge,
    VisualizationNode,
    VisualizationPreference,
    VisualizationRevision,
)


class VisualizationRepository:
    def __init__(self, db: Session) -> None:
        self.db = db

    def create(self, viz: Visualization) -> Visualization:
        self.db.add(viz)
        self.db.flush()
        return viz

    def get_owned_or_raise(self, visualization_id: UUID, user_id: UUID) -> Visualization:
        stmt = (
            select(Visualization)
            .options(
                selectinload(Visualization.nodes),
                selectinload(Visualization.edges),
            )
            .where(Visualization.id == visualization_id)
        )
        viz = self.db.scalar(stmt)
        if viz is None:
            raise VisualizationNotFound()
        if viz.user_id != user_id:
            raise VisualizationAccessDenied()
        return viz

    def list_for_user(
        self,
        *,
        user_id: UUID,
        page: int = 1,
        page_size: int = 20,
        diagram_type: str | None = None,
        search: str | None = None,
    ) -> tuple[list[Visualization], int]:
        filters = [Visualization.user_id == user_id]
        if diagram_type:
            filters.append(Visualization.diagram_type == diagram_type.lower())
        if search and search.strip():
            filters.append(Visualization.title.ilike(f"%{search.strip()}%"))

        total = int(
            self.db.scalar(
                select(func.count()).select_from(Visualization).where(*filters)
            )
            or 0
        )
        offset = (page - 1) * page_size
        items = list(
            self.db.scalars(
                select(Visualization)
                .options(
                    selectinload(Visualization.nodes),
                    selectinload(Visualization.edges),
                )
                .where(*filters)
                .order_by(Visualization.updated_at.desc())
                .offset(offset)
                .limit(page_size)
            ).all()
        )
        return items, total

    def replace_graph(
        self,
        *,
        visualization_id: UUID,
        nodes: list[VisualizationNode],
        edges: list[VisualizationEdge],
    ) -> None:
        self.db.execute(
            delete(VisualizationEdge).where(
                VisualizationEdge.visualization_id == visualization_id
            )
        )
        self.db.execute(
            delete(VisualizationNode).where(
                VisualizationNode.visualization_id == visualization_id
            )
        )
        self.db.flush()
        for n in nodes:
            self.db.add(n)
        for e in edges:
            self.db.add(e)
        self.db.flush()

    def next_revision_number(self, visualization_id: UUID) -> int:
        current_max = self.db.scalar(
            select(func.max(VisualizationRevision.revision_number)).where(
                VisualizationRevision.visualization_id == visualization_id
            )
        )
        return int(current_max or 0) + 1

    def add_revision(self, rev: VisualizationRevision) -> VisualizationRevision:
        self.db.add(rev)
        self.db.flush()
        return rev

    def list_revisions(self, visualization_id: UUID) -> list[VisualizationRevision]:
        stmt = (
            select(VisualizationRevision)
            .where(VisualizationRevision.visualization_id == visualization_id)
            .order_by(VisualizationRevision.revision_number.desc())
        )
        return list(self.db.scalars(stmt).all())

    def delete(self, viz: Visualization) -> None:
        self.db.delete(viz)
        self.db.flush()


class VisualizationPreferenceRepository:
    def __init__(self, db: Session) -> None:
        self.db = db

    def get_or_create_default(self, user_id: UUID) -> VisualizationPreference:
        pref = self.db.scalar(
            select(VisualizationPreference).where(
                VisualizationPreference.user_id == user_id
            )
        )
        if pref is not None:
            return pref
        pref = VisualizationPreference(user_id=user_id)
        self.db.add(pref)
        self.db.flush()
        return pref

    def update_fields(
        self, pref: VisualizationPreference, updates: dict[str, object]
    ) -> VisualizationPreference:
        for k, v in updates.items():
            setattr(pref, k, v)
        pref.updated_at = datetime.now(timezone.utc)
        self.db.flush()
        return pref


__all__ = ["VisualizationPreferenceRepository", "VisualizationRepository"]
