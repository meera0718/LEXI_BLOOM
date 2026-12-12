# AI Integration Strategy (`AI_ENGINE/`)

## 1. Core Architectural Principle
AI capabilities in LEXI BLOOM are **provider-independent** and **strictly server-side**. Individual `BLOOM_*` features must never hardcode a specific vendor SDK or store API credentials.

## 2. Centralization in `AI_ENGINE/`
- **Provider Abstraction (`AI_ENGINE/providers/` & `adapters/`):** All model calls pass through unified adapter interfaces so providers or models can be swapped via server configuration (`AI_PROVIDER`, `AI_MODEL_DEFAULT`) without rewriting feature logic.
- **Server-Side Secrets:** API keys (`AI_API_KEY`, etc.) are injected strictly from runtime environment variables (`SERVER/` + `.env`), never exposed to `FRONTEND/` or `BLOOM_CONNECT/`.
- **Structured Outputs (`AI_ENGINE/structured_outputs/`):** Learning outputs (quizzes, concept graphs, vocabulary entries, structured notes) require validated JSON schemas rather than unstructured chatbot text.
- **Safety & Meaning Preservation (`AI_ENGINE/safety/`):** Educational content filters and meaning-preservation validators ensure simplified or transformed outputs do not distort source facts.
- **Observability & Evaluation (`AI_ENGINE/usage_tracking/`, `evaluations/`):** Token usage, latency, error handling, and educational quality benchmarks are tracked centrally.

## 3. Interaction with `BLOOM_LENS/`
`BLOOM_LENS` coordinates multi-step pipelines (segmentation -> concept extraction -> parallel feature generation -> source mapping -> validation) by invoking `AI_ENGINE/` adapters with each student's accessibility and comprehension preferences from `SHARED/preference_schemas/`.
