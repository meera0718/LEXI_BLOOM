# FRONTEND — LEXI BLOOM Unified Web Application

React + TypeScript + Vite + Tailwind CSS web frontend for all nine LEXI BLOOM modules and student appearance customization.

## Routes & Dashboards
- `/login`, `/register`: Central JWT authentication ([AuthContext.tsx](src/authentication/AuthContext.tsx))
- `/`: Student Dashboard aggregating real user activity across all features ([DashboardPage.tsx](src/pages/dashboard/DashboardPage.tsx))
- `/reader`, `/simplify`, `/voice`, `/visual`, `/quiz`, `/words`, `/notes`, `/lens`: Consolidated feature workspaces wrapped in `FeatureThemeSurface` for per-feature theme overrides
- `/connect`: BLOOM CONNECT Chrome extension management, active session controls, preferences, and installation guide ([ConnectDashboardPage.tsx](src/pages/connect/ConnectDashboardPage.tsx))
- `/settings/appearance`: BLOOM APPEARANCE STUDIO (16 background presets, custom HEX picker, WCAG contrast meter & recommendations, live preview, per-feature overrides, typography controls, backend sync) ([AppearanceStudioPage.tsx](src/pages/settings/AppearanceStudioPage.tsx))
- `/profile`: Student account overview, active extension sessions, and sign-out ([ProfilePage.tsx](src/pages/profile/ProfilePage.tsx))

## Commands
```powershell
npm install
npm run typecheck
npm test
npm run build
npm run dev
```
By default, Vite serves at `http://localhost:5173/` and proxies `/api` and `/health` to `http://localhost:8000`.
