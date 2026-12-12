# INFRASTRUCTURE — Containers, Cloud Deployment & CI/CD

## Responsibility
`INFRASTRUCTURE/` owns container definitions, local/production orchestration, cloud-agnostic deployment templates, Redis/Nginx configs, and CI/CD automation pipelines.

`INFRASTRUCTURE/docker/` is the **canonical home** for LEXI BLOOM's Docker architecture (the root `docker-compose.yml` only references or delegates to this canonical setup rather than maintaining a competing stack).

## What Belongs Inside
- `docker/`: Canonical Dockerfiles, compose overrides, and multi-service container definitions.
- `containers/`: Shared base images, build targets, and entrypoint scripts.
- `deployment/`: Cloud-agnostic deployment manifests and rollout procedures.
- `cloud/`: Provider-neutral cloud architecture specs (compute, managed PostgreSQL, S3-compatible storage, managed Redis).
- `redis/`: Optional Redis configuration for background job queues (e.g., `BLOOM_LENS` async pipelines) and caching.
- `nginx/`: Reverse-proxy, TLS termination, and static asset serving templates.
- `ci_cd/` & `github_actions/`: Automated lint, test, security scan, migration check, and build workflows.
- `scripts/` & `environments/`: Provisioning helpers and environment-promotion checklists.

## What Must NOT Be Placed Inside
- **Cloud provider credentials, API tokens, or SSH private keys.**
- Application source code (`FRONTEND/`, `BACKEND/`, `BLOOM_*`).
- Database schemas or migrations (owned by `DATABASE/`).

## System Interactions
- **`BACKEND/` & `FRONTEND/`**: Packages and deploys both core services.
- **`DATABASE/`**: Provisions PostgreSQL and runs `DATABASE/migrations/` during controlled release steps.
- **`SERVER/`**: Applies runtime environment profiles, health checks, and logging/monitoring configs.
- **`TESTING/`**: Executes automated test suites inside CI/CD pipelines.

## Future Implementation Plan
1. Author canonical multi-service Docker Compose setup in `INFRASTRUCTURE/docker/` (Frontend, FastAPI Backend, PostgreSQL, optional Redis).
2. Configure GitHub Actions CI workflows for linting, typechecking, unit tests, and migration validation.
3. Define cloud-agnostic production deployment manifests with zero-downtime migration hooks.
