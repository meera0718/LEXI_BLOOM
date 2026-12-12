# Database Organization & Central PostgreSQL Strategy

## 1. Core Rule: One Central PostgreSQL Database
LEXI BLOOM operates on **one central PostgreSQL database** shared coherently across the entire platform. Individual `BLOOM_*` features must **never** spin up separate databases or isolated SQLite/NoSQL stores.

## 2. Single Authoritative Migration System
- **Authoritative Location:** `DATABASE/migrations/` (Alembic).
- **Prohibition:** Never create a second `alembic/` or `migrations/` folder inside `BACKEND/` or inside any `BLOOM_*` directory.
- **Metadata Aggregation:** When SQLAlchemy models are implemented in Phase 2+, `DATABASE/migrations/env.py` will import the shared `Base.metadata` from `BACKEND/app/models/` along with all registered feature models from `BLOOM_*/backend/` so every schema change is tracked in one linear migration graph.

## 3. Logical Table Ownership & Coordination
Although stored in one database, logical ownership stays clear:
- **Core Platform (`BACKEND`):** `users`, `sessions`/`refresh_tokens`, `accessibility_preferences`, `documents`, `document_sections`, `learning_progress`.
- **Feature-Scoped Tables (`BLOOM_*`):**
  - `BLOOM_READER`: reading state, bookmarks, document-level reader overrides.
  - `BLOOM_VOICE`: voice preferences, audio synthesis cache metadata.
  - `BLOOM_SIMPLIFY`: simplified text versions linked to `document_sections`.
  - `BLOOM_VISUAL`: diagram graphs, node/edge JSON structures, layout metadata.
  - `BLOOM_QUIZ`: generated quizzes, questions, student attempts, scores.
  - `BLOOM_WORDS`: personal vocabulary bank, word mastery/revisit status, flashcards.
  - `BLOOM_NOTES`: notebooks, structured notes, personal annotations.
  - `BLOOM_LENS`: transformation jobs, linked learning packages, section-level source mappings.

## 4. Security, Seeds, and Backups
- Passwords must always be stored as Argon2 hashes (never plaintext or weak hashes).
- `DATABASE/seeds/` may only hold non-PII reference data and synthetic development fixtures.
- `DATABASE/backups/` holds backup/restore procedures only—never commit `.sql` or `.dump` files containing student data to Git.
