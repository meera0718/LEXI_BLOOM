# Backend Integration & Cross-Module Import Strategy

## 1. The Architectural Challenge
LEXI BLOOM separates `BACKEND/`, `AI_ENGINE/`, `SHARED/`, `FILE_STORAGE/`, and all eight `BLOOM_*` feature directories directly at the repository root so every system is immediately identifiable.

To integrate feature routers, services, and SQLAlchemy models into `BACKEND/app/main.py` **without copying code into `BACKEND/`**, both Python and TypeScript require a clean, deterministic module resolution strategy.

---

## 2. Python Package & Import Strategy (Backend & AI Modules)

### Proposed Mechanism: Editable Workspace / Repo-Root `PYTHONPATH` + Explicit `__init__.py` Packages
When Python implementation begins in Phase 2:

1. **Repository Root on `PYTHONPATH` / Editable Installs:**
   - The backend runtime (`BACKEND/pyproject.toml`, container `WORKDIR`, and `pytest` config) treats the repository root (`LEXI-BLOOM/`) as the import root—or installs `SHARED`, `AI_ENGINE`, `FILE_STORAGE`, and `BLOOM_*` backend packages as editable local packages in the project virtual environment.
   - This avoids brittle `sys.path.append("..")` hacks inside source files.
2. **Scoped Package Boundaries:**
   - Only backend-facing Python subpackages (e.g., `BLOOM_READER.backend.routes`, `BLOOM_SIMPLIFY.simplification_engine`, `AI_ENGINE.adapters`, `SHARED.preference_schemas`) are exposed via explicit `__init__.py` markers in Phase 2.
3. **Router Registration Pattern (in `BACKEND/app/api/routes/`):**
   - Each `BLOOM_*/backend/routes/` module exports a FastAPI `APIRouter`.
   - `BACKEND/app/api/versioning/` mounts each feature router under `/api/v1/<feature-prefix>` (e.g., `/api/v1/reader`, `/api/v1/voice`, `/api/v1/simplify`, `/api/v1/visual`, `/api/v1/quiz`, `/api/v1/words`, `/api/v1/notes`, `/api/v1/lens`).
4. **Dependency Injection Direction (Strict DAG):**
   - `BACKEND` -> depends on `BLOOM_*/backend`, `AI_ENGINE`, `FILE_STORAGE`, `SHARED`, `SERVER`
   - `BLOOM_LENS` -> orchestrates `BLOOM_*` domain engines, `AI_ENGINE`, `FILE_STORAGE`, `SHARED`
   - `BLOOM_*` features -> depend on `AI_ENGINE`, `FILE_STORAGE`, `SHARED`, and `BACKEND` shared dependencies (auth/DB session via interfaces/dependencies)—never circularly importing sibling features unless explicitly coordinated via `SHARED` contracts.

---

## 3. TypeScript Path Alias Strategy (Frontend & Extension)

When TypeScript configuration is finalized in `FRONTEND/tsconfig.json` and `FRONTEND/vite.config.ts`:

- Define clean path aliases pointing to the top-level feature frontends and `SHARED/`:
  - `@frontend/*` -> `FRONTEND/src/*`
  - `@shared/*` -> `SHARED/*`
  - `@bloom-reader/*` -> `BLOOM_READER/frontend/*`
  - `@bloom-voice/*` -> `BLOOM_VOICE/frontend/*`
  - `@bloom-simplify/*` -> `BLOOM_SIMPLIFY/frontend/*`
  - `@bloom-visual/*` -> `BLOOM_VISUAL/frontend/*`
  - `@bloom-quiz/*` -> `BLOOM_QUIZ/frontend/*`
  - `@bloom-words/*` -> `BLOOM_WORDS/frontend/*`
  - `@bloom-notes/*` -> `BLOOM_NOTES/frontend/*`
  - `@bloom-lens/*` -> `BLOOM_LENS/frontend/*`
- `BLOOM_CONNECT/` uses `@shared/*` for shared preference schemas and API contracts while maintaining its own Manifest V3 bundle entrypoints.

---

## 4. Non-Negotiable Rules
- Never duplicate feature Python files into `BACKEND/app/`.
- Never duplicate feature React components into `FRONTEND/src/`.
- Keep `SHARED/` strictly limited to contracts, schemas, types, constants, and stateless utilities.
