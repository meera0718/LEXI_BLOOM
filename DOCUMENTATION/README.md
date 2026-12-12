# DOCUMENTATION — Central Technical & Architecture Documentation

## Responsibility
`DOCUMENTATION/` is the single authoritative knowledge base for LEXI BLOOM's architecture, engineering standards, database design, API conventions, feature specs, AI integration, extension design, accessibility guidelines, security standards, deployment runbooks, and Architecture Decision Records (ADRs).

## What Belongs Inside
- `architecture/`: System-wide architecture diagrams, ownership boundaries, and cross-module Python/TypeScript integration strategy.
- `database/`: Central PostgreSQL data modeling, migration workflow, and indexing documentation.
- `api/`: REST API conventions, versioning, authentication headers, and error formats.
- `features/`: Detailed product & technical specifications for all `BLOOM_*` features.
- `ai_engine/`: Provider-agnostic AI architecture, prompt governance, structured outputs, and safety standards.
- `extension/`: `BLOOM_CONNECT` Manifest V3 architecture, permissions model, and site adapter compatibility policy.
- `accessibility/`: Dyslexia-friendly UX standards (OpenDyslexic/Atkinson Hyperlegible typography, spacing, overlays, WCAG compliance).
- `security/`: Argon2 authentication, upload sanitization, private storage isolation, and key management standards.
- `deployment/`: Environment promotion, container orchestration, backup, and rollback runbooks.
- `development_guides/`: Onboarding, local setup, branching, and code review guidelines.
- `decisions/`: Numbered Architecture Decision Records (ADRs) capturing key technical choices.

## What Must NOT Be Placed Inside
- Executable application code, secrets, or real user data.
- Duplicated READMEs copied verbatim from feature folders without added architectural context.

## System Interactions
- Documents and governs contracts across all 19 top-level systems (`FRONTEND`, `BACKEND`, `DATABASE`, `SERVER`, all `BLOOM_*` modules, `AI_ENGINE`, `FILE_STORAGE`, `SHARED`, `INFRASTRUCTURE`, and `TESTING`).

## Future Implementation Plan
1. Maintain living architecture docs and ADRs as each implementation phase begins.
2. Generate OpenAPI specifications from `BACKEND/` into `DOCUMENTATION/api/` during API implementation.
3. Expand `accessibility/` and `security/` checklists into release gates.
