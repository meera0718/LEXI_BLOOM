# SERVER — Runtime, Environment & Operational Configuration

## Responsibility
`SERVER/` separates runtime environment configuration, reverse-proxy routing rules, security headers, logging configuration, monitoring, health checks, and operational scripts from application business logic.

## What Belongs Inside
- `development/`, `staging/`, `production/`: Environment-specific non-secret configuration profiles and runtime templates.
- `configuration/`: Application runtime settings schemas, worker counts, timeouts, and upload limits.
- `routing/`: Reverse-proxy, rate-limiting, and API gateway routing specifications.
- `security/`: CORS policies, CSP headers, TLS guidelines, and request sanitization rules.
- `logging/`: Structured JSON logging formats, log rotation, and correlation ID policies.
- `monitoring/`: Metrics collection specs, alerting thresholds, and observability dashboards.
- `health/`: Liveness, readiness, and dependency health-check specifications.
- `scripts/`: Operational startup, preflight, and maintenance scripts.

## What Must NOT Be Placed Inside
- **Real secrets, API keys, JWT signing secrets, or `.env` files with live credentials.**
- Application features, FastAPI business logic, or React UI components.
- Cloud Terraform/Docker build definitions (those belong in `INFRASTRUCTURE/`).

## System Interactions
- **`BACKEND/`**: Consumes runtime, logging, security, and health specifications at application startup.
- **`INFRASTRUCTURE/`**: Maps `SERVER/` runtime profiles into container entrypoints, Nginx configs, and managed cloud environments.
- **`AI_ENGINE/` & `FILE_STORAGE/`**: Applies timeout, quota, and upload-size policies enforced at the server boundary.

## Future Implementation Plan
1. Define environment configuration contracts for `development`, `staging`, and `production`.
2. Configure structured request logging with trace/correlation IDs and health-check endpoints.
3. Establish production-grade security headers, rate limiting, and monitoring integrations.
