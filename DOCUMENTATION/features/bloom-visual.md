# Feature Specification: BLOOM VISUAL (Version 1)

- **API Mount:** `/api/v1/visual/*` (`POST /generate`, `GET/PUT/PATCH/DELETE /visualizations`, `POST /duplicate`, `GET /revisions`, `GET/PUT /preferences`, `POST /export`).
- **Database Tables:** `visualizations`, `visualization_nodes`, `visualization_edges`, `visualization_preferences`, `visualization_revisions` (migration `b4933fb98ff2`).
- **Formats & Validation:** `mind_map`, `concept_map`, `flowchart`, `visual_summary`; validates unique node/edge IDs and valid endpoints before persisting.
- **Exports:** Server-side SVG, PNG (`Pillow`), and PDF (`ReportLab` with accessible textual outline) stored/served safely via `FILE_STORAGE`.
