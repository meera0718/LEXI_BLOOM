# API Conventions & Contract Standards (Placeholder)

## Purpose
Defines REST API design conventions for `BACKEND/` and all `BLOOM_*/backend/routes/` modules once implementation begins.

## Planned Standards
- **Base Prefix & Versioning:** `/api/v1/...` managed centrally in `BACKEND/app/api/versioning/`.
- **Feature Route Prefixes:**
  - `/api/v1/auth` & `/api/v1/preferences` (`BACKEND`)
  - `/api/v1/reader` (`BLOOM_READER`)
  - `/api/v1/voice` (`BLOOM_VOICE`)
  - `/api/v1/simplify` (`BLOOM_SIMPLIFY`)
  - `/api/v1/visual` (`BLOOM_VISUAL`)
  - `/api/v1/quiz` (`BLOOM_QUIZ`)
  - `/api/v1/words` (`BLOOM_WORDS`)
  - `/api/v1/notes` (`BLOOM_NOTES`)
  - `/api/v1/lens` (`BLOOM_LENS`)
- **Contract Alignment:** Request/response payloads must align with `SHARED/api_contracts/` and standardized error envelopes in `SHARED/errors/`.
- **Authentication:** Bearer/session credentials validated centrally via `BACKEND/app/dependencies/`.
- **OpenAPI Export:** Generated OpenAPI schema snapshots will be published into `DOCUMENTATION/api/` during API phases.
