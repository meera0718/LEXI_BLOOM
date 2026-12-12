# Extension Integration Strategy (`BLOOM_CONNECT/`)

## 1. Architecture Overview
**LEXI BLOOM CONNECT** (`BLOOM_CONNECT/`) is a TypeScript Chrome Manifest V3 extension enabling students to bring LEXI BLOOM's reading support and `BLOOM_LENS` transformations onto the web without leaving their study materials.

## 2. Permitted Access & Compatibility Boundaries
- **User-Authorized Permissions Only:** Request minimal permissions (`activeTab`, `storage`, `sidePanel`) and explicit user-triggered actions rather than invasive background tracking.
- **No DRM Bypass or Private API Abuse:** Site-specific adapters (`integrations/byjus/`, `integrations/vedantu/`) operate strictly on permitted, user-visible webpage DOM content and are subject to real-world compatibility testing.
- **Generic Web & PDF Handoff:** `integrations/generic_web/` provides safe article extraction and non-destructive reading overlays; `integrations/pdf/` hands off accessible PDF URLs or user-selected files to the main web platform (`BACKEND/` + `BLOOM_LENS/`).

## 3. Synchronization & Security
- Accessibility preferences sync bidirectionally with `BACKEND/` using `SHARED/preference_schemas/`.
- All AI processing occurs server-side via authenticated calls to `BACKEND/`—no AI API keys are ever bundled into `BLOOM_CONNECT/`.
