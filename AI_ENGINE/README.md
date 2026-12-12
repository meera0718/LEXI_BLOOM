# AI_ENGINE — Centralized AI Provider & Orchestration Infrastructure

## Responsibility
`AI_ENGINE/` provides the centralized, provider-independent AI infrastructure for LEXI BLOOM. It abstracts LLM/AI providers behind clean server-side adapters so individual `BLOOM_*` features never hardcode a single vendor SDK or scatter API keys across the codebase.

## What Belongs Inside
- `providers/`: Concrete provider client wrappers (configurable at runtime via server-side environment variables).
- `adapters/`: Unified provider-agnostic interfaces for text generation, structured JSON outputs, and embeddings/analysis.
- `configuration/`: Model selection policies, temperature/token limits, retry/timeout settings, and routing rules.
- `prompts/`: Shared system prompt building blocks, safety preambles, and versioning conventions.
- `orchestration/`: Execution pipelines, fallback chains, rate-limit handling, and batching helpers.
- `structured_outputs/`: Schema enforcement and JSON validation layers for deterministic feature outputs.
- `safety/`: Content safety filtering, educational appropriateness checks, and meaning-preservation guardrails.
- `evaluations/`: Quality benchmarks, dyslexia-readability scoring, and regression evaluation harnesses.
- `usage_tracking/`: Token accounting, latency metrics, and per-feature cost attribution.
- `error_handling/`: Typed AI provider exceptions, circuit breakers, and graceful degradation strategies.
- `types/` & `tests/`: AI engine data contracts and unit/integration tests.

## What Must NOT Be Placed Inside
- **Real API keys or credentials** (must be injected server-side via environment variables).
- Feature-specific UI components, database models, or HTTP routes.
- Direct client-side / browser AI calls (all AI provider calls run server-side through `BACKEND/` and `AI_ENGINE/`).

## System Interactions
- **`BLOOM_SIMPLIFY/`, `BLOOM_VISUAL/`, `BLOOM_QUIZ/`, `BLOOM_WORDS/`, `BLOOM_NOTES/`, `BLOOM_LENS/`**: Consume `AI_ENGINE/` adapters and structured output validators for all AI-powered transformations.
- **`BACKEND/`**: Initializes `AI_ENGINE/` configuration, tracks usage, and enforces request quotas.
- **`SERVER/`**: Supplies runtime timeouts, provider selection config, and observability hooks.

## Future Implementation Plan
1. Define the provider-agnostic adapter interface supporting multiple interchangeable AI providers.
2. Implement structured output validation and retry/fallback mechanisms.
3. Add safety guardrails, hallucination/meaning-preservation checks, and usage telemetry.
4. Build automated evaluation suites to verify simplification quality, quiz accuracy, and vocabulary appropriateness.
