# Feature Guide: BLOOM LENS

## Backend Endpoints (`/api/v1/lens`)

- `POST /jobs`, `GET /jobs`, `GET /jobs/{job_id}`, `DELETE /jobs/{job_id}` — Create, list, inspect, and delete learning transformation jobs.
- `POST /jobs/{job_id}/cancel` — Cancel active or queued jobs gracefully.
- `POST /jobs/{job_id}/retry` — Retry failed transformation steps without losing completed results.
- `GET /jobs/{job_id}/results` — Retrieve assembled results, source mappings, and cross-feature deep links.
- `GET /sources` — List user-owned sources across `BLOOM_READER`, `BLOOM_SIMPLIFY`, and `BLOOM_NOTES`.
- `POST /jobs/{job_id}/export` — Real unified export in `pdf`, `docx`, `markdown`, `txt`, or `json`.
- `GET /preferences`, `PUT /preferences` — Default preset, transformations, detail level, language, and auto-save preference.

## Orchestrated Subsystems

`BLOOM_LENS` coordinates real services in `BLOOM_READER`, `BLOOM_SIMPLIFY`, `BLOOM_VOICE`, `BLOOM_VISUAL`, `BLOOM_QUIZ`, `BLOOM_WORDS`, and `BLOOM_NOTES` with per-step failure isolation (`partial_success` / `completed` / `failed` / `cancelled`).

## Testing

- Unit & API tests: `BLOOM_LENS/backend/tests/test_lens_backend.py` (SQLite + `ControlledLensAIProvider` + failure injection + retry).
- Frontend tests: `BLOOM_LENS/frontend/src/tests/LensWorkspace.test.tsx` (Vitest + mocked `fetch`).
- End-to-end 8-feature cross-integration tests: `TESTING/integration/test_all_eight_features.py`.
