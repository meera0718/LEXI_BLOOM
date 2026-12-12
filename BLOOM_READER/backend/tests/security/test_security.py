"""Security tests for BLOOM_READER validation, authentication, and authorization."""

from BLOOM_READER.backend.tests.conftest import make_encrypted_pdf, make_image_bytes, make_text_pdf


def test_rejects_unsupported_extension_and_spoofed_mime_and_invalid_signature(
    client, auth_headers_a
):
    # Unsupported extension
    r1 = client.post(
        "/api/v1/reader/documents",
        headers=auth_headers_a,
        files={"file": ("script.exe", b"MZ\x90\x00evil", "application/octet-stream")},
    )
    assert r1.status_code == 415
    assert r1.json()["error_code"] == "UNSUPPORTED_DOCUMENT_FORMAT"

    # Spoofed MIME type (PDF bytes claiming PNG MIME on .pdf)
    r2 = client.post(
        "/api/v1/reader/documents",
        headers=auth_headers_a,
        files={"file": ("fake.pdf", make_text_pdf(["Hello"]), "image/png")},
    )
    assert r2.status_code == 415

    # Invalid file signature (plain text renamed as .pdf)
    r3 = client.post(
        "/api/v1/reader/documents",
        headers=auth_headers_a,
        files={"file": ("renamed.pdf", b"Not really a PDF", "application/pdf")},
    )
    assert r3.status_code == 400
    assert r3.json()["error_code"] == "INVALID_DOCUMENT_FILE"

    # Malformed PNG bytes
    r4 = client.post(
        "/api/v1/reader/documents",
        headers=auth_headers_a,
        files={"file": ("broken.png", b"\x89PNG\r\n\x1a\nbroken", "image/png")},
    )
    assert r4.status_code == 400

    # Encrypted PDF rejected with clear 422
    r5 = client.post(
        "/api/v1/reader/documents",
        headers=auth_headers_a,
        files={"file": ("locked.pdf", make_encrypted_pdf(), "application/pdf")},
    )
    assert r5.status_code == 422
    assert r5.json()["error_code"] == "ENCRYPTED_DOCUMENT_UNSUPPORTED"


def test_rejects_oversized_upload(client, auth_headers_a, monkeypatch):
    from BLOOM_READER.backend.config import get_reader_settings

    tiny_settings = get_reader_settings().model_copy(update={"max_upload_size_bytes": 100})
    client.app.dependency_overrides[get_reader_settings] = lambda: tiny_settings

    resp = client.post(
        "/api/v1/reader/documents",
        headers=auth_headers_a,
        files={"file": ("big.txt", b"A" * 500, "text/plain")},
    )
    assert resp.status_code == 413
    assert resp.json()["error_code"] == "DOCUMENT_TOO_LARGE"


def test_unauthorized_and_cross_user_access_blocked(
    client, auth_headers_a, auth_headers_b
):
    # Unauthenticated request rejected
    unauth = client.get("/api/v1/reader/documents")
    assert unauth.status_code == 401

    # User A uploads a document
    up = client.post(
        "/api/v1/reader/documents",
        headers=auth_headers_a,
        files={"file": ("private.txt", b"Private student study notes", "text/plain")},
    )
    assert up.status_code == 201
    doc_id = up.json()["document"]["id"]
    job_id = up.json()["job_id"]

    # User B cannot read metadata, content, page, status, job, reprocess, or delete
    for method, path in [
        ("GET", f"/api/v1/reader/documents/{doc_id}"),
        ("GET", f"/api/v1/reader/documents/{doc_id}/content"),
        ("GET", f"/api/v1/reader/documents/{doc_id}/pages/1"),
        ("GET", f"/api/v1/reader/documents/{doc_id}/status"),
        ("POST", f"/api/v1/reader/documents/{doc_id}/reprocess"),
        ("DELETE", f"/api/v1/reader/documents/{doc_id}"),
        ("GET", f"/api/v1/reader/jobs/{job_id}"),
    ]:
        res = client.request(method, path, headers=auth_headers_b)
        assert res.status_code == 403, f"Expected 403 for {method} {path}, got {res.status_code}"


def test_path_traversal_filename_sanitized_and_invalid_preferences_rejected(
    client, auth_headers_a
):
    # Path traversal in filename is sanitized; storage key uses UUID
    up = client.post(
        "/api/v1/reader/documents",
        headers=auth_headers_a,
        files={"file": ("../../etc/passwd.txt", b"Safe educational text.", "text/plain")},
    )
    assert up.status_code == 201
    assert ".." not in up.json()["document"]["original_filename"]
    assert "/" not in up.json()["document"]["original_filename"]
    assert "storage_key" not in up.json()["document"]

    # Invalid reading preference values rejected (CSS injection + out-of-range)
    bad_pref = client.put(
        "/api/v1/reader/preferences",
        headers=auth_headers_a,
        json={"text_color": "#000000; background:url(javascript:alert(1))"},
    )
    assert bad_pref.status_code == 422

    bad_size = client.put(
        "/api/v1/reader/preferences",
        headers=auth_headers_a,
        json={"font_size": 500},
    )
    assert bad_size.status_code == 422
