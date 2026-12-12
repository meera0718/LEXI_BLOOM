# BLOOM CONNECT Testing Guide

## 1. Automated Tests Available

### Backend, Migration & 8-Feature Integration Tests
```powershell
.\.venv\Scripts\python.exe -m pytest BLOOM_CONNECT/backend/tests -v
```
Covers:
- Central `/health` probe (`bloom_connect`) and `/api/v1/connect/capabilities`
- Extension authentication (`/auth/login`, `/auth/exchange`, `/auth/refresh` token rotation & replay protection, `/auth/logout`, `/auth/session`)
- User isolation and preference validation (`GET/PUT /api/v1/connect/preferences`)
- Webpage Reader ingestion (`POST /api/v1/connect/sources/ingest-reader`), restricted URL scheme rejection (`chrome://`), and real aggregated recent activity across all 8 features (`GET /api/v1/connect/activity`)
- CORS preflight enforcement for unpacked `chrome-extension://` origins vs rejected arbitrary origins

### Extension Unit & React UI Tests (`BLOOM_CONNECT/extension/`)
```powershell
cd BLOOM_CONNECT/extension
npm run typecheck
npm test
npm run build
```
Covers:
- MV3 `manifest.json` least-privilege checks (Manifest v3, min Chrome 114, no `<all_urls>`, no `history`)
- Runtime message schema validation & sender verification
- Selection capture & password/form-input blocking (`isSensitiveElementFocused`)
- Readability article extraction, noise stripping, restricted URL rejection, and honest truncation warnings
- Single-flight token refresh on `401` inside `connectClient.ts`
- `PopupApp`, `SidePanelApp`, and `OptionsApp` React workflows with mocked `fetch` and mocked `chrome.*` APIs

## 2. Manual Real-Chrome Verification Checklist
Since headless CLI environments do not launch a full Chrome browser UI with toolbar popups and `sidePanel`, verify manually after loading `dist/`:
1. Open a permitted webpage (e.g. a Wikipedia article) and verify the popup displays the page title, domain, and selection status.
2. Open `chrome://settings` and confirm BLOOM CONNECT honestly blocks capture instead of crashing.
3. Highlight a paragraph, right-click -> **Simplify with BLOOM**, confirm the Chrome Side Panel opens with the simplified result.
4. Test **Read with BLOOM** in the Side Panel and confirm browser Web Speech playback controls (`Play`, `Pause`, `Stop`, `Speed`) work audibly.
5. Click **Understand this webpage**, ingest into Reader, save a Note, generate a Visual, run a Quiz, explore a Word, and launch **BLOOM LENS**, confirming "Open in LEXI BLOOM" deep links open the exact saved resources in the main web app.
6. Sign out in Options and confirm extension tokens are cleared and the session is revoked.
