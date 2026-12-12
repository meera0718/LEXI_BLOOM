# BLOOM_VISUAL — Visual Learning & Concept Representation

## Current Implementation Status
- **Backend (`BLOOM_VISUAL/backend/`):** **Implemented (Version 1)** — `AI_ENGINE`-backed generation for `mind_map`, `concept_map`, `flowchart`, and `visual_summary`, strict graph validation, `visualizations` / `visualization_nodes` / `visualization_edges` / `visualization_revisions` / `visualization_preferences` persistence, duplication, and real server-side **PNG**, **SVG**, and **PDF** exports under `/api/v1/visual/*`.
- **Frontend (`BLOOM_VISUAL/frontend/`):** **Implemented (Version 1)** — Dashboard, search/filter, diagram generator, interactive `@xyflow/react` node/edge editor (drag, edit labels/descriptions/types, add/delete nodes & links, undo/redo, accessible text outline, revisions, PNG/SVG/PDF download), and Reader/Simplify integration.
