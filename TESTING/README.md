# TESTING — Cross-System Quality, Accessibility & Security Testing

## Responsibility
`TESTING/` coordinates cross-platform, end-to-end, accessibility, security, performance, and browser/extension compatibility testing across the entire LEXI BLOOM ecosystem. Feature-specific unit tests remain inside each `BLOOM_*/tests/` directory, while cross-system verification lives here.

## What Belongs Inside
- `unit/`: Cross-module unit test harnesses and shared test runners.
- `integration/`: Multi-system integration tests (e.g., `BACKEND` + `DATABASE` + `AI_ENGINE` + `FILE_STORAGE` + `BLOOM_*`).
- `end_to_end/`: Full student workflow tests across `FRONTEND`, `BACKEND`, and `BLOOM_LENS`.
- `accessibility/`: WCAG / dyslexia-friendly UI audits (contrast, keyboard navigation, screen reader semantics, typography/spacing controls).
- `security/`: Authentication, authorization, upload validation, and secret-leakage verification suites.
- `performance/`: Latency and throughput benchmarks for document extraction and `BLOOM_LENS` pipelines.
- `browser_compatibility/`: Cross-browser matrix tests for the web app.
- `extension/`: Automated and manual compatibility test suites for `BLOOM_CONNECT` across generic pages, PDFs, and educational platforms.
- `test_data/`: Sanitized, synthetic non-PII sample educational fixtures for reproducible testing.

## What Must NOT Be Placed Inside
- **Real student documents, PII, or production database snapshots.**
- Feature-specific implementation code or live API keys.

## System Interactions
- **`FRONTEND/`, `BACKEND/`, `BLOOM_*`, `BLOOM_CONNECT/`**: Exercises end-to-end user journeys and validates contracts against `SHARED/`.
- **`AI_ENGINE/`**: Runs deterministic contract tests and mocks/evaluates AI output validators safely.
- **`INFRASTRUCTURE/`**: Executed automatically by CI/CD pipelines before merges and deployments.

## Future Implementation Plan
1. Establish pytest and Vitest/Playwright test harnesses for backend, frontend, and extension layers.
2. Build synthetic educational test fixtures in `test_data/` for deterministic document/simplification testing.
3. Add automated accessibility checks (axe-core/WCAG) and security regression tests to CI.
