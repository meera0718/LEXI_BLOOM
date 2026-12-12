"""SQLAlchemy models for BLOOM_VISUAL visualizations, nodes, edges, revisions, and preferences."""

from datetime import datetime, timezone
from typing import TYPE_CHECKING, Any
import uuid

from sqlalchemy import (
    DateTime,
    Float,
    ForeignKey,
    Index,
    Integer,
    JSON,
    String,
    Text,
    UniqueConstraint,
    Uuid,
)
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.orm import Mapped, mapped_column, relationship

from BACKEND.app.core.database import Base
from BLOOM_VISUAL.backend.types import (
    DiagramComplexity,
    DiagramDetailLevel,
    DiagramType,
)

if TYPE_CHECKING:
    pass


class Visualization(Base):
    __tablename__ = "visualizations"
    __table_args__ = (
        Index("ix_visualizations_user_updated", "user_id", "updated_at"),
    )

    id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True), primary_key=True, default=uuid.uuid4
    )
    user_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("users.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    title: Mapped[str] = mapped_column(String(255), nullable=False)
    diagram_type: Mapped[str] = mapped_column(String(32), nullable=False, index=True)
    source_type: Mapped[str] = mapped_column(String(32), nullable=False, default="text")
    source_document_id: Mapped[uuid.UUID | None] = mapped_column(
        Uuid(as_uuid=True), nullable=True, index=True
    )
    source_result_id: Mapped[uuid.UUID | None] = mapped_column(
        Uuid(as_uuid=True), nullable=True, index=True
    )
    source_page_number: Mapped[int | None] = mapped_column(Integer, nullable=True)
    source_text_reference: Mapped[str | None] = mapped_column(Text, nullable=True)
    generation_instructions: Mapped[str | None] = mapped_column(Text, nullable=True)
    layout_metadata: Mapped[dict[str, Any]] = mapped_column(
        JSON().with_variant(JSONB(), "postgresql"), nullable=False, default=dict
    )
    generation_metadata: Mapped[dict[str, Any]] = mapped_column(
        JSON().with_variant(JSONB(), "postgresql"), nullable=False, default=dict
    )
    warnings: Mapped[list[str]] = mapped_column(
        JSON().with_variant(JSONB(), "postgresql"), nullable=False, default=list
    )
    status: Mapped[str] = mapped_column(String(32), nullable=False, default="completed")
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        default=lambda: datetime.now(timezone.utc),
        nullable=False,
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        default=lambda: datetime.now(timezone.utc),
        onupdate=lambda: datetime.now(timezone.utc),
        nullable=False,
    )

    nodes: Mapped[list["VisualizationNode"]] = relationship(
        back_populates="visualization",
        cascade="all, delete-orphan",
        order_by="VisualizationNode.created_at.asc()",
    )
    edges: Mapped[list["VisualizationEdge"]] = relationship(
        back_populates="visualization",
        cascade="all, delete-orphan",
        order_by="VisualizationEdge.created_at.asc()",
    )
    revisions: Mapped[list["VisualizationRevision"]] = relationship(
        back_populates="visualization",
        cascade="all, delete-orphan",
        order_by="VisualizationRevision.revision_number.desc()",
    )


class VisualizationNode(Base):
    __tablename__ = "visualization_nodes"
    __table_args__ = (
        UniqueConstraint(
            "visualization_id", "node_identifier", name="uq_viz_nodes_viz_identifier"
        ),
    )

    id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True), primary_key=True, default=uuid.uuid4
    )
    visualization_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("visualizations.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    node_identifier: Mapped[str] = mapped_column(String(64), nullable=False)
    node_type: Mapped[str] = mapped_column(String(32), nullable=False)
    label: Mapped[str] = mapped_column(String(200), nullable=False)
    description: Mapped[str | None] = mapped_column(Text, nullable=True)
    position_x: Mapped[float] = mapped_column(Float, nullable=False, default=0.0)
    position_y: Mapped[float] = mapped_column(Float, nullable=False, default=0.0)
    styling_metadata: Mapped[dict[str, Any]] = mapped_column(
        JSON().with_variant(JSONB(), "postgresql"), nullable=False, default=dict
    )
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        default=lambda: datetime.now(timezone.utc),
        nullable=False,
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        default=lambda: datetime.now(timezone.utc),
        onupdate=lambda: datetime.now(timezone.utc),
        nullable=False,
    )

    visualization: Mapped["Visualization"] = relationship(back_populates="nodes")


class VisualizationEdge(Base):
    __tablename__ = "visualization_edges"
    __table_args__ = (
        UniqueConstraint(
            "visualization_id", "edge_identifier", name="uq_viz_edges_viz_identifier"
        ),
    )

    id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True), primary_key=True, default=uuid.uuid4
    )
    visualization_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("visualizations.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    edge_identifier: Mapped[str] = mapped_column(String(64), nullable=False)
    source_node_identifier: Mapped[str] = mapped_column(String(64), nullable=False)
    target_node_identifier: Mapped[str] = mapped_column(String(64), nullable=False)
    relationship_label: Mapped[str | None] = mapped_column(String(160), nullable=True)
    edge_type: Mapped[str] = mapped_column(String(32), nullable=False, default="default")
    styling_metadata: Mapped[dict[str, Any]] = mapped_column(
        JSON().with_variant(JSONB(), "postgresql"), nullable=False, default=dict
    )
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        default=lambda: datetime.now(timezone.utc),
        nullable=False,
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        default=lambda: datetime.now(timezone.utc),
        onupdate=lambda: datetime.now(timezone.utc),
        nullable=False,
    )

    visualization: Mapped["Visualization"] = relationship(back_populates="edges")


class VisualizationPreference(Base):
    __tablename__ = "visualization_preferences"

    id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True), primary_key=True, default=uuid.uuid4
    )
    user_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("users.id", ondelete="CASCADE"),
        unique=True,
        nullable=False,
        index=True,
    )
    default_diagram_type: Mapped[str] = mapped_column(
        String(32), nullable=False, default=DiagramType.MIND_MAP.value
    )
    default_complexity: Mapped[str] = mapped_column(
        String(32), nullable=False, default=DiagramComplexity.STANDARD.value
    )
    default_detail_level: Mapped[str] = mapped_column(
        String(32), nullable=False, default=DiagramDetailLevel.BALANCED.value
    )
    preferred_language: Mapped[str] = mapped_column(
        String(32), nullable=False, default="English"
    )
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        default=lambda: datetime.now(timezone.utc),
        nullable=False,
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        default=lambda: datetime.now(timezone.utc),
        onupdate=lambda: datetime.now(timezone.utc),
        nullable=False,
    )


class VisualizationRevision(Base):
    __tablename__ = "visualization_revisions"
    __table_args__ = (
        UniqueConstraint(
            "visualization_id", "revision_number", name="uq_viz_revisions_num"
        ),
    )

    id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True), primary_key=True, default=uuid.uuid4
    )
    visualization_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("visualizations.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    revision_number: Mapped[int] = mapped_column(Integer, nullable=False)
    title: Mapped[str] = mapped_column(String(255), nullable=False)
    snapshot_json: Mapped[dict[str, Any]] = mapped_column(
        JSON().with_variant(JSONB(), "postgresql"), nullable=False
    )
    change_summary: Mapped[str] = mapped_column(String(255), nullable=False)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        default=lambda: datetime.now(timezone.utc),
        nullable=False,
    )

    visualization: Mapped["Visualization"] = relationship(back_populates="revisions")


__all__ = [
    "Visualization",
    "VisualizationEdge",
    "VisualizationNode",
    "VisualizationPreference",
    "VisualizationRevision",
]
