# Installing, Configuring, and Packaging BLOOM CONNECT

## 1. Prerequisites
- Chrome **114 or higher** (required for the MV3 `sidePanel` API).
- Node.js 18+ and npm.
- Central LEXI BLOOM backend (`BACKEND.app.main:app`) running locally (default `http://localhost:8000`) or accessible over HTTPS in production.

## 2. Install Extension Dependencies
From repository root:
```powershell
cd BLOOM_CONNECT/extension
npm install
```

## 3. Build the Unpacked MV3 Distribution
```powershell
npm run typecheck
npm test
npm run build
```
This outputs a self-contained Chrome-loadable directory at `BLOOM_CONNECT/extension/dist/` containing `manifest.json`, `popup.html`, `sidepanel.html`, `options.html`, `background.js`, `content.js` (IIFE bundle), `icons/`, and Vite-bundled assets.

## 4. Load Unpacked Extension in Google Chrome
1. Open Chrome and navigate to `chrome://extensions`.
2. Toggle **Developer mode** ON in the top-right corner.
3. Click **Load unpacked** and select `LEXI_BLOOM/BLOOM_CONNECT/extension/dist/`.
4. Pin **LEXI BLOOM CONNECT** to the Chrome toolbar.

## 5. Configure Backend URL & Sign In
1. Click the extension icon -> Settings gear icon (`options.html`).
2. Verify **Central Backend API Base URL** (default `http://localhost:8000/api/v1`) and **LEXI BLOOM Web App URL** (default `http://localhost:5173`).
   - If configuring a custom remote HTTPS backend, click **Save & Test Backend Connection** to grant optional host permission for that origin.
3. For local unpacked testing, ensure `.env` sets `ALLOW_DEV_CHROME_EXTENSION_ORIGIN=true` (or set `CORS_ALLOWED_EXTENSION_IDS=<your-extension-id>`).
4. Sign in using your existing LEXI BLOOM email and password.

## 6. Future Chrome Web Store Packaging
Before zipping `BLOOM_CONNECT/extension/dist/` for store review:
1. Build in production mode (`npm run build`).
2. Confirm no `localhost` or development secrets exist inside `dist/` (and update default API URL only via Settings or a production build config).
3. Zip the contents inside `dist/` cleanly without including `node_modules/` or `.env`. Do not submit until live PostgreSQL, HTTPS CORS (`CORS_ALLOWED_EXTENSION_IDS`), and real-Chrome QA checks pass.
