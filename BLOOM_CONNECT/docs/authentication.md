# BLOOM CONNECT Authentication & Session Security

## Flow Overview

1. **Extension Sign-In (`POST /api/v1/connect/auth/login` or `POST /api/v1/connect/auth/exchange`)**
   - The extension Popup or Options page collects the student's existing LEXI BLOOM credentials and sends them once to `POST /api/v1/connect/auth/login`.
   - Central authentication (`verify_password` against Argon2 hashes in `users`) validates the account.
   - The backend mints:
     - A short-lived central HS256 JWT `access_token` (`ACCESS_TOKEN_EXPIRE_MINUTES`, default 30 min).
     - An opaque 48-byte URL-safe `refresh_token`.
   - Only the **SHA-256 hash** (`refresh_token_hash`) is persisted in PostgreSQL (`connect_sessions`).
   - The extension stores `accessToken`, `refreshToken`, `expiresAtIso`, and `user` in `chrome.storage.local` — passwords are **never** stored.

2. **Automatic Token Rotation (`POST /api/v1/connect/auth/refresh`)**
   - When `connectClient.ts` receives `401 Unauthorized`, a single-flight refresh lock calls `POST /api/v1/connect/auth/refresh` with the stored `refresh_token`.
   - The backend verifies the hashed token is neither revoked nor expired and that `user.is_active` is true, rotates to a new opaque refresh token hash (invalidating replay of old refresh tokens), and issues a fresh Bearer JWT.

3. **Sign-Out & Revocation (`POST /api/v1/connect/auth/logout`)**
   - Marks `revoked_at` on the `connect_sessions` row in the database and clears `chrome.storage.local`.

4. **Origin & Credential Boundaries**
   - Content scripts (`content.js`) NEVER have access to `accessToken`, `refreshToken`, or `chrome.storage.local`.
   - `BACKEND/app/core/config.py` never uses wildcard `*` with credentials; production deployments pin explicit extension IDs via `CORS_ALLOWED_EXTENSION_IDS`.
