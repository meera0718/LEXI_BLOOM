# SHARED — Platform-Wide Contracts, Types & Constants

## Responsibility
`SHARED/` holds cross-system contracts, canonical data shapes, constants, preference schemas, validation rules, domain events, and shared error definitions used across `FRONTEND/`, `BACKEND/`, `BLOOM_*` features, `AI_ENGINE/`, and `BLOOM_CONNECT/`.

## What Belongs Inside
- `types/`: Cross-cutting TypeScript and Python type definitions (e.g., document IDs, user preference structures, source section references).
- `interfaces/`: Abstract service/repository/adapter interface definitions shared across boundaries.
- `constants/`: Platform-wide enums, supported file types, dyslexia font identifiers, and difficulty levels.
- `preference_schemas/`: Authoritative accessibility and learning preference schemas (font, spacing, tint, reading speed, simplification depth).
- `api_contracts/`: Shared request/response contract specifications between frontend/extension clients and the backend API.
- `validation/`: Common validation rules (file size limits, MIME checks, schema constraints).
- `events/`: Event payload schemas for asynchronous jobs (e.g., `BLOOM_LENS` transformation lifecycle events).
- `errors/`: Standardized error codes and user-friendly error envelope definitions.
- `utilities/`: Pure, stateless helper utilities genuinely shared across multiple top-level systems.

## What Must NOT Be Placed Inside
- Feature-specific business logic, UI components, or FastAPI routes (keep those inside their respective `BLOOM_*`, `FRONTEND/`, or `BACKEND/` folders).
- AI prompt templates (those belong in `AI_ENGINE/prompts/` or `BLOOM_SIMPLIFY/prompts/`).
- Environment secrets or database credentials.

## System Interactions
- **`FRONTEND/` & `BLOOM_CONNECT/`**: Consume shared API contracts, preference schemas, constants, and error codes.
- **`BACKEND/` & `BLOOM_*/backend/`**: Validate requests/responses against shared contracts and emit standardized errors/events.
- **`BLOOM_LENS/` & `AI_ENGINE/`**: Share structured output schemas, source-mapping contracts, and job status types.

## Future Implementation Plan
1. Define the canonical student accessibility preference schema (synced across web app, backend, and Chrome extension).
2. Define standard API response envelopes, pagination, and error code contracts.
3. Define `BLOOM_LENS` linked learning package and source-section citation schemas.
