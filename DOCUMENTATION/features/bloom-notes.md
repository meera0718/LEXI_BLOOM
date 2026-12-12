# Feature Guide: BLOOM NOTES

## Backend Endpoints (`/api/v1/notes`)

- `POST /`, `GET /`, `GET /{note_id}`, `PUT /{note_id}`, `PATCH /{note_id}`, `DELETE /{note_id}` — Notes CRUD with optimistic concurrency (`expected_version`) and ownership checks.
- `POST /{note_id}/duplicate`, `POST /{note_id}/pin`, `POST /{note_id}/favourite`, `POST /{note_id}/archive` — Note actions.
- `GET /search` — Full-text filter across owned notes (query, folder, tag, source type, archived).
- `POST/GET /folders`, `GET/PUT/DELETE /folders/{folder_id}` — Hierarchical folders.
- `POST/GET /tags`, `PUT/DELETE /tags/{tag_id}` — Tag management.
- `POST/GET /{note_id}/annotations`, `PUT/DELETE /{note_id}/annotations/{annotation_id}` — Selection highlights, comments, questions, and source-linked bookmarks.
- `POST /generate`, `GET /generation-jobs/{job_id}`, `POST /generation-jobs/{job_id}/cancel` — AI note generation across 7 modes (`quick`, `detailed`, `revision`, `cornell`, `question_based`, `step_by_step`, `visual_structure`) and 3 detail levels.
- `POST /{note_id}/export` — Real server-side `pdf`, `docx`, `markdown`, and `txt` export download.
- `GET /preferences`, `PUT /preferences` — Dyslexia-friendly editor typography, spacing, theme, and focus-mode preferences.

## Testing

- Unit & API tests: `BLOOM_NOTES/backend/tests/test_notes_backend.py` (SQLite + `ControlledNotesAIProvider` + `UnconfiguredAIProvider`).
- Frontend tests: `BLOOM_NOTES/frontend/src/tests/NotesWorkspace.test.tsx` (Vitest + TipTap v3 + mocked `fetch` + simulated `SpeechSynthesis`).
