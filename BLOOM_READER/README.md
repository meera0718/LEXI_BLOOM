# BLOOM_READER — Dyslexia-Friendly Reading Experience

## Responsibility
`BLOOM_READER/` owns the accessible reading workspace of LEXI BLOOM. It enables students with dyslexia and diverse reading preferences to upload educational documents and read extracted content through a customizable, low-cognitive-load experience.

## Current Implementation Status
- **Backend (`BLOOM_READER/backend/`):** **Implemented (Version 1)** — See [`BLOOM_READER/backend/README.md`](backend/README.md) for architecture, supported formats (PDF, DOCX, TXT, PPTX, JPG/JPEG/PNG), OCR pipeline, database models, security controls, and REST API endpoints under `/api/v1/reader/`.
- **Frontend (`BLOOM_READER/frontend/`):** Pending Phase 2 (not started in backend phase).

## What Belongs Inside
- `backend/`: Reader API routes (`routes/`), domain services (`services/`), repositories (`repositories/`), SQLAlchemy models (`models/`), Pydantic schemas (`schemas/`), format & OCR processors (`processors/`), security validators (`validators/`), exceptions (`exceptions/`), and automated tests (`tests/`).
- `frontend/`: Reading UI components (`components/`), reader pages (`pages/`), state hooks (`hooks/`), and dyslexia-friendly typography/theme stylesheets (`styles/`). *(Future phase)*
- `processing/`, `document_reading/`, `reading_preferences/`, `focus_tools/`, `types/`: Feature-domain modules and contracts.

## What Must NOT Be Placed Inside
- Text-to-speech playback engines (`BLOOM_VOICE/`) or AI text rewriting (`BLOOM_SIMPLIFY/`).
- Global app shell navigation or authentication (`FRONTEND/`, `BACKEND/`).
- Chrome extension content scripts (`BLOOM_CONNECT/`).
- Alembic migration scripts (`DATABASE/migrations/` owns all migrations).

## System Interactions
- **`BACKEND/`**: Registers `BLOOM_READER.backend.routes.router` at `/api/v1/reader`, injects central `get_db` and `get_current_user`, and mounts `check_reader_health` into `/health`.
- **`DATABASE/`**: Persists `documents`, `document_pages`, `extraction_jobs`, and `reading_preferences` in the central PostgreSQL database via `DATABASE/migrations/`.
- **`FILE_STORAGE/`**: Stores and retrieves private uploaded documents via `StorageAdapter`.
- **`SHARED/`**: Consumes canonical document format/status constants, error envelopes, pagination schemas, and reading preference bounds.
- **Downstream `BLOOM_*` features**: `BLOOM_VOICE`, `BLOOM_SIMPLIFY`, `BLOOM_WORDS`, `BLOOM_NOTES`, `BLOOM_VISUAL`, `BLOOM_QUIZ`, and `BLOOM_LENS` consume structured page/section outputs via `GET /api/v1/reader/documents/{document_id}/content` and shared `DocumentPage` models.
