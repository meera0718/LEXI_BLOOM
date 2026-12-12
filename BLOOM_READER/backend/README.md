# BLOOM_READER Backend Engine (Version 1)

## 1. Overview
`BLOOM_READER/backend/` implements the complete, production-structured backend engine for LEXI BLOOM's dyslexia-friendly document reading system. It integrates into the central FastAPI application (`BACKEND/`) without duplicating shared infrastructure, uses the central PostgreSQL database (`DATABASE/`), and stores uploaded documents privately via `FILE_STORAGE/`.

---

## 2. Internal Architecture

```text
BLOOM_READER/backend/
├── routes/          # FastAPI endpoints (/api/v1/reader/*)
├── services/        # Business orchestration (Document, Extraction, Reading, Preferences, OCR, Format wrappers)
├── repositories/    # SQLAlchemy data access & strict user ownership queries
├── models/          # SQLAlchemy ORM entities (documents, document_pages, extraction_jobs, reading_preferences)
├── schemas/         # Pydantic v2 request/response contracts
├── processors/      # Format extractors (PDF, DOCX, TXT, PPTX, Image), OCRProvider, TextNormalizer
├── validators/      # Extension, MIME, magic-byte, zip-bomb, image dimension, and preference injection guards
├── utils/           # SHA-256 checksums, meaningful char counters, binary detection, OOXML archive checks
├── exceptions/      # Structured domain errors (DocumentNotFound, OCRUnavailable, etc.)
├── types/           # Internal extraction dataclasses (StructuredExtractionResult, ExtractedPageSection, OCRResult)
├── config.py        # ReaderSettings (upload limits, OCR settings, retry policy)
├── dependencies.py  # FastAPI DI bindings
└── tests/           # unit/, processors/, integration/, api/, security/
```

---

## 3. Supported Formats & Extraction Behavior

| Format | Library | Capabilities & Safety Guards |
|---|---|---|
| **PDF** | `PyMuPDF` (`pymupdf`) | Page-by-page extraction preserving reading order & page numbers; selective OCR only on sparse/scanned pages; mixed native+OCR PDFs; rejects encrypted PDFs (`422`) and malformed PDFs (`400`); enforces `max_pdf_pages`. |
| **DOCX** | `python-docx` | Preserves true body reading order across headings, paragraphs, and tables; extracts core metadata; zip-bomb limits (`max_archive_uncompressed_bytes`, `max_archive_entries`) + `word/document.xml` check. |
| **TXT** | Standard library | Encoding detection (`utf-8-sig`, `utf-8`, `utf-16`, `cp1252`, `latin-1`); line ending & paragraph preservation; rejects binary payloads disguised as `.txt`. |
| **PPTX** | `python-pptx` | Slide-by-slide extraction preserving slide numbers, titles, text boxes (sorted top-to-bottom, left-to-right), and tables; zip-bomb limits + `ppt/presentation.xml` check + `max_pptx_slides`. |
| **JPG / JPEG / PNG** | `Pillow` + `pytesseract` | Magic-byte + `Image.verify()`, pixel/dimension limits, EXIF orientation correction (`exif_transpose`), preprocessing, and OCR with optional word confidence. |

---

## 4. OCR System & OS-Level Tesseract Setup

OCR is decoupled behind `OCRProvider` (`BLOOM_READER/backend/processors/ocr_processor.py`) with `TesseractOCRProvider` as the default local provider.

### Installing Tesseract OCR (OS Dependency)
`pytesseract` requires the **Tesseract OCR binary** and language data (`eng.traineddata`) installed on the host OS or container:

- **Windows:** Install from the official UB Mannheim Tesseract Windows builds (or `winget install UB-Mannheim.TesseractOCR`), ensure English language data is selected, and either add `C:\Program Files\Tesseract-OCR` to `PATH` or set `TESSERACT_CMD` in `.env`.
- **Ubuntu / Debian (and Docker containers):**
  ```bash
  sudo apt-get update && sudo apt-get install -y tesseract-ocr tesseract-ocr-eng
  ```
- **macOS (Homebrew):**
  ```bash
  brew install tesseract
  ```

### Failure Behavior
- If the Tesseract binary or requested `.traineddata` language pack is missing, `TesseractOCRProvider` raises `OCRUnavailable` (`HTTP 503` / job status `failed`, `error_code="OCR_UNAVAILABLE"`). **It never pretends OCR succeeded.**
- Confidence (`ocr_confidence`) is recorded as `None` whenever the OCR engine yields no valid word confidence scores.

---

## 5. Database Models & Migrations

Owned tables (registered on central `BACKEND.app.core.database.Base`):
1. `documents`
2. `document_pages`
3. `extraction_jobs`
4. `reading_preferences`

All migrations live exclusively under `DATABASE/migrations/`.

### Applying Migrations to PostgreSQL
1. Ensure PostgreSQL is running and `DATABASE_URL` is configured in `.env` (or `ALEMBIC_DATABASE_URL`).
2. From the repository root:
   ```bash
   alembic -c DATABASE/alembic.ini upgrade head
   ```

---

## 6. Storage Configuration

Storage uses `FILE_STORAGE.storage_adapters.StorageAdapter`:
- **`STORAGE_BACKEND=local`** (default): Stores private files under `FILE_STORAGE/uploads/users/{user_id}/documents/{document_id}.{ext}` with strict path confinement and no public filesystem URLs.
- **`STORAGE_BACKEND=s3`**: Uses `S3CompatibleStorageAdapter` (`FILE_STORAGE/object_storage/s3_adapter.py`) requiring `boto3`, `S3_BUCKET_NAME`, and S3 credentials.

---

## 7. API Endpoints (`/api/v1/reader`)

All endpoints (except central `/health`) require a valid `Authorization: Bearer <jwt>` token.

| Method & Path | Purpose |
|---|---|
| `POST /api/v1/reader/documents` | Upload & validate document, persist privately, queue extraction job (`201`). |
| `GET /api/v1/reader/documents` | List owned documents with pagination & optional `format` / `processing_status` filters. |
| `GET /api/v1/reader/documents/{document_id}` | Retrieve owned document metadata and processing status. |
| `GET /api/v1/reader/documents/{document_id}/content` | Retrieve full normalized text with page/slide sections. |
| `GET /api/v1/reader/documents/{document_id}/pages/{page_number}` | Retrieve a single extracted page or slide (`1`-based). |
| `DELETE /api/v1/reader/documents/{document_id}` | Remove stored file bytes and soft-delete owned document. |
| `GET /api/v1/reader/documents/{document_id}/status` | Get extraction status, warnings, and latest job state. |
| `POST /api/v1/reader/documents/{document_id}/reprocess` | Queue controlled reprocessing (`409` if job already active). |
| `GET /api/v1/reader/jobs/{job_id}` | Get extraction job progress, stage, attempts, and safe errors. |
| `GET /api/v1/reader/preferences` | Retrieve (or initialize default) user reading preferences. |
| `PUT /api/v1/reader/preferences` | Validate & update typography, spacing, colors, ruler, focus mode, and highlighting. |
| `POST /api/v1/reader/preferences/reset` | Reset reading preferences to dyslexia-friendly defaults. |

---

## 8. Running the Backend & Tests

From the repository root (using `.venv`):

```powershell
# 1. Install workspace editable package (once)
.\.venv\Scripts\python.exe -m pip install -e . --no-build-isolation --no-deps

# 2. Run BLOOM_READER test suite
.\.venv\Scripts\python.exe -m pytest BLOOM_READER/backend/tests -v

# 3. Start central FastAPI server
.\.venv\Scripts\uvicorn.exe BACKEND.app.main:app --reload --port 8000
```

OpenAPI interactive docs are served at `/api/v1/docs`.

---

## 9. Background Job Queue Evolution (Redis)

Extraction execution is abstracted behind `ExtractionJobDispatcher` (`BLOOM_READER/backend/services/job_queue.py`). Currently `FastAPIBackgroundDispatcher` runs extraction outside the HTTP request lifecycle using `BackgroundTasks` and an isolated database session. When `REDIS_ENABLED=true` is provisioned in `INFRASTRUCTURE/redis/`, implement a `RedisExtractionDispatcher` calling `ExtractionService.run_job_background(job_id, ocr_language=...)` inside a dedicated worker process without changing routes or processors.
