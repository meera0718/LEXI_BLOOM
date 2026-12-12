"""End-to-end API tests for all BLOOM_READER REST endpoints."""

from BLOOM_READER.backend.tests.conftest import (
    make_docx_bytes,
    make_image_bytes,
    make_pptx_bytes,
    make_text_pdf,
)


def test_document_upload_content_pages_status_reprocess_and_delete(
    client, auth_headers_a, tmp_storage
):
    pdf_bytes = make_text_pdf([
        "Page 1: Dyslexia-friendly learning helps students read with confidence.",
        "Page 2: Structured page boundaries support audio and simplification.",
    ])

    # Upload
    resp = client.post(
        "/api/v1/reader/documents",
        headers=auth_headers_a,
        files={"file": ("study_notes.pdf", pdf_bytes, "application/pdf")},
    )
    assert resp.status_code == 201, resp.text
    payload = resp.json()
    doc_id = payload["document"]["id"]
    job_id = payload["job_id"]
    assert payload["document"]["original_filename"] == "study_notes.pdf"

    # List
    list_resp = client.get("/api/v1/reader/documents", headers=auth_headers_a)
    assert list_resp.status_code == 200
    assert list_resp.json()["pagination"]["total_items"] == 1

    # Metadata
    meta_resp = client.get(f"/api/v1/reader/documents/{doc_id}", headers=auth_headers_a)
    assert meta_resp.status_code == 200
    assert meta_resp.json()["processing_status"] == "completed"
    assert meta_resp.json()["page_count"] == 2

    # Status & Job
    status_resp = client.get(
        f"/api/v1/reader/documents/{doc_id}/status", headers=auth_headers_a
    )
    assert status_resp.status_code == 200
    assert status_resp.json()["latest_job"]["status"] == "completed"

    job_resp = client.get(f"/api/v1/reader/jobs/{job_id}", headers=auth_headers_a)
    assert job_resp.status_code == 200
    assert job_resp.json()["progress_percentage"] == 100

    # Content & Single Page
    content_resp = client.get(
        f"/api/v1/reader/documents/{doc_id}/content", headers=auth_headers_a
    )
    assert content_resp.status_code == 200
    content_data = content_resp.json()
    assert len(content_data["pages"]) == 2
    assert "Dyslexia-friendly learning" in content_data["extracted_text"]

    page2_resp = client.get(
        f"/api/v1/reader/documents/{doc_id}/pages/2", headers=auth_headers_a
    )
    assert page2_resp.status_code == 200
    assert page2_resp.json()["page_number"] == 2
    assert "Structured page boundaries" in page2_resp.json()["extracted_text"]

    # Reprocess
    reprocess_resp = client.post(
        f"/api/v1/reader/documents/{doc_id}/reprocess",
        headers=auth_headers_a,
        json={"ocr_language": "eng"},
    )
    assert reprocess_resp.status_code == 202
    assert reprocess_resp.json()["job_id"] != job_id

    # Delete
    del_resp = client.delete(
        f"/api/v1/reader/documents/{doc_id}", headers=auth_headers_a
    )
    assert del_resp.status_code == 200
    assert del_resp.json()["deleted"] is True

    after_del = client.get(
        f"/api/v1/reader/documents/{doc_id}", headers=auth_headers_a
    )
    assert after_del.status_code == 404


def test_upload_docx_txt_pptx_and_png_via_api(client, auth_headers_a):
    cases = [
        (
            "lesson.docx",
            make_docx_bytes(heading="Cells", paragraphs=["All living things have cells."]),
            "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
            "All living things have cells.",
        ),
        (
            "notes.txt",
            b"Plain text study outline\n\nParagraph two.",
            "text/plain",
            "Plain text study outline",
        ),
        (
            "slides.pptx",
            make_pptx_bytes([{"title": "Solar System", "text_boxes": ["Eight planets orbit the sun."]}]),
            "application/vnd.openxmlformats-officedocument.presentationml.presentation",
            "Eight planets orbit the sun.",
        ),
        (
            "diagram.png",
            make_image_bytes("PNG"),
            "image/png",
            "OCR extracted educational text.",
        ),
    ]
    for fname, data, mime, expected in cases:
        up = client.post(
            "/api/v1/reader/documents",
            headers=auth_headers_a,
            files={"file": (fname, data, mime)},
        )
        assert up.status_code == 201, up.text
        doc_id = up.json()["document"]["id"]
        content = client.get(
            f"/api/v1/reader/documents/{doc_id}/content", headers=auth_headers_a
        )
        assert content.status_code == 200
        assert expected in content.json()["extracted_text"]


def test_reading_preferences_get_update_reset_and_health(client, auth_headers_a):
    get_resp = client.get("/api/v1/reader/preferences", headers=auth_headers_a)
    assert get_resp.status_code == 200
    assert get_resp.json()["preferred_font_family"] == "Atkinson Hyperlegible"

    put_resp = client.put(
        "/api/v1/reader/preferences",
        headers=auth_headers_a,
        json={
            "preferred_font_family": "OpenDyslexic",
            "font_size": 24,
            "line_spacing": 2.0,
            "reading_ruler_enabled": True,
            "reading_focus_mode": "line",
            "background_color": "#FFFBEB",
        },
    )
    assert put_resp.status_code == 200
    updated = put_resp.json()
    assert updated["preferred_font_family"] == "OpenDyslexic"
    assert updated["font_size"] == 24
    assert updated["reading_ruler_enabled"] is True
    assert updated["reading_focus_mode"] == "line"

    reset_resp = client.post(
        "/api/v1/reader/preferences/reset", headers=auth_headers_a
    )
    assert reset_resp.status_code == 200
    assert reset_resp.json()["preferred_font_family"] == "Atkinson Hyperlegible"
    assert reset_resp.json()["font_size"] == 18
    assert reset_resp.json()["reading_ruler_enabled"] is False

    health_resp = client.get("/health")
    assert health_resp.status_code == 200
    assert "bloom_reader" in health_resp.json()["features"]


def test_rename_last_opened_tracking_and_duplicate_filenames(
    client, auth_headers_a, auth_headers_b
):
    pdf_a = make_text_pdf(["First copy of chapter one notes."])
    pdf_b = make_text_pdf(["Second updated copy of chapter one notes."])

    up_1 = client.post(
        "/api/v1/reader/documents",
        headers=auth_headers_a,
        files={"file": ("chapter_1.pdf", pdf_a, "application/pdf")},
    )
    up_2 = client.post(
        "/api/v1/reader/documents",
        headers=auth_headers_a,
        files={"file": ("chapter_1.pdf", pdf_b, "application/pdf")},
    )
    assert up_1.status_code == 201 and up_2.status_code == 201
    doc_1 = up_1.json()["document"]["id"]
    doc_2 = up_2.json()["document"]["id"]
    assert doc_1 != doc_2

    # Opening doc_2 updates last_opened_at without modifying doc_1
    content_2 = client.get(
        f"/api/v1/reader/documents/{doc_2}/content", headers=auth_headers_a
    )
    assert content_2.status_code == 200
    meta_2 = client.get(f"/api/v1/reader/documents/{doc_2}", headers=auth_headers_a)
    assert meta_2.status_code == 200
    assert meta_2.json()["last_opened_at"] is not None

    # Rename doc_1 with ownership enforcement
    forbidden = client.patch(
        f"/api/v1/reader/documents/{doc_1}",
        headers=auth_headers_b,
        json={"filename": "Hacked Title"},
    )
    assert forbidden.status_code in (403, 404)

    rename_resp = client.patch(
        f"/api/v1/reader/documents/{doc_1}",
        headers=auth_headers_a,
        json={"filename": "Biology Chapter 1 Revised"},
    )
    assert rename_resp.status_code == 200, rename_resp.text
    assert rename_resp.json()["original_filename"] == "Biology_Chapter_1_Revised.pdf"

    blank_resp = client.patch(
        f"/api/v1/reader/documents/{doc_1}",
        headers=auth_headers_a,
        json={"filename": "   "},
    )
    assert blank_resp.status_code == 400
