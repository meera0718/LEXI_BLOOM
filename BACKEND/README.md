# BACKEND — Central Python & FastAPI Application

## Responsibility
`BACKEND/` owns the central FastAPI application, API registration and versioning, shared middleware, authentication and session foundation, core application services, and cross-cutting backend utilities.

## Current Implementation Status
- **Central FastAPI App (`app/main.py`):** Implemented with CORS, `CorrelationIdMiddleware`, structured JSON logging, centralized error handling, sliding-window rate limiting, and `/health`.
- **Shared Authentication (`app/authentication/`):** Implemented with Argon2 password hashing, Bearer JWT tokens, `get_current_user`, and `/api/v1/auth/{register,login,me,logout}` endpoints backed by the central `users` table.
- **Mounted Feature Routers (`app/api/routes/`):** `/api/v1/reader` (`BLOOM_READER`) and `/api/v1/simplify` (`BLOOM_SIMPLIFY`).

## What Belongs Inside
- Central FastAPI entry point (`app/main.py`), API version registry (`app/api/versioning/`), and core shared routes (`app/api/routes/`).
- Core application configuration (`app/core/`), authentication and Argon2 password hashing foundation (`app/authentication/`), and HTTP/security middleware (`app/middleware/`).
- Shared core ORM models (`app/models/`), Pydantic schemas (`app/schemas/`), repositories (`app/repositories/`), and cross-cutting services (`app/services/`).
- FastAPI dependency injection providers (`app/dependencies/`) and shared backend helpers (`app/utilities/`).
- Backend unit and integration tests (`tests/unit/`, `tests/integration/`).
- Backend packaging and container definitions (`requirements.txt`, `pyproject.toml`, `Dockerfile`).

## What Must NOT Be Placed Inside
- **Feature-specific implementations**: Do not copy or duplicate logic from `BLOOM_READER/`, `BLOOM_VOICE/`, `BLOOM_SIMPLIFY/`, `BLOOM_VISUAL/`, `BLOOM_QUIZ/`, `BLOOM_WORDS/`, `BLOOM_NOTES/`, or `BLOOM_LENS/` into `BACKEND/`. Feature routers and services stay in their top-level `BLOOM_*/backend/` folders and are registered cleanly into `BACKEND/`.
- **Database migrations**: Never create an `alembic/` or `migrations/` directory here. All migrations are owned exclusively by `DATABASE/migrations/`.
- **AI provider SDK glue**: AI provider adapters belong in `AI_ENGINE/`.
- **Real secrets or `.env` credentials**.

## System Interactions
- **`BLOOM_*/backend/`**: Imports and mounts feature routers, services, and schemas into the central FastAPI app without duplicating code.
- **`DATABASE/`**: Connects to the single central PostgreSQL database using connection/session abstractions aligned with `DATABASE/schemas/` and `DATABASE/connection/`.
- **`AI_ENGINE/`**: Delegates AI inference requests through shared engine interfaces.
- **`FILE_STORAGE/`**: Uses storage adapters for safe upload handling, document retrieval, and export storage.
- **`SHARED/`**: Consumes shared contracts, preference schemas, constants, and error definitions.
- **`FRONTEND/` & `BLOOM_CONNECT/`**: Serves authenticated REST endpoints to both the web app and the Chrome extension.

## Future Implementation Plan
1. Implement FastAPI application factory, health probes, structured logging, and CORS/security middleware.
2. Build student authentication, Argon2 password hashing, and token/session management.
3. Implement central user preference, document registry, and progress-tracking services.
4. Register routers from all top-level `BLOOM_*/backend/` modules using the documented Python package strategy.
