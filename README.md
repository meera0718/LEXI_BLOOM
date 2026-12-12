# 🌸 LEXI BLOOM
### Dyslexia-Friendly AI Learning Ecosystem

**"Read differently. Understand deeply. Learn confidently. Bloom brilliantly."**

LEXI BLOOM is a full-stack, AI-powered learning ecosystem designed to support students with dyslexia and diverse reading and learning preferences. It transforms educational content into accessible, personalized, and interactive learning experiences.

**Project Status:** Active Development

**Implemented learning systems:** BLOOM READER, BLOOM SIMPLIFY, BLOOM VOICE, BLOOM VISUAL, BLOOM QUIZ, BLOOM WORDS, BLOOM NOTES, BLOOM LENS, and BLOOM CONNECT.

The ecosystem also includes a unified React frontend, FastAPI backend, centralized authentication foundation, AI_ENGINE, FILE_STORAGE, and centralized Alembic database migrations.

For setup and development instructions, see:
- [Development Guide: BLOOM READER and BLOOM SIMPLIFY](DOCUMENTATION/development_guides/running-bloom-reader-and-simplify.md)
- [Feature Documentation](DOCUMENTATION/features/)
- [BLOOM CONNECT Documentation](BLOOM_CONNECT/README.md)

---

## 1. 🌱 The Problem

Traditional educational platforms often present information through dense paragraphs, complex vocabulary, rigid layouts, and text-heavy learning materials.

For students with dyslexia and different learning preferences, these experiences can create barriers to:

- Reading and processing lengthy educational content.
- Understanding complex vocabulary and concepts.
- Following information presented in large blocks of text.
- Organizing information for revision and retention.
- Converting written information into visual or auditory learning experiences.

Students should not have to struggle with the format of information before they can understand its meaning.

## 2. 💡 The Solution

LEXI BLOOM transforms traditional educational materials into accessible, multimodal learning experiences.

It combines dyslexia-friendly reading tools with AI-powered learning assistance to help students:

- Read using customizable typography, spacing, and reading environments.
- Listen to educational content with synchronized highlighting.
- Simplify complex language without losing the original meaning.
- Understand concepts through visual representations.
- Practice knowledge using personalized quizzes.
- Explore vocabulary through contextual explanations.
- Organize information into structured notes.
- Transform one learning source into multiple coordinated study resources.

The platform is designed to make learning more accessible, understandable, and engaging.

## 3. 🌷 Product Vision

Every student deserves educational tools designed around how they read, listen, visualize, understand, and remember.

LEXI BLOOM brings together accessibility-focused design, AI-assisted comprehension, and interconnected learning tools in one ecosystem.

Its vision is to help students move from passive reading to active understanding, meaningful engagement, and confident revision.

---

## 4. 🧩 The Three Connected Ecosystem Components

### 4.1 LEXI BLOOM Web Application

**Location:** `FRONTEND/`, `BACKEND/`, and `BLOOM_*/`

The central learning platform provides:

- Student accounts and authentication.
- Personalized accessibility preferences.
- Document uploads and reading workspaces.
- Individual feature dashboards.
- Learning history and saved resources.
- Interactive learning and revision tools.
- Centralized AI and storage integration.

### 4.2 LEXI BLOOM CONNECT

**Location:** `BLOOM_CONNECT/`

A Chrome Extension built using **Chrome Manifest V3** that brings LEXI BLOOM into the browsing experience.

Its capabilities include:

- Capturing webpage content and selected text.
- Accessing learning tools from supported websites.
- Sending captured content to LEXI BLOOM.
- PDF and webpage content handoff where supported.
- Opening the learning companion and learning library.
- Integrating with the central backend and authentication system.

BLOOM CONNECT acts as the universal browser access and content-capture layer for the learning ecosystem.

### 4.3 BLOOM LENS Universal AI Learning Transformation Engine

**Location:** `BLOOM_LENS/`

BLOOM LENS is the orchestration engine that coordinates the learning features.

It takes a document, selected text, or supported webpage and transforms the source into a connected learning package.

Instead of using separate tools independently, students can access multiple learning formats from one source.

---

## 5. 🌼 The Nine Core Learning Features

| Feature | Purpose |
|---|---|
| **BLOOM READER** | Dyslexia-friendly reading with customizable typography, spacing, background tints, reading ruler, focus tools, highlighting, and document reading. |
| **BLOOM VOICE** | Text-to-speech with voice and speed controls, repeat-sentence functionality, and synchronized sentence and word highlighting. |
| **BLOOM SIMPLIFY** | AI-powered language simplification with adjustable explanation depth, key concepts, and original-versus-simplified comparison. |
| **BLOOM VISUAL** | Interactive mind maps, concept maps, flowcharts, and visual summaries with editable nodes and export support. |
| **BLOOM QUIZ** | AI-generated revision quizzes, including MCQs, true/false, fill-in-the-blank, and short-answer questions, with explanations and score history. |
| **BLOOM WORDS** | Contextual vocabulary explanations, examples, syllable breakdown, pronunciation, flashcards, and a personal vocabulary bank. |
| **BLOOM NOTES** | Structured notes, summaries, headings, annotations, dictation support, organization, and export functionality. |
| **BLOOM LENS** | Coordinates multiple learning transformations into one source-grounded learning package. |
| **BLOOM CONNECT** | Browser-based access to LEXI BLOOM through a Chrome Manifest V3 extension and central backend integration. |

---

## 6. 🔍 BLOOM LENS: Universal AI Learning Transformation Engine

BLOOM LENS is not a generic chatbot. It is a structured, multi-stage learning transformation pipeline.

### How it works

1. **Source Input:** Accepts an uploaded document, selected text, or supported webpage.
2. **Content Extraction:** Extracts and segments the source material.
3. **Learning Preferences:** Applies the student's accessibility and learning preferences where supported.
4. **AI Orchestration:** Coordinates the AI_ENGINE and the relevant BLOOM learning modules.
5. **Transformation:** Generates multiple learning resources.
6. **Source Mapping:** Connects generated content to its relevant original source sections.
7. **Persistence:** Saves learning outputs for later access.

### Learning Package Outputs

A coordinated learning package can include:

- Simplified reading material.
- Audio learning content.
- Visual mind maps.
- Key concepts and explanations.
- Contextual vocabulary.
- Structured study notes.
- Revision quizzes.

BLOOM LENS uses source mapping to maintain connections between generated learning resources and their original content through `BLOOM_LENS/source_mapping/`.

The goal is to preserve the meaning of the source while making the information easier to understand and use.

---

## 7. 🛠️ Technology Stack

| Layer | Technologies |
|---|---|
| Frontend | React, TypeScript, Vite, Tailwind CSS |
| Visual Learning | React Flow, Mermaid where suitable |
| Backend | Python, FastAPI, Pydantic, SQLAlchemy |
| Database | PostgreSQL architecture, Alembic migrations |
| Authentication | Argon2 password hashing and secure session/token architecture |
| AI Integration | Provider-independent AI adapters, structured outputs, validation |
| Document Processing | PyMuPDF and OCR integration |
| OCR | Tesseract OCR |
| Voice / TTS | Web Speech API and supported TTS integrations |
| Browser Extension | TypeScript, Chrome Manifest V3 |
| Infrastructure | Docker, optional Redis, Nginx, cloud-compatible storage |
| Testing | Pytest, Vitest, Playwright, integration and extension tests |
| Version Control | Git and GitHub |

### Core Technology Directories

- `AI_ENGINE/`: Centralized AI provider integration.
- `DATABASE/`: Database configuration and migration management.
- `FILE_STORAGE/`: File storage and access-control infrastructure.
- `SHARED/`: Shared contracts, types, and application schemas.
- `INFRASTRUCTURE/`: Deployment and infrastructure configuration.

---

## 8. 🏗️ System Architecture

LEXI BLOOM follows a modular architecture with centralized application foundations and feature-specific ownership.

### Architecture Overview

```text
                    LEXI BLOOM ECOSYSTEM
                            |
             +--------------+--------------+
             |              |              |
        WEB APP       BLOOM CONNECT    BLOOM LENS
             |          CHROME EXT.    ORCHESTRATION
             |              |              |
             +--------------+--------------+
                            |
                     CENTRAL BACKEND
                        FastAPI
                            |
          +-----------------+-----------------+
          |                 |                 |
      AUTHENTICATION    FEATURE ROUTERS     AI_ENGINE
          |                 |                 |
          |          +------+-------+         |
          |          |              |         |
          |       BLOOM_*       BLOOM_*       |
          |       MODULES       MODULES       |
          |          |              |         |
          +----------+--------------+---------+
                            |
                 CENTRAL DATABASE
                    PostgreSQL
                            |
                  ALEMBIC MIGRATIONS
                            |
                     FILE_STORAGE
```

### Architecture Principles

**1. Feature Isolation Without Siloed Databases**

Each `BLOOM_*` module owns its feature-specific frontend, backend, domain logic, types, and tests where applicable.

All modules share the central database and backend infrastructure.

**2. Zero Duplication**

- Feature logic remains within its owning feature module.
- `BACKEND/` provides the central application and registers feature routers.
- `AI_ENGINE/` centralizes AI provider access.
- `SHARED/` contains cross-feature contracts and shared definitions.

**3. Single Source of Truth**

- One central database configuration.
- One authoritative Alembic migration system.
- One canonical Docker configuration.
- Shared authentication and storage foundations.

**4. Security and Privacy First**

- No secrets committed to Git.
- AI API keys remain server-side.
- User documents and private uploads are excluded from version control.
- Authentication uses secure password hashing.
- File access and permissions are handled through backend-controlled services.

---

## 9. 📁 Repository Folder Responsibilities

All 19 major systems sit directly at the repository root for clear ownership and navigation.

| Top-Level Folder | Responsibility |
|---|---|
| `FRONTEND/` | Central React and Vite application, routing, authentication UI, dashboards, and global preferences. |
| `BACKEND/` | Central FastAPI application, shared middleware, authentication foundation, and feature router registration. |
| `DATABASE/` | Central database configuration, Alembic migrations, schemas, seeds, indexes, and database documentation. |
| `SERVER/` | Runtime environment configuration, logging, monitoring, health checks, and routing policies. |
| `BLOOM_READER/` | Dyslexia-friendly reading, document processing, and reading focus tools. |
| `BLOOM_VOICE/` | Text-to-speech and synchronized audio functionality. |
| `BLOOM_SIMPLIFY/` | AI-powered language simplification and comprehension assistance. |
| `BLOOM_VISUAL/` | Mind maps, concept maps, and visual diagramming. |
| `BLOOM_QUIZ/` | AI-powered assessments, scoring, and revision history. |
| `BLOOM_WORDS/` | Contextual vocabulary, syllable breakdown, pronunciation, and flashcards. |
| `BLOOM_NOTES/` | Structured notes, annotations, dictation, and exports. |
| `BLOOM_LENS/` | Universal AI Learning Transformation Engine coordinating the learning modules. |
| `BLOOM_CONNECT/` | Chrome Manifest V3 extension, browser capture, and site compatibility adapters. |
| `AI_ENGINE/` | Centralized AI provider adapters, structured output validation, and usage tracking. |
| `FILE_STORAGE/` | Secure storage adapters, validation, access control, and local development storage. |
| `SHARED/` | Cross-system TypeScript/Python types, contracts, constants, preferences, and events. |
| `INFRASTRUCTURE/` | Docker configurations, deployment infrastructure, Redis, Nginx, and CI/CD. |
| `TESTING/` | Unit, integration, E2E, accessibility, security, performance, and extension tests. |
| `DOCUMENTATION/` | Technical architecture, database, API, feature, accessibility, security, and development documentation. |

---

## 10. 🚀 Development Progress

| Development Phase | Scope | Status |
|---|---|---|
| Phase 1 | Repository architecture, folder boundaries, configuration templates, and documentation foundations. | Complete |
| Phase 2 | Central foundations, authentication, frontend shell, BLOOM READER, and BLOOM SIMPLIFY. | Implemented |
| Phase 3 | BLOOM VOICE, BLOOM VISUAL, BLOOM QUIZ, and BLOOM WORDS. | Implemented |
| Phase 4 | BLOOM NOTES and BLOOM LENS multi-feature orchestration. | Implemented |
| Phase 5 | BLOOM CONNECT Chrome extension and backend integration. | Implemented |
| Phase 6 | Production hardening, live PostgreSQL validation, comprehensive accessibility audits, load testing, and managed deployment. | Pending |

**Development note:** Implemented features are under active development and testing. Production readiness requires further validation of deployment infrastructure, database configuration, security, accessibility, and performance.

---

## 11. 📚 Navigating the Repository

For developers and contributors:

1. Start with [`DOCUMENTATION/README.md`](DOCUMENTATION/README.md).
2. Review the [System Architecture](DOCUMENTATION/architecture/system-architecture.md).
3. Read the relevant feature documentation inside `DOCUMENTATION/features/`.
4. Read the `README.md` inside the top-level module before modifying that module.
5. Review `SHARED/README.md` before defining cross-feature types or preference schemas.
6. Review `BLOOM_CONNECT/README.md` for extension setup and loading instructions.

---

## 12. 🔐 Security and Configuration

Before running the project:

- Create a local `.env` using `.env.example` as a reference.
- Configure database credentials and authentication secrets locally.
- Configure the AI provider and API key on the backend.
- Never commit `.env`, private keys, credentials, or user-uploaded documents.
- Keep generated files, local databases, and virtual environments out of Git.
- Follow the relevant development guide for migrations and startup commands.

**Important:** `.env.example` contains placeholders only. It is not a production configuration.

---

## 13. 🧪 Testing and Validation

LEXI BLOOM uses a combination of backend, frontend, integration, and browser-level testing.

Relevant test areas include:

- Backend API and service tests.
- Database and migration validation.
- Frontend component and workspace tests.
- AI provider integration tests.
- Document extraction and OCR tests.
- BLOOM CONNECT extension tests.
- End-to-end browser workflows.
- Accessibility and responsive-layout validation.

Refer to `TESTING/` and the relevant feature documentation for the current test commands and coverage.

---

## 14. 🌸 Our Goal

LEXI BLOOM is built around one simple belief:

**Learning should adapt to students, not the other way around.**

By combining dyslexia-friendly design, AI-powered comprehension, visual learning, audio support, and connected study tools, LEXI BLOOM aims to make educational information more accessible and learning more confident.

**Read differently. Understand deeply. Learn confidently. Bloom brilliantly.** 🌷
