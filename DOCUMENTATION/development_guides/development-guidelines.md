# Development Guidelines (Placeholder)

## Purpose
Onboarding and engineering workflow standards for contributors working in the LEXI BLOOM repository.

## Core Rules
1. **Respect Top-Level Ownership:** Place feature UI/backend code inside its `BLOOM_*` folder; place shared app shell code in `FRONTEND/` or `BACKEND/`; place cross-boundary contracts in `SHARED/`.
2. **Never Duplicate Systems:** One central PostgreSQL database (`DATABASE/`), one Alembic migration tree (`DATABASE/migrations/`), one centralized AI adapter layer (`AI_ENGINE/`), and one canonical Docker setup (`INFRASTRUCTURE/docker/`).
3. **Keep Secrets & User Data Out of Git:** Use `.env` locally (never committed), test with sanitized fixtures (`TESTING/test_data/`), and never commit files under `FILE_STORAGE/` data directories.
4. **Update Documentation & Tests Together:** Every new feature endpoint or schema change updates `SHARED/`, `DATABASE/migrations/`, feature `tests/`, and `DOCUMENTATION/`.
