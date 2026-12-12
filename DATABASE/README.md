# DATABASE — Central PostgreSQL Architecture

## Responsibility
`DATABASE/` is the single authoritative home for LEXI BLOOM's PostgreSQL database architecture, schema definitions, migration history, indexing strategy, database functions, access policies, seed data, and connection documentation.

LEXI BLOOM uses **one central PostgreSQL database** across the entire platform. Individual BLOOM features may own logical table groups and domain models, but they share one coordinated database rather than creating isolated per-feature databases.

## Current Migration Status
Authoritative Alembic configuration lives in `DATABASE/alembic.ini` and `DATABASE/migrations/`:
1. `389b2a890bb9_initial_users_and_bloom_reader.py` (`users`, `documents`, `document_pages`, `extraction_jobs`, `reading_preferences`)
2. `92d82b1bb786_add_bloom_simplify_tables.py` (`simplification_jobs`, `simplification_results`, `simplification_preferences`)

Apply to PostgreSQL via: `alembic -c DATABASE/alembic.ini upgrade head`

## What Belongs Inside
- `migrations/`: **The single authoritative Alembic migration directory** for the entire platform (no duplicate migration folders in `BACKEND/`).
- `schemas/`: Logical schema documentation and domain ER specifications covering core users, preferences, documents, and all BLOOM features.
- `seeds/`: Reference seed scripts and development fixtures (never real student PII).
- `indexes/`: Indexing plans for full-text search, vocabulary lookup, and user/document queries.
- `functions/`: PostgreSQL functions and triggers where database-level integrity or timestamps are needed.
- `policies/`: Data retention, row-level security (where applicable), and access-control policies.
- `connection/`: Pooling, SSL/TLS, and connection configuration templates/guidelines.
- `backups/`: Backup and point-in-time recovery runbooks (never commit actual database dumps containing user data).
- `documentation/`: Database design notes, naming conventions, and ER diagrams.

## What Must NOT Be Placed Inside
- Live database dumps, `.sqlite` files with user data, or real student records.
- Database passwords, connection strings with credentials, or TLS private keys.
- FastAPI route handlers or ORM business logic (those belong in `BACKEND/` and `BLOOM_*/backend/`).

## System Interactions
- **`BACKEND/`**: Provides the core SQLAlchemy engine/session setup and core models mapped to schemas defined here.
- **`BLOOM_*/backend/`**: Feature modules define feature-scoped tables within the shared PostgreSQL instance and register migrations here.
- **`INFRASTRUCTURE/`**: Provisions and runs the PostgreSQL container and managed cloud database instances.
- **`SERVER/`**: Supplies environment-specific database connection parameters at runtime.

## Future Implementation Plan
1. Initialize Alembic under `DATABASE/migrations/` and bind it to SQLAlchemy metadata across `BACKEND/` and `BLOOM_*` models.
2. Design core schemas for users, accessibility/learning preferences, documents, and learning sessions.
3. Add coordinated feature schemas for reading state, voice sync metadata, simplified texts, visual graphs, quizzes, vocabulary banks, notes, and `BLOOM_LENS` transformation packages.
4. Establish indexing, automated backup verification, and migration CI checks.
