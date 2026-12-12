# BLOOM_SIMPLIFY Backend Engine (Version 1)

## 1. Overview
`BLOOM_SIMPLIFY/backend/` implements the AI-powered language simplification service for LEXI BLOOM. It operates independently from `BLOOM_READER` while supporting optional source references (`source_document_id`, `source_page_number`, `source_section_id`) when passages are sent from the Reader.

## 2. Internal Architecture
- `routes/`: Versioned FastAPI endpoints mounted at `/api/v1/simplify/*` (`simplify_routes.py`, `history_routes.py`, `preference_routes.py`).
- `services/`: `SimplificationService`, `SimplifyAIOrchestrationService`, `PromptConstructionService`, `ResultValidationService`, `SourceTextValidationService`, `SimplifyHistoryService`, `SimplifyPreferenceService`.
- `repositories/`: Strict `user_id`-scoped persistence (`SimplificationJobRepository`, `SimplificationResultRepository`, `SimplificationPreferenceRepository`).
- `models/`: `simplification_jobs`, `simplification_results`, `simplification_preferences` registered on central `Base.metadata` (`DATABASE/migrations/`).
- `prompts/`: Mode-specific (`simple`, `very_simple`, `balanced`) prompts with untrusted `<SOURCE_TEXT>` delimiting and meaning-preservation instructions.
- `processors/`: `meaning_checker.py` verifying preservation of numeric values, percentages, and years.
- `validators/`: Input length/mode validation and non-secret metadata filtering.

## 3. AI Provider Integration
All LLM calls run server-side through `AI_ENGINE/` (`OpenAICompatibleProvider`, `GeminiAIProvider`, `AnthropicAIProvider`). If `AI_PROVIDER`, `AI_MODEL_DEFAULT`, or `AI_API_KEY` is unconfigured, requests return `503 AI_PROVIDER_NOT_CONFIGURED` rather than fabricating simplified output.

## 4. API Endpoints (`/api/v1/simplify`)
- `POST /api/v1/simplify/requests`
- `GET /api/v1/simplify/jobs/{job_id}`
- `GET /api/v1/simplify/results/{result_id}`
- `GET /api/v1/simplify/history`
- `GET /api/v1/simplify/preferences`
- `PUT /api/v1/simplify/preferences`
- `POST /api/v1/simplify/compare`
- `POST /api/v1/simplify/results/{result_id}/regenerate`
- `DELETE /api/v1/simplify/history/{result_id}`
