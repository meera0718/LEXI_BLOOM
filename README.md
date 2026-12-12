# LEXI BLOOM — Dyslexia-Friendly AI Learning Ecosystem

> *"Read differently. Understand deeply. Learn confidently. Bloom brilliantly."*

**Status:** Active Development — **BLOOM READER**, **BLOOM SIMPLIFY**, **BLOOM VOICE**, **BLOOM VISUAL**, **BLOOM QUIZ**, **BLOOM WORDS**, **BLOOM NOTES**, **BLOOM LENS**, and **BLOOM CONNECT** (Chrome Extension MV3 + Backend Integration, Central Auth, `AI_ENGINE`, `FILE_STORAGE`, and Alembic DB Migrations) are implemented.

See [`DOCUMENTATION/development_guides/running-bloom-reader-and-simplify.md`](DOCUMENTATION/development_guides/running-bloom-reader-and-simplify.md), [`DOCUMENTATION/features/`](DOCUMENTATION/features/), and [`BLOOM_CONNECT/README.md`](BLOOM_CONNECT/README.md) for setup, migration, extension loading, and test commands.

---

## 1. What Is LEXI BLOOM?

**LEXI BLOOM** is a full-stack, AI-powered learning ecosystem built specifically to help students with dyslexia and diverse reading and learning preferences understand, process, organize, and retain educational information.

Rather than forcing every learner through dense, rigid walls of text, LEXI BLOOM adapts educational materials to each student's accessibility profile and transforms source content into clear, multi-modal learning experiences backed by persistent cloud storage and databases.

---

## 2. Product Vision

Every student deserves educational tools designed for how their brain actually reads, listens, visualizes, and remembers. LEXI BLOOM combines dyslexia-friendly typography and focus ergonomics with grounded, meaning-preserving AI transformations so students can move seamlessly from passive frustration to active comprehension and confident revision.

---

## 3. The Three Connected Ecosystem Components

1. **LEXI BLOOM Web Application (`FRONTEND/` + `BACKEND/` + `BLOOM_*`)**  
   The core full-stack learning platform with student accounts, saved accessibility preferences, document uploads, learning history, and interactive study workspaces.
2. **LEXI BLOOM CONNECT Chrome Extension (`BLOOM_CONNECT/`)**  
   A Manifest V3 browser extension bringing dyslexia-friendly reading overlays, selected-text actions, synced preferences, PDF handoff, and optional compatible study-site integrations directly into the browser.
3. **BLOOM LENS Universal AI Learning Transformation Engine (`BLOOM_LENS/`)**  
   The central orchestration engine that transforms a single document, text selection, or webpage into a coordinated, source-grounded learning package across all seven learning features.

---

## 4. The Seven Core Learning Features

| Feature Folder | Purpose |
|---|---|
| `BLOOM_READER/` | Dyslexia-friendly reader with customizable fonts, spacing, tints, reading ruler, line/paragraph focus, keyword highlighting, and PDF/document reading. |
| `BLOOM_VOICE/` | Text-to-speech and audio lessons with voice/speed controls, repeat-sentence, and synchronized sentence/word highlighting. |
| `BLOOM_SIMPLIFY/` | AI language simplification at adjustable explanation depths with side-by-side comparison, key concept extraction, and strict meaning preservation. |
| `BLOOM_VISUAL/` | Interactive mind maps, concept maps, flowcharts, and process diagrams with editable nodes and export support. |
| `BLOOM_QUIZ/` | Grounded revision quizzes (MCQ, true/false, fill-in-the-blank, short answer) with adjustable difficulty, read-aloud questions, explanations, and score history. |
| `BLOOM_WORDS/` | Contextual vocabulary extraction, plain definitions, example sentences, syllable breakdown, pronunciation, flashcards, and a personal vocabulary bank. |
| `BLOOM_NOTES/` | Structured AI-generated notes, headings, bullet summaries, personal annotations, dictation support, organization, and exports. |

---

## 5. BLOOM LENS (`BLOOM_LENS/`)

`BLOOM_LENS/` is **not** a generic chatbot—it is a structured multi-stage transformation pipeline. Given one uploaded document, selected text, or supported webpage, `BLOOM_LENS` extracts and segments the content, applies the student's accessibility/learning preferences, and orchestrates `AI_ENGINE/` plus the seven `BLOOM_*` features to assemble one linked learning package:

1. Simplified reading
2. Audio lesson
3. Visual mind map
4. Key concepts
5. Vocabulary explanations
6. Structured notes
7. Revision quiz

Every generated artifact preserves original meaning and maps back to its relevant source sections via `BLOOM_LENS/source_mapping/`.

---

## 6. Intended Technology Stack

| Layer | Planned Technologies |
|---|---|
| **Frontend** | React, TypeScript, Vite, Tailwind CSS |
| **Visual Learning** | React Flow, Mermaid (where suitable) |
| **Backend** | Python, FastAPI, Pydantic, SQLAlchemy |
| **Database** | Central PostgreSQL database, Alembic migrations (`DATABASE/migrations/`) |
| **Authentication** | Argon2 password hashing, secure session/token architecture |
| **AI Integration** | Provider-independent server-side adapter layer (`AI_ENGINE/`), structured outputs, safety & meaning validation |
| **Document Processing** | PyMuPDF, OCR integration where required |
| **Voice / TTS** | Web Speech API (initial browser option), optional cloud TTS providers |
| **Browser Extension** | TypeScript, Chrome Manifest V3 (`BLOOM_CONNECT/`) |
| **Infrastructure** | Docker (`INFRASTRUCTURE/docker/`), managed cloud hosting, optional Redis, private S3-compatible object storage, GitHub Actions |

---

## 7. Repository Folder Responsibilities

All 19 major systems sit directly at the repository root for clear ownership and effortless navigation:

| Top-Level Folder | Responsibility |
|---|---|
| `FRONTEND/` | Central React + Vite web application shell, routing, auth UI, dashboard, and global preferences. |
| `BACKEND/` | Central FastAPI app, shared middleware, auth foundation, and feature router registration. |
| `DATABASE/` | Central PostgreSQL schemas, single authoritative `migrations/` dir, seeds, indexes, policies, and DB docs. |
| `SERVER/` | Runtime environment configs (`development`, `staging`, `production`), logging, monitoring, health, and routing policies. |
| `BLOOM_READER/` | Dyslexia-friendly reading feature (frontend, backend, processing, focus tools, tests). |
| `BLOOM_VOICE/` | Text-to-speech & audio synchronization feature. |
| `BLOOM_SIMPLIFY/` | AI language simplification & comprehension assistance feature. |
| `BLOOM_VISUAL/` | Mind maps, concept maps, & visual diagramming feature. |
| `BLOOM_QUIZ/` | AI-powered assessment, scoring, & revision history feature. |
| `BLOOM_WORDS/` | Contextual vocabulary, syllable breakdown, & flashcards feature. |
| `BLOOM_NOTES/` | Structured notes, annotations, dictation, & export feature. |
| `BLOOM_LENS/` | Signature Universal AI Learning Transformation Engine orchestrating all seven features. |
| `BLOOM_CONNECT/` | LEXI BLOOM CONNECT Chrome Extension (Manifest V3) & site compatibility adapters. |
| `AI_ENGINE/` | Centralized, provider-independent AI client adapters, structured output validation, safety, and usage tracking. |
| `FILE_STORAGE/` | Secure storage adapters, validation, access control, and local dev paths (never commit user uploads). |
| `SHARED/` | Cross-system TypeScript/Python types, contracts, constants, preference schemas, events, and errors. |
| `INFRASTRUCTURE/` | Canonical Docker configs (`docker/`), cloud-agnostic deployment, Redis, Nginx, and GitHub Actions CI/CD. |
| `TESTING/` | Cross-system unit, integration, E2E, accessibility, security, performance, and extension tests. |
| `DOCUMENTATION/` | Central technical architecture, DB, API, feature specs, accessibility, security, and ADR docs. |

---

## 8. High-Level Architecture Principles

- **Feature Isolation Without Siloed Databases:** Each `BLOOM_*` module owns its `frontend/`, `backend/`, domain logic, types, and tests, while sharing **one central PostgreSQL database** (`DATABASE/`) and **one central FastAPI entrypoint** (`BACKEND/`).
- **Zero Duplication:** Feature code is never copied into `BACKEND/` or `SHARED/`. `BACKEND/` registers feature routers directly; `AI_ENGINE/` centralizes AI provider access; `SHARED/` holds only shared contracts.
- **Single Source of Truth:** One migration directory (`DATABASE/migrations/`) and one canonical Docker setup (`INFRASTRUCTURE/docker/`).
- **Security & Privacy First:** No secrets in Git, no real user documents in `FILE_STORAGE/`, server-side AI keys only, and Argon2 authentication.

---

## 9. Planned Development Phases

- **Phase 1 (Complete):** Repository architecture, folder boundaries, READMEs, configuration templates, and architecture documentation.
- **Phase 2 (Complete):** Core foundations (`DATABASE/migrations/`, `BACKEND/` FastAPI + Argon2 auth, `FRONTEND/` accessible shell, `SHARED/` contracts) + `BLOOM_READER` & `BLOOM_SIMPLIFY`.
- **Phase 3 (Complete):** `BLOOM_VOICE` & `BLOOM_VISUAL`, followed by `BLOOM_QUIZ` & `BLOOM_WORDS`.
- **Phase 4 (Complete):** `BLOOM_NOTES` & `BLOOM_LENS` (including unified multi-feature orchestration across all 7 learning engines and central Alembic migration `5e59077dade8`).
- **Phase 5 (Complete):** Browser ecosystem (`BLOOM_CONNECT/` Chrome Manifest V3 extension, backend session/preference/ingest routes, and central Alembic migration `b0541655b421`).
- **Phase 6 (Pending):** Live PostgreSQL / production cloud hardening, WCAG accessibility audits, load testing, and managed deployment.

---

## 10. Navigating the Repository

- Start with [`DOCUMENTATION/README.md`](DOCUMENTATION/README.md) and [`DOCUMENTATION/architecture/system-architecture.md`](DOCUMENTATION/architecture/system-architecture.md) to understand system boundaries and Python/TypeScript integration conventions.
- Read the `README.md` inside any top-level folder before adding code to understand what belongs there and what belongs elsewhere.
- Check [`SHARED/README.md`](SHARED/README.md) before defining cross-boundary types or preference schemas.
