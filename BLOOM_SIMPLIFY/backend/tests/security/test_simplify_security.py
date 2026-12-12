"""Security tests for BLOOM_SIMPLIFY authentication, ownership, and input guards."""

from AI_ENGINE.adapters import UnconfiguredAIProvider
from BLOOM_SIMPLIFY.backend.dependencies import get_ai_provider_dep


def test_simplify_requires_auth_and_blocks_cross_user_access(
    client, auth_headers_a, auth_headers_b
):
    assert client.get("/api/v1/simplify/history").status_code == 401
    assert client.post("/api/v1/simplify/requests", json={"source_text": "Hello world"}).status_code == 401

    created = client.post(
        "/api/v1/simplify/requests",
        headers=auth_headers_a,
        json={
            "source_text": "Photosynthesis turns sunlight into energy using 6 water molecules.",
            "simplification_mode": "simple",
        },
    )
    assert created.status_code == 201
    job_id = created.json()["job"]["id"]
    result_id = created.json()["result"]["id"]

    # User B blocked from reading, comparing, regenerating, or deleting User A's data
    assert client.get(f"/api/v1/simplify/jobs/{job_id}", headers=auth_headers_b).status_code == 403
    assert client.get(f"/api/v1/simplify/results/{result_id}", headers=auth_headers_b).status_code == 403
    assert client.post("/api/v1/simplify/compare", headers=auth_headers_b, json={"result_id": result_id}).status_code == 403
    assert client.post(f"/api/v1/simplify/results/{result_id}/regenerate", headers=auth_headers_b).status_code == 403
    assert client.delete(f"/api/v1/simplify/history/{result_id}", headers=auth_headers_b).status_code == 403


def test_simplify_rejects_empty_oversized_invalid_mode_and_unconfigured_ai(
    client, auth_headers_a
):
    # Whitespace-only input
    r1 = client.post(
        "/api/v1/simplify/requests",
        headers=auth_headers_a,
        json={"source_text": "   \n\t  ", "simplification_mode": "simple"},
    )
    assert r1.status_code == 422

    # Oversized input
    r2 = client.post(
        "/api/v1/simplify/requests",
        headers=auth_headers_a,
        json={"source_text": "X" * 20000, "simplification_mode": "simple"},
    )
    assert r2.status_code == 413

    # Unsupported mode
    r3 = client.post(
        "/api/v1/simplify/requests",
        headers=auth_headers_a,
        json={"source_text": "Valid passage here.", "simplification_mode": "invalid_mode"},
    )
    assert r3.status_code == 422

    # Unconfigured AI provider returns honest 503 error
    client.app.dependency_overrides[get_ai_provider_dep] = lambda: UnconfiguredAIProvider()
    r4 = client.post(
        "/api/v1/simplify/requests",
        headers=auth_headers_a,
        json={"source_text": "Valid passage with no configured AI.", "simplification_mode": "simple"},
    )
    assert r4.status_code == 503
    assert r4.json()["error_code"] == "AI_PROVIDER_NOT_CONFIGURED"
