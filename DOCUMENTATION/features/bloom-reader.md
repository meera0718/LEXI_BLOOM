# Feature Specification: BLOOM READER (Version 1 Backend)

## 1. Overview
**BLOOM READER** (`BLOOM_READER/`) provides secure document ingestion, multi-format text extraction, selective/image OCR, structured page storage, and dyslexia-friendly reading preference persistence.

## 2. Backend Integration Contract
- **API Mount:** `/api/v1/reader/*` (registered in `BACKEND/app/api/routes/__init__.py`)
- **Health Probe:** `bloom_reader` registered in central `BACKEND/app/core/health.py` (`/health`)
- **Database Tables (Central PostgreSQL via `DATABASE/migrations/`):**
  - `documents` (owned by `user_id` FK -> `users.id`)
  - `document_pages` (FK -> `documents.id`, unique `(document_id, page_number)`, stores both `raw_text` and normalized `extracted_text`, plus OCR metadata)
  - `extraction_jobs` (FK -> `documents.id` and `users.id`, tracks `status`, `processing_stage`, `progress_percentage`, `attempt_count`, safe error codes)
  - `reading_preferences` (unique `user_id` FK -> `users.id`, validated against `SHARED/preference_schemas/`)
- **Storage:** Private user-scoped keys `users/{user_id}/documents/{document_id}.{ext}` via `FILE_STORAGE/storage_adapters/`.

## 3. Reusability by Downstream Features
Every extracted page in `document_pages` includes:
- `page_number` (`1`-based)
- `section_id` (`page-1`, `slide-1`, `section-1`)
- `extracted_text` (normalized, faithful to original meaning—never simplified inside `BLOOM_READER`)
- `extraction_method` (`native_text`, `ocr`, `mixed`, `none`)
- `ocr_used`, `ocr_engine`, `ocr_language`, `ocr_confidence`

Downstream services (`BLOOM_VOICE`, `BLOOM_SIMPLIFY`, `BLOOM_WORDS`, `BLOOM_NOTES`, `BLOOM_VISUAL`, `BLOOM_QUIZ`, `BLOOM_LENS`) can read these structured page sections directly without re-parsing binary files.
