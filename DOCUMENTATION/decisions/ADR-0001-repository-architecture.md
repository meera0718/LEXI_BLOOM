# ADR-0001: Top-Level System & Feature-First Repository Architecture

- **Status:** Accepted (Phase 1 — Repository Initialization)
- **Date:** 2026-12-11

## Context
LEXI BLOOM is a multi-product, full-stack educational ecosystem comprising a web application, a Chrome Manifest V3 extension, a central Python/FastAPI backend, a single PostgreSQL database, a centralized AI provider engine, seven distinct learning features (`BLOOM_READER`, `BLOOM_VOICE`, `BLOOM_SIMPLIFY`, `BLOOM_VISUAL`, `BLOOM_QUIZ`, `BLOOM_WORDS`, `BLOOM_NOTES`), and an orchestration engine (`BLOOM_LENS`).

Nesting all learning features under a generic `src/features/` directory makes ownership unclear in large workspaces and encourages tight coupling or misplaced shared logic.

## Decision
1. Expose all **19 major systems and learning features directly at the repository root** using uppercase names (`FRONTEND`, `BACKEND`, `DATABASE`, `SERVER`, the eight `BLOOM_*` modules, `BLOOM_CONNECT`, `AI_ENGINE`, `FILE_STORAGE`, `SHARED`, `INFRASTRUCTURE`, `TESTING`, `DOCUMENTATION`).
2. Give each `BLOOM_*` feature ownership of its own `frontend/`, `backend/`, domain processing, `types/`, `tests/`, and `README.md`.
3. Centralize shared runtime infrastructure in `BACKEND/`, `FRONTEND/`, `AI_ENGINE/`, `FILE_STORAGE/`, `SHARED/`, and `DATABASE/` (with one PostgreSQL database and one `DATABASE/migrations/` directory).
4. Integrate top-level Python and TypeScript modules via workspace package resolution and path aliases rather than copying code across folders.

## Consequences
- **Positive:** Immediate visual clarity in IDE/Antigravity file explorers, explicit team/feature ownership, clean boundaries around `AI_ENGINE` and `BLOOM_LENS`, and zero confusion over where migrations or Docker configs live.
- **Tradeoff:** Requires maintaining clean Python `PYTHONPATH`/editable-package config and TypeScript path aliases across top-level folders (documented in `DOCUMENTATION/architecture/backend-integration-strategy.md`).
