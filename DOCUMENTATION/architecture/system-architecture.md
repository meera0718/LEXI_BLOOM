# LEXI BLOOM — Overall System Architecture

## 1. Purpose
This document defines the high-level technical architecture of **LEXI BLOOM**, its three connected products, its 19 top-level repository systems, and the strict ownership boundaries that allow the platform to scale cleanly without code duplication.

## 2. Ecosystem Overview

```
+-------------------------------------------------------------------+
|                        CLIENT LAYER                               |
|                                                                   |
|  [FRONTEND/ (React + Vite + TS)]     [BLOOM_CONNECT/ (Chrome MV3)] |
|    Mounts BLOOM_*/frontend/            Popup, Sidepanel, Toolbar  |
+-------------------+-----------------------------+-----------------+
                    |                             |
                    |   HTTPS / REST (JSON)       |
                    v                             v
+-------------------------------------------------------------------+
|                     SERVER & API GATEWAY                          |
|  SERVER/ (Env, Routing, Security Headers, Logging, Monitoring)    |
+---------------------------------+---------------------------------+
                                  |
                                  v
+-------------------------------------------------------------------+
|               CENTRAL APPLICATION BACKEND (BACKEND/)              |
|  FastAPI App Factory | Argon2 Auth | Middleware | Router Registry |
|                                                                   |
|  Registers routers from:                                          |
|   - BLOOM_READER/backend     - BLOOM_QUIZ/backend                 |
|   - BLOOM_VOICE/backend      - BLOOM_WORDS/backend                |
|   - BLOOM_SIMPLIFY/backend   - BLOOM_NOTES/backend                |
|   - BLOOM_VISUAL/backend     - BLOOM_LENS/backend (Orchestrator)  |
+---------+-----------------------+-----------------------+---------+
          |                       |                       |
          v                       v                       v
+-------------------+   +-------------------+   +-------------------+
|   AI_ENGINE/      |   |   DATABASE/       |   |  FILE_STORAGE/    |
| Provider-Agnostic |   | Central PostgreSQL|   | StorageAdapter    |
| Adapters, Safety, |   | & Single Alembic  |   | Local (Dev) /     |
| Structured Output |   | migrations/       |   | Private S3 (Prod) |
+-------------------+   +-------------------+   +-------------------+
```

## 3. Feature Ownership Model

Every learning capability is a first-class top-level system (`BLOOM_*`) rather than a nested subdirectory inside `BACKEND/` or `FRONTEND/`:

| Owner | Owns | Must NOT Own |
|---|---|---|
| `FRONTEND/` | App shell, auth UI, dashboard, global accessibility & preferences, shared UI primitives | Feature-specific business views (e.g., mind-map canvas, flashcard deck) |
| `BACKEND/` | FastAPI app factory, shared middleware, Argon2 auth, shared core services, router mounting | Copies of `BLOOM_*` feature routes/services, Alembic migrations |
| `BLOOM_*` (7 features) | Feature `frontend/`, `backend/`, domain processing, feature `types/`, feature `tests/` | Direct AI vendor SDKs, separate databases, copied auth logic |
| `BLOOM_LENS/` | Multi-feature orchestration pipeline, content segmentation, source mapping, job state | Re-implementations of individual feature logic |
| `BLOOM_CONNECT/` | Chrome Manifest V3 extension, webpage/PDF adapters, preference sync | Server-side AI keys, DRM bypass logic |
| `AI_ENGINE/` | Unified AI provider adapters, model selection, structured outputs, safety, usage tracking | Feature UI or HTTP route definitions |
| `SHARED/` | Cross-system contracts, preference schemas, constants, error envelopes | Feature implementation logic |

## 4. Intended Technology Stack Summary

- **Web Frontend:** React, TypeScript, Vite, Tailwind CSS; React Flow & Mermaid (where suitable) for `BLOOM_VISUAL`.
- **Backend:** Python, FastAPI, Pydantic, SQLAlchemy.
- **Database:** Single central PostgreSQL instance with Alembic migrations under `DATABASE/migrations/`.
- **Auth:** Argon2 password hashing (`argon2-cffi` / `pwdlib`), secure token/session architecture.
- **Document Processing:** PyMuPDF with OCR integration where required.
- **Voice:** Web Speech API (initial browser option) + optional cloud TTS adapters in `BLOOM_VOICE/voice_providers/`.
- **Extension:** TypeScript, Chrome Manifest V3 (`BLOOM_CONNECT/`).
- **Infrastructure:** Docker (`INFRASTRUCTURE/docker/`), managed cloud hosting, optional Redis, private S3-compatible object storage, GitHub Actions.
