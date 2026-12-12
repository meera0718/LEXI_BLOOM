# BLOOM CONNECT Architecture

## 1. Component Boundaries

1. **Extension UI Surfaces (`extension/src/popup/`, `sidepanel/`, `options/`)**
   - Rendered inside Chrome extension pages (`popup.html`, `sidepanel.html`, `options.html`) under strict MV3 CSP (`script-src 'self'; object-src 'self';`).
   - Communicate exclusively with the extension Background Service Worker and the central FastAPI backend (`BACKEND/`).
2. **Background Service Worker (`extension/src/background/index.ts`)**
   - Non-persistent Manifest V3 service worker (`background.js`).
   - Registers 7 selection context menu entries on `chrome.runtime.onInstalled`.
   - Never relies on long-lived in-memory globals; pending workflows and active source context are persisted via `chrome.storage.local`.
   - Injects `content.js` on demand using `activeTab` + `chrome.scripting.executeScript` ONLY when triggered by the user.
3. **Content Script & Readability Extractor (`extension/src/content/index.ts`, `extension/src/extraction/webpageExtractor.ts`)**
   - Compiled as a self-contained IIFE (`dist/content.js`) with `@mozilla/readability`.
   - Responds only to `BLOOM_PING`, `BLOOM_CAPTURE_SELECTION`, and explicit `BLOOM_CAPTURE_PAGE`.
   - Strips `<nav>`, `<aside>`, `<form>`, `<input>`, `<script>`, `<style>`, cookie banners, and ads before extraction.
4. **Central Backend Integration (`BLOOM_CONNECT/backend/`)**
   - Mounted under `/api/v1/connect` on central `BACKEND/app/main.py`.
   - Database models (`ConnectSession`, `ConnectPreference`) are registered on central `Base` and migrated inside `DATABASE/migrations/` (`b0541655b421`).
   - Zero duplication of Reader, Simplify, Voice, Visual, Quiz, Words, Notes, or Lens business logic.

## 2. Feature Integrations

- **Reader:** `POST /api/v1/connect/sources/ingest-reader` -> `DocumentService.upload_document` -> `/reader?docId=<id>`
- **Simplify:** `POST /api/v1/simplify/requests` -> `/simplify?resultId=<id>`
- **Voice:** Reuses `BLOOM_VOICE`'s `WebSpeechSynthesisAdapter` + `splitIntoSentences`, plus optional `POST /api/v1/voice/sessions` -> `/voice`
- **Visual:** `POST /api/v1/visual/generate` -> `/visual?visualizationId=<id>`
- **Quiz:** `POST /api/v1/quiz/generate`, `/quizzes/{id}/attempts`, `/attempts/{id}/responses/{qid}`, `/submit` -> `/quiz?quizId=<id>`
- **Words:** `POST /api/v1/words/explore`, `/entries/{id}/save` -> `/words?entryId=<id>`
- **Notes:** `POST /api/v1/notes/` (preserving source URL) -> `/notes?noteId=<id>`
- **Lens:** `POST /api/v1/lens/jobs` (`source_type: "webpage_text"`, presets + custom, partial retry via `/retry`) -> `/lens?jobId=<id>`
