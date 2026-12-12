# Feature Specification: BLOOM SIMPLIFY (Version 1)

## 1. Overview
**BLOOM SIMPLIFY** (`BLOOM_SIMPLIFY/`) transforms complex educational passages into clearer language across three modes (**Simple**, **Very Simple**, **Balanced**) while preserving original meaning, numbers, names, and conditions.

## 2. Backend & Database Contract
- **API Mount:** `/api/v1/simplify/*` (registered in `BACKEND/app/api/routes/__init__.py`)
- **Health Probe:** `bloom_simplify` registered in `BACKEND/app/core/health.py` (`/health`)
- **Central PostgreSQL Tables (`DATABASE/migrations/versions/92d82b1bb786_add_bloom_simplify_tables.py`):**
  - `simplification_jobs`
  - `simplification_results`
  - `simplification_preferences`
- **AI Integration:** Uses `AI_ENGINE/` (`OpenAICompatibleProvider`, `GeminiAIProvider`, `AnthropicAIProvider`) with server-side credentials only and untrusted `<SOURCE_TEXT>` prompt delimiting.

## 3. Reader-to-Simplify Boundary
When a student selects text or a paragraph in `BLOOM_READER`, the UI navigates to `/simplify` passing `{ source_text, source_document_id, source_page_number, source_section_id, document_filename }`. `BLOOM_SIMPLIFY` stores those reference fields on `simplification_jobs` and `simplification_results` without reading or mutating `BLOOM_READER` tables.
