"""API tests for all BLOOM_SIMPLIFY endpoints."""

from BLOOM_SIMPLIFY.backend.dependencies import get_ai_provider_dep
from BLOOM_SIMPLIFY.backend.tests.conftest import ControlledTestAIProvider


def test_simplify_request_compare_history_regenerate_preferences_and_delete(
    client, auth_headers_a
):
    # Preferences GET & PUT
    pref_get = client.get("/api/v1/simplify/preferences", headers=auth_headers_a)
    assert pref_get.status_code == 200
    assert pref_get.json()["default_simplification_mode"] == "simple"

    pref_put = client.put(
        "/api/v1/simplify/preferences",
        headers=auth_headers_a,
        json={
            "default_simplification_mode": "balanced",
            "preserve_technical_terms": True,
            "include_vocabulary_support": True,
            "include_concept_explanations": True,
            "preferred_output_style": "paragraphs",
        },
    )
    assert pref_put.status_code == 200
    assert pref_put.json()["default_simplification_mode"] == "balanced"

    # Submit simplification request (uses saved preference mode when omitted)
    source = (
        "Photosynthesis occurs inside chloroplasts and produces 6 oxygen molecules "
        "from sunlight and carbon dioxide."
    )
    sub = client.post(
        "/api/v1/simplify/requests",
        headers=auth_headers_a,
        json={"source_text": source},
    )
    assert sub.status_code == 201, sub.text
    sub_data = sub.json()
    job_id = sub_data["job"]["id"]
    result_id = sub_data["result"]["id"]
    assert sub_data["job"]["status"] == "completed"
    assert sub_data["result"]["simplification_mode"] == "balanced"
    assert sub_data["result"]["original_text"] == source
    assert len(sub_data["result"]["difficult_terms"]) == 1
    assert len(sub_data["result"]["explanation_notes"]) == 1

    # Job & Result GET
    job_res = client.get(f"/api/v1/simplify/jobs/{job_id}", headers=auth_headers_a)
    assert job_res.status_code == 200
    assert job_res.json()["status"] == "completed"

    res_get = client.get(f"/api/v1/simplify/results/{result_id}", headers=auth_headers_a)
    assert res_get.status_code == 200
    assert res_get.json()["id"] == result_id

    # Compare endpoint
    comp = client.post(
        "/api/v1/simplify/compare",
        headers=auth_headers_a,
        json={"result_id": result_id},
    )
    assert comp.status_code == 200
    assert comp.json()["original_text"] == source
    assert len(comp.json()["paragraph_pairs"]) >= 1

    # Regenerate endpoint
    regen = client.post(
        f"/api/v1/simplify/results/{result_id}/regenerate",
        headers=auth_headers_a,
        json={"simplification_mode": "very_simple"},
    )
    assert regen.status_code == 201
    assert regen.json()["result"]["simplification_mode"] == "very_simple"

    # History endpoint
    hist = client.get("/api/v1/simplify/history", headers=auth_headers_a)
    assert hist.status_code == 200
    assert hist.json()["pagination"]["total_items"] == 2

    # Delete endpoint
    dele = client.delete(
        f"/api/v1/simplify/history/{result_id}", headers=auth_headers_a
    )
    assert dele.status_code == 200
    assert dele.json()["deleted"] is True


def test_simplify_async_mode_and_provider_error_states(client, auth_headers_a):
    # Async mode returns 202 and completes in background
    async_sub = client.post(
        "/api/v1/simplify/requests",
        headers=auth_headers_a,
        json={
            "source_text": "Cellular respiration breaks down glucose with 6 oxygen molecules.",
            "simplification_mode": "simple",
            "async_mode": True,
        },
    )
    assert async_sub.status_code == 202
    assert async_sub.json()["result"] is None
    job_id = async_sub.json()["job"]["id"]
    poll = client.get(f"/api/v1/simplify/jobs/{job_id}", headers=auth_headers_a)
    assert poll.status_code == 200
    assert poll.json()["status"] == "completed"

    # Timeout provider fails honestly with 504
    client.app.dependency_overrides[get_ai_provider_dep] = (
        lambda: ControlledTestAIProvider(mode_behavior="timeout")
    )
    timeout_res = client.post(
        "/api/v1/simplify/requests",
        headers=auth_headers_a,
        json={"source_text": "Valid educational text for timeout testing.", "simplification_mode": "simple"},
    )
    assert timeout_res.status_code == 504
    assert timeout_res.json()["error_code"] == "AI_PROVIDER_TIMEOUT"

    # Invalid JSON provider fails honestly with 502
    client.app.dependency_overrides[get_ai_provider_dep] = (
        lambda: ControlledTestAIProvider(mode_behavior="invalid_json")
    )
    bad_json_res = client.post(
        "/api/v1/simplify/requests",
        headers=auth_headers_a,
        json={"source_text": "Valid educational text for invalid JSON test.", "simplification_mode": "simple"},
    )
    assert bad_json_res.status_code == 502
    assert bad_json_res.json()["error_code"] == "AI_INVALID_RESPONSE"
