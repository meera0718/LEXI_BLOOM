# FILE_STORAGE — Document, Upload & Export Storage Architecture

## Responsibility
`FILE_STORAGE/` defines the storage architecture, validation rules, access-control boundaries, and adapter abstractions for student uploads, extracted documents, processed assets, thumbnails, and generated exports.

In production, private student documents are stored in **secure managed S3-compatible object storage**—never committed to Git or left exposed on public web paths. The directory tree here represents the storage layout and local development workspace boundaries.

## What Belongs Inside
- `storage_adapters/`: Abstract storage interface supporting local development storage and cloud S3-compatible object storage.
- `object_storage/`: Cloud bucket conventions, key naming schemes, signed URL generators, and lifecycle policies.
- `access_control/`: Ownership verification, signed download authorization, and tenant/student isolation rules.
- `validation/`: File type verification (magic bytes/MIME), size limits, malware/sanitization checks, and filename normalization.
- `uploads/`, `documents/`, `processed/`, `exports/`, `thumbnails/`, `temporary/`: Local development directory structure only (gitignored except `.gitkeep`).

## What Must NOT Be Placed Inside
- **Real student uploads, private PDFs, or user-generated exports** (strictly excluded via `.gitignore`).
- Cloud storage access keys or bucket secrets.
- Feature-specific AI business logic.

## System Interactions
- **`BACKEND/`**: Calls `FILE_STORAGE` validation and storage adapters during document upload and export download flows.
- **`BLOOM_READER/` & `BLOOM_LENS/`**: Reads extracted/cleaned document assets for reading and multi-feature transformation.
- **`BLOOM_VISUAL/` & `BLOOM_NOTES/`**: Writes user-requested exported diagrams and notes via storage adapters.
- **`INFRASTRUCTURE/`**: Provisions managed S3-compatible buckets and IAM policies.

## Future Implementation Plan
1. Implement the `StorageAdapter` contract with local filesystem (dev) and S3-compatible (staging/prod) backends.
2. Add strict MIME/magic-byte validation and upload size enforcement.
3. Implement short-lived signed URLs and ownership checks for private student files.
4. Configure automated cleanup policies for `temporary/` artifacts.
