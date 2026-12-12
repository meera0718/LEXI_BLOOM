# Security Standards (Placeholder)

## Purpose
Defines baseline security controls across `BACKEND/`, `DATABASE/`, `SERVER/`, `AI_ENGINE/`, `FILE_STORAGE/`, and `BLOOM_CONNECT/`.

## Planned Controls
- **Authentication & Passwords:** Argon2 password hashing (`BACKEND/app/authentication/`), short-lived access tokens/secure sessions, and strict origin/CORS rules (`SERVER/security/`).
- **Secrets Management:** Never commit `.env`, API keys, DB passwords, or TLS keys. Only `.env.example` placeholder templates live in Git.
- **Upload & Document Isolation:** Magic-byte + MIME validation (`FILE_STORAGE/validation/`), private object storage buckets, ownership checks on every resource, and secure PDF parsing (`PyMuPDF`).
- **AI Key Protection:** All AI provider keys stay strictly server-side inside `AI_ENGINE/` runtime environment configuration.
- **Extension Safety:** Chrome Manifest V3 least-privilege permissions and zero DRM bypass or unauthorized scraping.
