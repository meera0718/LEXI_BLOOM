# BLOOM_CONNECT — LEXI BLOOM CONNECT Chrome Extension

> *"Your learning companion, wherever you browse."*

`BLOOM_CONNECT` is the Manifest V3 Chrome Extension bridging everyday web browsing directly to all eight implemented **LEXI BLOOM** learning systems (`BLOOM_READER`, `BLOOM_SIMPLIFY`, `BLOOM_VOICE`, `BLOOM_VISUAL`, `BLOOM_QUIZ`, `BLOOM_WORDS`, `BLOOM_NOTES`, and `BLOOM_LENS`) via the central FastAPI backend.

## Architecture Overview

- **`extension/`**: Chrome Manifest V3 React + TypeScript extension built independently into `BLOOM_CONNECT/extension/dist/` via Vite (`popup.html`, `sidepanel.html`, `options.html`, `background.js`, and standalone IIFE `content.js`).
- **`backend/`**: Minimal central FastAPI extension integration module mounted at `/api/v1/connect`:
  - `POST /api/v1/connect/auth/login`, `/exchange`, `/refresh`, `/logout`, `GET /session`: Extension session lifecycle reusing central `User` accounts, Argon2 verification, and HS256 JWT tokens backed by SHA-256 hashed refresh tokens in `connect_sessions`.
  - `GET / PUT /api/v1/connect/preferences`: Extension typography, simplification default, speech rate, and privacy controls (`connect_preferences`).
  - `POST /api/v1/connect/sources/ingest-reader`: Validates HTTP(S) webpage text/selections and persists real Reader documents through `BLOOM_READER`'s `DocumentService`.
  - `GET /api/v1/connect/activity`: Aggregates real persisted user activity across all 8 features.
  - `GET /api/v1/connect/capabilities` + central `/health` probe (`bloom_connect`).
- **`shared/`**: Typed TypeScript interfaces, runtime message validators (`BLOOM_PING`, `BLOOM_CAPTURE_SELECTION`, `BLOOM_CAPTURE_PAGE`, `BLOOM_GET_TAB_CONTEXT`, `BLOOM_TRIGGER_ACTION`, `BLOOM_CONSUME_PENDING_WORKFLOW`), and constants.
- **`docs/`**: Detailed architecture, auth, privacy/permissions, installation, and testing guides.

## Browser Compatibility
- **Minimum Chrome Version:** `114` (required for Manifest V3 `chrome.sidePanel` API).
