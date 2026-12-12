# BLOOM_LENS — Universal AI Learning Transformation Engine

## Implemented Architecture

`BLOOM_LENS/` is LEXI BLOOM's central orchestration engine. Given one learning source (plain text, webpage excerpt, uploaded file via `BLOOM_READER`, existing Reader document/page, `BLOOM_SIMPLIFY` result, or `BLOOM_NOTES` note), it validates provenance and coordinates transformations across all seven learning features.

### Supported Transformations & Presets
- **18 Transformation Types (`types/__init__.py`)**: `summary`, `simplified_reading`, `key_concepts`, `audio_lesson`, `voice_session`, `mind_map`, `concept_map`, `flowchart`, `visual_summary`, `vocabulary_list`, `vocabulary_bank_entries`, `flashcards`, `quick_notes`, `detailed_notes`, `cornell_notes`, `revision_notes`, `revision_quiz`, `study_package_bundle`.
- **Presets**: `quick_understand`, `exam_revision`, `visual_study`, `listening_mode`, `complete_bloom_pack`, plus `custom`.

### Backend (`BLOOM_LENS/backend/`)
- **Routes (`routes/__init__.py`)**: Registered at `/api/v1/lens` via central `BACKEND/app/api/routes/__init__.py` (`register_lens_health()` adds `lens` to `/health`).
  - `POST /jobs`, `GET /jobs`, `GET /jobs/{job_id}`, `DELETE /jobs/{job_id}`
  - `POST /jobs/{job_id}/cancel`, `POST /jobs/{job_id}/retry`, `GET /jobs/{job_id}/results`
  - `GET /sources`, `POST /jobs/{job_id}/export`, `GET /preferences`, `PUT /preferences`
- **Orchestrator (`orchestrator/__init__.py`)**: `LensTransformationCoordinator` invokes real services across `BLOOM_READER`, `BLOOM_SIMPLIFY`, `BLOOM_VOICE`, `BLOOM_VISUAL`, `BLOOM_QUIZ`, `BLOOM_WORDS`, and `BLOOM_NOTES`, isolating failures per transformation (`partial_success`), honoring cancellation requests, and supporting failed-step retry. Uses `LensJobExecutor` / `FastAPILensJobExecutor`.
- **Models (`models/__init__.py`)**: `LensJob`, `LensTransformationRun`, `LensResult`, `LensPreference`. Registered on shared `DATABASE` SQLAlchemy `Base` and migrated centrally under `DATABASE/migrations/`.
- **Exports (`exports/__init__.py`)**: Real server-side export packages in `pdf`, `docx`, `markdown`, `txt`, and `json`.

### Frontend (`BLOOM_LENS/frontend/`)
- **Workspace (`LensWorkspacePage.tsx`, `LensDashboard.tsx`)**: Source selector (`LensSourceSelector.tsx`), preset & custom transformation matrix (`LensTransformationSelector.tsx`), job execution status / partial-failure retry / linked multi-feature results (`LensExecutionAndResults.tsx`), and direct "Open in Feature" links (`/reader`, `/simplify`, `/voice`, `/visual`, `/quiz`, `/words`, `/notes`).

## Configuration
Optional environment variables (defaults in `BLOOM_LENS/backend/config.py`):
- `BLOOM_LENS_MAX_SOURCE_CHARS` (default `24000`)
- `BLOOM_LENS_MAX_TRANSFORMATIONS` (default `18`)
- `BLOOM_LENS_MAX_VOCAB_EXTRACT` (default `5`)

## Testing & Limitations
- Backend tests: `BLOOM_LENS/backend/tests/test_lens_backend.py` (SQLite + `ControlledLensAIProvider` + failing provider verification for partial success & retry).
- Frontend tests: `BLOOM_LENS/frontend/src/tests/LensWorkspace.test.tsx` (Vitest + mocked `fetch` + router navigation).
- Background execution inside FastAPI `BackgroundTasks` shares the configured SQLAlchemy session factory in runtime deployments; tests exercise both synchronous/deterministic pipeline execution and failure/retry paths.
