# File Storage Strategy (`FILE_STORAGE/`)

## 1. Core Storage Principle
Private student uploads, extracted documents, thumbnails, and exported learning artifacts are **never committed to Git** and **never served from unauthenticated public paths**.

## 2. Adapter-Driven Storage Architecture
- **`FILE_STORAGE/storage_adapters/`:** Defines a unified `StorageAdapter` interface used by `BACKEND/`, `BLOOM_READER/`, `BLOOM_LENS/`, `BLOOM_VISUAL/`, and `BLOOM_NOTES/`.
- **Local Development Mode:** Maps storage operations to gitignored subdirectories inside `FILE_STORAGE/` (`uploads/`, `documents/`, `processed/`, `exports/`, `thumbnails/`, `temporary/`).
- **Production Cloud Mode (`FILE_STORAGE/object_storage/`):** Connects to private S3-compatible managed object storage using server-side credentials and short-lived signed URLs.

## 3. Validation & Access Control
- **`FILE_STORAGE/validation/`:** Enforces strict allowlisted MIME types, magic-byte inspection, file size limits, and sanitized storage keys before persisting any upload.
- **`FILE_STORAGE/access_control/`:** Verifies student ownership on every document read, `BLOOM_LENS` transformation job, or export download.
