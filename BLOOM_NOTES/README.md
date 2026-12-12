# BLOOM_NOTES — Structured Learning Notes & Writing Assistance

## Implemented Architecture

`BLOOM_NOTES/` is an independent feature module providing dyslexia-friendly note creation, rich-text editing, structured study templates, AI note generation, selection annotations, speech read-aloud / dictation integration, and real multi-format exports.

### Backend (`BLOOM_NOTES/backend/`)
- **Routes (`routes/__init__.py`)**: Registered at `/api/v1/notes` via central `BACKEND/app/api/routes/__init__.py` (`register_notes_health()` adds `notes` to `/health`).
  - Notes CRUD & organization: `POST /`, `GET /`, `GET /{note_id}`, `PUT /{note_id}`, `PATCH /{note_id}`, `DELETE /{note_id}`, `POST /{note_id}/duplicate`, `POST /{note_id}/pin`, `POST /{note_id}/favourite`, `POST /{note_id}/archive`, `GET /search`
  - Folders & tags: `POST/GET /folders`, `GET/PUT/DELETE /folders/{folder_id}`, `POST/GET /tags`, `PUT/DELETE /tags/{tag_id}`
  - Annotations: `POST/GET /{note_id}/annotations`, `PUT/DELETE /{note_id}/annotations/{annotation_id}`
  - AI generation: `POST /generate`, `GET /generation-jobs/{job_id}`, `POST /generation-jobs/{job_id}/cancel`
  - Preferences & exports: `GET/PUT /preferences`, `POST /{note_id}/export`
- **Models (`models/__init__.py`)**: `NoteFolder`, `NoteTag`, `NoteTagAssignment`, `Note` (with integer `version` for optimistic concurrency), `NoteAnnotation`, `NoteSource`, `NoteGenerationJob`, `NotePreference`. Registered on shared `DATABASE` SQLAlchemy `Base` and migrated centrally under `DATABASE/migrations/`.
- **AI & Source Integrations (`prompts/`, `validators/`, `integrations/`)**: Uses central `AI_ENGINE` with `StructuredNoteAIOutput` validation, HTML sanitization (`sanitize_rich_html`), and ownership-verified source resolution across `BLOOM_READER`, `BLOOM_SIMPLIFY`, `BLOOM_NOTES`, and plain text.
- **Exports (`exports/__init__.py`)**: Real server-side generation for `pdf` (`reportlab`), `docx` (`python-docx`), `markdown`, and `txt`.

### Frontend (`BLOOM_NOTES/frontend/`)
- **Rich Editor (`NotesEditor.tsx`, `NotesToolbar.tsx`)**: Built on TipTap v3 (`StarterKit`, `Highlight`, `TaskList`, `TaskItem`, `TableKit`) with debounced autosave using `expected_version`, explicit conflict/error feedback, and 10 structured study templates (`src/templates/noteTemplates.ts`).
- **Accessibility & Speech (`NotesAccessibilityControls.tsx`)**: Persists font family/size, line/letter/paragraph spacing, reading width, theme, high contrast, and focus mode; reuses `BLOOM_VOICE`'s `WebSpeechSynthesisAdapter` for read-aloud and browser `SpeechRecognition` for dictation (reporting unsupported browsers honestly).
- **Cross-Feature Handoffs**: Opens source documents in Reader or sends selected/note text to Simplify, Visual, Quiz, Words, and BLOOM LENS.

## Configuration
Optional environment variables (defaults in `BLOOM_NOTES/backend/config.py`):
- `BLOOM_NOTES_MAX_TITLE_CHARS` (default `255`)
- `BLOOM_NOTES_MAX_CONTENT_CHARS` (default `120000`)
- `BLOOM_NOTES_MAX_AI_INPUT_CHARS` (default `18000`)

## Testing & Limitations
- Backend tests: `BLOOM_NOTES/backend/tests/test_notes_backend.py` (SQLite in-memory/temp file + `ControlledNotesAIProvider` + `UnconfiguredAIProvider`).
- Frontend tests: `BLOOM_NOTES/frontend/src/tests/NotesWorkspace.test.tsx` (Vitest + TipTap + mocked `fetch` + simulated SpeechSynthesis).
- Live PostgreSQL server, live cloud LLM credentials, and live browser microphone dictation require configured runtime environments outside unit/API tests.
