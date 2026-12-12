# BLOOM_SIMPLIFY — AI Language & Comprehension Assistance

## Current Implementation Status
- **Backend (`BLOOM_SIMPLIFY/backend/`):** **Implemented (Version 1)** — Supports `simple`, `very_simple`, and `balanced` modes, meaning-preservation validation, structured vocabulary support, separate concept explanations, comparison, regeneration, history, and per-user preferences via `AI_ENGINE/` and PostgreSQL.
- **Frontend (`BLOOM_SIMPLIFY/frontend/`):** **Implemented (Version 1)** — Accessible source input, mode selector, side-by-side / mobile-tabbed / paragraph-aligned comparison, vocabulary panel, separate concept explanation panel, history, preferences, and Reader-to-Simplify handoff.

## Ownership & Boundaries
- Owns `simplification_jobs`, `simplification_results`, and `simplification_preferences` in the central PostgreSQL database (`DATABASE/migrations/`).
- Connects to `BLOOM_READER` strictly via explicit API/UI transfer contracts (`source_document_id`, `source_page_number`, `source_section_id`) without altering `BLOOM_READER` documents or reading `BLOOM_READER` internal tables.
