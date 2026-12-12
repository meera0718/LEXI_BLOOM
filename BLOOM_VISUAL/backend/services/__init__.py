"""Services for BLOOM_VISUAL diagram generation, editing, persistence, preferences, and export."""

from datetime import datetime, timezone
from uuid import UUID

from sqlalchemy.orm import Session

from AI_ENGINE.adapters import create_ai_provider
from AI_ENGINE.configuration import AISettings, get_ai_settings
from AI_ENGINE.error_handling import AIProviderResponseError
from AI_ENGINE.orchestration import AIOrchestrator
from AI_ENGINE.providers import BaseAIProvider
from AI_ENGINE.types import AIRequest
from BLOOM_READER.backend.services import ReadingService
from BLOOM_SIMPLIFY.backend.services import SimplifyHistoryService
from BLOOM_VISUAL.backend.config import VisualSettings, get_visual_settings
from BLOOM_VISUAL.backend.exceptions import (
    InvalidVisualizationInput,
    VisualizationExportError,
    VisualizationStructureError,
)
from BLOOM_VISUAL.backend.exporters import render_diagram_export
from BLOOM_VISUAL.backend.generators import build_diagram_prompts
from BLOOM_VISUAL.backend.models import (
    Visualization,
    VisualizationEdge,
    VisualizationNode,
    VisualizationPreference,
    VisualizationRevision,
)
from BLOOM_VISUAL.backend.repositories import (
    VisualizationPreferenceRepository,
    VisualizationRepository,
)
from BLOOM_VISUAL.backend.schemas import (
    VisualizationGenerateRequest,
    VisualizationPatchRequest,
    VisualizationPreferenceUpdateRequest,
    VisualizationPutRequest,
)
from BLOOM_VISUAL.backend.types import (
    AIEdgePayload,
    AINodePayload,
    DiagramComplexity,
    DiagramDetailLevel,
    DiagramExportFormat,
    DiagramNodeType,
    DiagramType,
    StructuredDiagramAIOutput,
    VisualSourceType,
)
from BLOOM_VISUAL.backend.validators import (
    validate_diagram_structure,
    validate_generation_text,
)
from FILE_STORAGE.storage_adapters import StorageAdapter, StorageOperationError
from FILE_STORAGE.validation import sanitize_filename


class VisualizationPreferenceService:
    def __init__(self, db: Session) -> None:
        self._db = db
        self._repo = VisualizationPreferenceRepository(db)

    def get_preferences(self, *, user_id: UUID) -> VisualizationPreference:
        pref = self._repo.get_or_create_default(user_id)
        self._db.commit()
        self._db.refresh(pref)
        return pref

    def update_preferences(
        self, *, user_id: UUID, payload: VisualizationPreferenceUpdateRequest
    ) -> VisualizationPreference:
        pref = self._repo.get_or_create_default(user_id)
        raw = payload.model_dump(exclude_unset=True)
        updates = {
            k: (v.value if hasattr(v, "value") else v) for k, v in raw.items()
        }
        if updates:
            self._repo.update_fields(pref, updates)
        self._db.commit()
        self._db.refresh(pref)
        return pref


class VisualizationService:
    def __init__(
        self,
        *,
        db: Session,
        storage: StorageAdapter | None = None,
        settings: VisualSettings | None = None,
        ai_provider: BaseAIProvider | None = None,
        ai_settings: AISettings | None = None,
    ) -> None:
        self._db = db
        self._storage = storage
        self._settings = settings or get_visual_settings()
        self._ai_settings = ai_settings or get_ai_settings()
        self._ai_provider = ai_provider or create_ai_provider(self._ai_settings)
        self._repo = VisualizationRepository(db)
        self._prefs = VisualizationPreferenceRepository(db)

    def _resolve_source_text(
        self, *, user_id: UUID, payload: VisualizationGenerateRequest
    ) -> tuple[str, str, dict[str, object], list[str]]:
        if payload.source_text and payload.source_text.strip():
            cleaned = validate_generation_text(
                source_text=payload.source_text, settings=self._settings
            )
            return cleaned, cleaned[:500], {}, []

        if (
            payload.source_type == VisualSourceType.READER_DOCUMENT
            and payload.source_document_id
        ):
            reader = ReadingService(self._db)
            doc, pages = reader.get_document_content(
                document_id=payload.source_document_id, user_id=user_id
            )
            if doc.processing_status in {"queued", "processing"}:
                raise InvalidVisualizationInput(
                    "Document extraction is still in progress. Wait for completion before generating."
                )
            if doc.processing_status == "failed":
                raise InvalidVisualizationInput(
                    "Document extraction failed. Retry extraction in Reader before generating a visual."
                )
            if payload.source_page_number is not None:
                page = reader.get_document_page(
                    document_id=payload.source_document_id,
                    page_number=payload.source_page_number,
                    user_id=user_id,
                )
                text = validate_generation_text(
                    source_text=f"[Page {page.page_number}]\n{page.extracted_text}",
                    settings=self._settings,
                )
                return (
                    text,
                    text[:500],
                    {
                        "source_document_filename": doc.original_filename,
                        "pages_covered": [page.page_number],
                        "condensed_long_document": False,
                    },
                    [],
                )

            selected_pages = [
                p
                for p in pages
                if (p.extracted_text or "").strip()
                and (payload.page_start is None or p.page_number >= payload.page_start)
                and (payload.page_end is None or p.page_number <= payload.page_end)
            ]
            if not selected_pages:
                raise InvalidVisualizationInput(
                    "The selected document has no extracted text in the chosen page range."
                )

            page_blocks = [
                f"[Page {p.page_number}]\n{p.extracted_text.strip()}"
                for p in selected_pages
            ]
            combined = "\n\n".join(page_blocks)
            extra_warnings: list[str] = []
            condensed = False
            max_chars = self._settings.max_input_chars

            if len(combined) > max_chars:
                condensed = True
                per_page_budget = max(180, (max_chars - 200) // len(selected_pages))
                condensed_blocks = []
                for p in selected_pages:
                    body = p.extracted_text.strip()
                    snippet = (
                        body[:per_page_budget].rstrip() + "..."
                        if len(body) > per_page_budget
                        else body
                    )
                    condensed_blocks.append(f"[Page {p.page_number}]\n{snippet}")
                combined = "\n\n".join(condensed_blocks)[:max_chars].rstrip()
                extra_warnings.append(
                    f"Long document ({len(selected_pages)} pages) was proportionally condensed per page to fit within {max_chars} characters while preserving all page references."
                )

            text = validate_generation_text(
                source_text=combined, settings=self._settings
            )
            return (
                text,
                text[:500],
                {
                    "source_document_filename": doc.original_filename,
                    "pages_covered": [p.page_number for p in selected_pages],
                    "condensed_long_document": condensed,
                },
                extra_warnings,
            )

        if (
            payload.source_type == VisualSourceType.SIMPLIFY_RESULT
            and payload.source_result_id
        ):
            simplify = SimplifyHistoryService(self._db)
            res = simplify.get_result(
                result_id=payload.source_result_id, user_id=user_id
            )
            text = validate_generation_text(
                source_text=res.simplified_text, settings=self._settings
            )
            return text, text[:500], {}, []

        raise InvalidVisualizationInput(
            "Provide source_text or a valid source_document_id / source_result_id."
        )

    def generate_visualization(
        self, *, user_id: UUID, payload: VisualizationGenerateRequest
    ) -> Visualization:
        prefs = self._prefs.get_or_create_default(user_id)
        diagram_type = payload.diagram_type or DiagramType(prefs.default_diagram_type)
        complexity = (
            DiagramComplexity(payload.complexity)
            if payload.complexity is not None
            else DiagramComplexity(prefs.default_complexity)
        )
        detail_level = payload.detail_level or DiagramDetailLevel(
            prefs.default_detail_level
        )
        language = payload.language or prefs.preferred_language

        source_text, source_ref, source_meta, prep_warnings = self._resolve_source_text(
            user_id=user_id, payload=payload
        )
        system_prompt, user_prompt = build_diagram_prompts(
            source_text=source_text,
            diagram_type=diagram_type,
            complexity=complexity,
            detail_level=detail_level,
            language=language,
            instructions=payload.instructions,
            audience=payload.audience,
            include_definitions=payload.include_definitions,
            include_examples=payload.include_examples,
            include_formulas=payload.include_formulas,
            include_relationships=payload.include_relationships,
            document_title=(
                str(source_meta.get("source_document_filename"))
                if source_meta.get("source_document_filename")
                else None
            ),
        )

        orchestrator = AIOrchestrator(
            provider=self._ai_provider, settings=self._ai_settings
        )

        parsed: StructuredDiagramAIOutput | None = None
        safe_meta: dict[str, object] = {}
        last_err: Exception | None = None

        # Up to 2 attempts if AI returns structurally invalid node/edge graph
        for attempt in range(2):
            prompt_to_send = user_prompt
            if attempt == 1 and last_err is not None:
                prompt_to_send = (
                    f"{user_prompt}\n\n"
                    f"CORRECTION REQUIRED: Previous output failed validation ({last_err}). "
                    "Ensure unique node_identifier/edge_identifier values and valid edge endpoints."
                )
            try:
                candidate, meta = orchestrator.run_structured(
                    request=AIRequest(
                        system_prompt=system_prompt,
                        user_prompt=prompt_to_send,
                        temperature=0.2,
                        max_output_tokens=max(4096, self._ai_settings.ai_max_output_tokens),
                        json_mode=True,
                    ),
                    schema=StructuredDiagramAIOutput,
                )
                validate_diagram_structure(
                    nodes=candidate.nodes,
                    edges=candidate.edges,
                    settings=self._settings,
                )
                parsed = candidate
                safe_meta = meta.to_safe_dict()
                break
            except (AIProviderResponseError, VisualizationStructureError) as exc:
                last_err = exc
                continue

        if parsed is None:
            raise VisualizationStructureError(
                f"AI diagram output failed validation: {last_err}"
            )

        merged_warnings = list(dict.fromkeys([*prep_warnings, *parsed.warnings]))
        viz = Visualization(
            user_id=user_id,
            title=(payload.title or parsed.title).strip()[:255],
            diagram_type=diagram_type.value,
            source_type=payload.source_type.value,
            source_document_id=payload.source_document_id,
            source_result_id=payload.source_result_id,
            source_page_number=payload.source_page_number,
            source_text_reference=source_ref,
            generation_instructions=payload.instructions,
            layout_metadata=parsed.layout_metadata,
            generation_metadata={
                **safe_meta,
                **source_meta,
                "complexity": complexity.value,
                "detail_level": detail_level.value,
                "language": language,
                "audience": payload.audience,
            },
            warnings=merged_warnings,
            status="completed",
        )
        self._repo.create(viz)

        node_models = [
            VisualizationNode(
                visualization_id=viz.id,
                node_identifier=n.node_identifier,
                node_type=n.node_type.value,
                label=n.label,
                description=n.description,
                position_x=n.position_x,
                position_y=n.position_y,
                styling_metadata=n.styling_metadata,
            )
            for n in parsed.nodes
        ]
        edge_models = [
            VisualizationEdge(
                visualization_id=viz.id,
                edge_identifier=e.edge_identifier,
                source_node_identifier=e.source_node_identifier,
                target_node_identifier=e.target_node_identifier,
                relationship_label=e.relationship_label,
                edge_type=e.edge_type,
                styling_metadata=e.styling_metadata,
            )
            for e in parsed.edges
        ]
        self._repo.replace_graph(
            visualization_id=viz.id, nodes=node_models, edges=edge_models
        )
        self._repo.add_revision(
            VisualizationRevision(
                visualization_id=viz.id,
                revision_number=1,
                title=viz.title,
                snapshot_json={
                    "title": viz.title,
                    "diagram_type": viz.diagram_type,
                    "nodes": [n.model_dump() for n in parsed.nodes],
                    "edges": [e.model_dump() for e in parsed.edges],
                },
                change_summary="Generated initial diagram",
            )
        )
        self._db.commit()
        self._db.expire(viz, ["nodes", "edges", "revisions"])
        return self._repo.get_owned_or_raise(viz.id, user_id)

    def list_visualizations(
        self,
        *,
        user_id: UUID,
        page: int = 1,
        page_size: int = 20,
        diagram_type: str | None = None,
        search: str | None = None,
    ) -> tuple[list[Visualization], int]:
        return self._repo.list_for_user(
            user_id=user_id,
            page=page,
            page_size=page_size,
            diagram_type=diagram_type,
            search=search,
        )

    def get_visualization(
        self, *, visualization_id: UUID, user_id: UUID
    ) -> Visualization:
        return self._repo.get_owned_or_raise(visualization_id, user_id)

    def _apply_graph_update(
        self,
        *,
        viz: Visualization,
        user_id: UUID,
        nodes: list[AINodePayload],
        edges: list[AIEdgePayload],
        change_summary: str,
    ) -> Visualization:
        validate_diagram_structure(
            nodes=nodes, edges=edges, settings=self._settings
        )
        node_models = [
            VisualizationNode(
                visualization_id=viz.id,
                node_identifier=n.node_identifier,
                node_type=n.node_type.value,
                label=n.label,
                description=n.description,
                position_x=n.position_x,
                position_y=n.position_y,
                styling_metadata=n.styling_metadata,
            )
            for n in nodes
        ]
        edge_models = [
            VisualizationEdge(
                visualization_id=viz.id,
                edge_identifier=e.edge_identifier,
                source_node_identifier=e.source_node_identifier,
                target_node_identifier=e.target_node_identifier,
                relationship_label=e.relationship_label,
                edge_type=e.edge_type,
                styling_metadata=e.styling_metadata,
            )
            for e in edges
        ]
        self._repo.replace_graph(
            visualization_id=viz.id, nodes=node_models, edges=edge_models
        )
        viz.updated_at = datetime.now(timezone.utc)
        rev_num = self._repo.next_revision_number(viz.id)
        self._repo.add_revision(
            VisualizationRevision(
                visualization_id=viz.id,
                revision_number=rev_num,
                title=viz.title,
                snapshot_json={
                    "title": viz.title,
                    "diagram_type": viz.diagram_type,
                    "nodes": [n.model_dump() for n in nodes],
                    "edges": [e.model_dump() for e in edges],
                },
                change_summary=change_summary,
            )
        )
        self._db.commit()
        self._db.expire(viz, ["nodes", "edges", "revisions"])
        return self._repo.get_owned_or_raise(viz.id, user_id)

    def put_visualization(
        self,
        *,
        visualization_id: UUID,
        user_id: UUID,
        payload: VisualizationPutRequest,
    ) -> Visualization:
        viz = self._repo.get_owned_or_raise(visualization_id, user_id)
        viz.title = payload.title.strip()
        viz.diagram_type = payload.diagram_type.value
        viz.layout_metadata = payload.layout_metadata
        return self._apply_graph_update(
            viz=viz,
            user_id=user_id,
            nodes=payload.nodes,
            edges=payload.edges,
            change_summary=payload.change_summary,
        )

    def patch_visualization(
        self,
        *,
        visualization_id: UUID,
        user_id: UUID,
        payload: VisualizationPatchRequest,
    ) -> Visualization:
        viz = self._repo.get_owned_or_raise(visualization_id, user_id)
        if payload.title is not None:
            viz.title = payload.title.strip()
        if payload.layout_metadata is not None:
            viz.layout_metadata = payload.layout_metadata

        nodes = (
            payload.nodes
            if payload.nodes is not None
            else [
                AINodePayload(
                    node_identifier=n.node_identifier,
                    node_type=DiagramNodeType(n.node_type),
                    label=n.label,
                    description=n.description,
                    position_x=n.position_x,
                    position_y=n.position_y,
                    styling_metadata=n.styling_metadata,
                )
                for n in viz.nodes
            ]
        )
        edges = (
            payload.edges
            if payload.edges is not None
            else [
                AIEdgePayload(
                    edge_identifier=e.edge_identifier,
                    source_node_identifier=e.source_node_identifier,
                    target_node_identifier=e.target_node_identifier,
                    relationship_label=e.relationship_label,
                    edge_type=e.edge_type,
                    styling_metadata=e.styling_metadata,
                )
                for e in viz.edges
            ]
        )
        return self._apply_graph_update(
            viz=viz,
            user_id=user_id,
            nodes=nodes,
            edges=edges,
            change_summary=payload.change_summary,
        )

    def duplicate_visualization(
        self, *, visualization_id: UUID, user_id: UUID
    ) -> Visualization:
        orig = self._repo.get_owned_or_raise(visualization_id, user_id)
        clone = Visualization(
            user_id=user_id,
            title=f"{orig.title[:245]} (Copy)",
            diagram_type=orig.diagram_type,
            source_type=orig.source_type,
            source_document_id=orig.source_document_id,
            source_result_id=orig.source_result_id,
            source_page_number=orig.source_page_number,
            source_text_reference=orig.source_text_reference,
            generation_instructions=orig.generation_instructions,
            layout_metadata=dict(orig.layout_metadata),
            generation_metadata=dict(orig.generation_metadata),
            warnings=list(orig.warnings),
            status="completed",
        )
        self._repo.create(clone)

        nodes = [
            VisualizationNode(
                visualization_id=clone.id,
                node_identifier=n.node_identifier,
                node_type=n.node_type,
                label=n.label,
                description=n.description,
                position_x=n.position_x,
                position_y=n.position_y,
                styling_metadata=dict(n.styling_metadata),
            )
            for n in orig.nodes
        ]
        edges = [
            VisualizationEdge(
                visualization_id=clone.id,
                edge_identifier=e.edge_identifier,
                source_node_identifier=e.source_node_identifier,
                target_node_identifier=e.target_node_identifier,
                relationship_label=e.relationship_label,
                edge_type=e.edge_type,
                styling_metadata=dict(e.styling_metadata),
            )
            for e in orig.edges
        ]
        self._repo.replace_graph(visualization_id=clone.id, nodes=nodes, edges=edges)
        self._repo.add_revision(
            VisualizationRevision(
                visualization_id=clone.id,
                revision_number=1,
                title=clone.title,
                snapshot_json={
                    "title": clone.title,
                    "diagram_type": clone.diagram_type,
                    "nodes": [
                        {
                            "node_identifier": n.node_identifier,
                            "node_type": n.node_type,
                            "label": n.label,
                            "description": n.description,
                            "position_x": n.position_x,
                            "position_y": n.position_y,
                            "styling_metadata": n.styling_metadata,
                        }
                        for n in nodes
                    ],
                    "edges": [
                        {
                            "edge_identifier": e.edge_identifier,
                            "source_node_identifier": e.source_node_identifier,
                            "target_node_identifier": e.target_node_identifier,
                            "relationship_label": e.relationship_label,
                            "edge_type": e.edge_type,
                            "styling_metadata": e.styling_metadata,
                        }
                        for e in edges
                    ],
                },
                change_summary=f"Duplicated from {orig.id}",
            )
        )
        self._db.commit()
        return self._repo.get_owned_or_raise(clone.id, user_id)

    def delete_visualization(
        self, *, visualization_id: UUID, user_id: UUID
    ) -> None:
        viz = self._repo.get_owned_or_raise(visualization_id, user_id)
        self._repo.delete(viz)
        self._db.commit()

    def list_revisions(
        self, *, visualization_id: UUID, user_id: UUID
    ) -> list[VisualizationRevision]:
        viz = self._repo.get_owned_or_raise(visualization_id, user_id)
        return self._repo.list_revisions(viz.id)

    def export_visualization(
        self,
        *,
        visualization_id: UUID,
        user_id: UUID,
        export_format: DiagramExportFormat,
    ) -> tuple[bytes, str, str]:
        viz = self._repo.get_owned_or_raise(visualization_id, user_id)
        try:
            content_bytes, mime_type = render_diagram_export(viz, export_format)
        except Exception as exc:
            raise VisualizationExportError(
                f"Failed to render {export_format.value.upper()} export."
            ) from exc

        if self._storage is not None:
            storage_key = f"users/{user_id}/exports/{viz.id}.{export_format.value}"
            try:
                self._storage.save_bytes(
                    storage_key, content_bytes, content_type=mime_type
                )
            except StorageOperationError:
                # Non-fatal if export caching fails; still return verified export bytes
                pass

        safe_base = sanitize_filename(viz.title, fallback="diagram").rsplit(".", 1)[0]
        download_name = f"{safe_base}.{export_format.value}"
        return content_bytes, mime_type, download_name


__all__ = ["VisualizationPreferenceService", "VisualizationService"]
