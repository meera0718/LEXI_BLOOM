# Deployment Strategy (`INFRASTRUCTURE/` & `SERVER/`)

## 1. Cloud-Agnostic Managed Architecture
LEXI BLOOM is designed for managed cloud hosting without locking into a single vendor during Phase 1.

## 2. Canonical Docker & Orchestration
- **Single Source of Truth:** All Dockerfiles and multi-service Compose definitions live under `INFRASTRUCTURE/docker/`. The root `docker-compose.yml` serves strictly as an entrypoint pointer so competing configurations never diverge.
- **Core Services:**
  1. `FRONTEND` (static build served via Nginx / CDN)
  2. `BACKEND` (FastAPI + integrated `BLOOM_*` and `AI_ENGINE` Python packages)
  3. `DATABASE` (managed PostgreSQL in staging/prod; containerized PostgreSQL in local dev)
  4. Optional `Redis` (`INFRASTRUCTURE/redis/`) for background `BLOOM_LENS` transformation queues and caching
  5. Private S3-compatible Object Storage (`FILE_STORAGE/object_storage/`)

## 3. Environment Separation & CI/CD
- `SERVER/development/`, `SERVER/staging/`, and `SERVER/production/` hold non-secret runtime profiles, logging formats, and health probes.
- `INFRASTRUCTURE/github_actions/` will automate linting, unit/integration/accessibility tests (`TESTING/`), migration verification (`DATABASE/migrations/`), and controlled deployments.
