"""Deterministic tests for GeminiAIProvider endpoint, payload, error diagnostics, and parsing."""

import json

import httpx
import pytest

from AI_ENGINE.error_handling import (
    AIProviderNotConfiguredError,
    AIProviderRateLimitError,
    AIProviderRequestError,
    AIProviderResponseError,
    AIProviderTimeoutError,
    AIProviderUnavailableError,
)
from AI_ENGINE.orchestration import AIOrchestrator
from AI_ENGINE.providers import GeminiAIProvider
from AI_ENGINE.types import AIRequest
from BLOOM_VISUAL.backend.types import StructuredDiagramAIOutput
from BLOOM_VISUAL.backend.validators import validate_diagram_structure
from BLOOM_VISUAL.backend.config import VisualSettings
from BLOOM_VISUAL.backend.exceptions import VisualizationStructureError


def _sample_diagram_json() -> str:
    return json.dumps(
        {
            "title": "Photosynthesis Mind Map",
            "nodes": [
                {
                    "node_identifier": "n1",
                    "node_type": "central",
                    "label": "Photosynthesis",
                    "description": "Core process (Page 1)",
                    "position_x": 0,
                    "position_y": 0,
                    "styling_metadata": {},
                },
                {
                    "node_identifier": "n2",
                    "node_type": "main_topic",
                    "label": "Chlorophyll",
                    "description": "Captures sunlight (Page 1)",
                    "position_x": 220,
                    "position_y": 0,
                    "styling_metadata": {},
                },
            ],
            "edges": [
                {
                    "edge_identifier": "e1",
                    "source_node_identifier": "n1",
                    "target_node_identifier": "n2",
                    "relationship_label": "uses",
                    "edge_type": "default",
                    "styling_metadata": {},
                }
            ],
            "layout_metadata": {"direction": "LR"},
            "warnings": [],
        }
    )


def test_gemini_endpoint_auth_payload_and_response_parsing() -> None:
    captured: dict[str, object] = {}

    def _handler(request: httpx.Request) -> httpx.Response:
        captured["method"] = request.method
        captured["url"] = str(request.url)
        captured["x_goog_api_key"] = request.headers.get("x-goog-api-key")
        captured["content_type"] = request.headers.get("content-type")
        captured["body"] = json.loads(request.content.decode("utf-8"))
        return httpx.Response(
            200,
            json={
                "candidates": [
                    {
                        "finishReason": "STOP",
                        "content": {
                            "parts": [
                                {"thought": True, "text": "internal reasoning ignored"},
                                {"text": _sample_diagram_json()},
                            ]
                        },
                    }
                ],
                "usageMetadata": {"promptTokenCount": 42, "candidatesTokenCount": 88},
            },
        )

    provider = GeminiAIProvider(
        api_key="AIzaFakeTestSecretToken9999999",
        model="models/gemini-3.5-flash-lite",
        base_url="https://generativelanguage.googleapis.com/v1beta/models/",
        transport=httpx.MockTransport(_handler),
    )
    resp = provider.generate(
        AIRequest(
            system_prompt="Return structured JSON diagram.",
            user_prompt="Unit 1 notes on photosynthesis.",
            temperature=0.2,
            max_output_tokens=2048,
            json_mode=True,
        )
    )

    assert captured["method"] == "POST"
    assert (
        captured["url"]
        == "https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent"
    )
    assert "AIzaFakeTestSecretToken9999999" not in str(captured["url"])
    assert captured["x_goog_api_key"] == "AIzaFakeTestSecretToken9999999"
    assert captured["content_type"] == "application/json"

    body = captured["body"]
    assert isinstance(body, dict)
    assert body["systemInstruction"] == {"parts": [{"text": "Return structured JSON diagram."}]}
    assert body["contents"] == [{"role": "user", "parts": [{"text": "Unit 1 notes on photosynthesis."}]}]
    assert body["generationConfig"]["responseMimeType"] == "application/json"
    assert body["generationConfig"]["maxOutputTokens"] == 2048

    assert resp.metadata.provider == "gemini"
    assert resp.metadata.model == "gemini-3.5-flash-lite"
    assert resp.metadata.prompt_tokens == 42
    assert resp.metadata.completion_tokens == 88
    assert resp.extra["thought_parts_ignored"] == 1
    assert "internal reasoning ignored" not in resp.raw_text

    parsed = StructuredDiagramAIOutput.model_validate_json(resp.raw_text)
    assert len(parsed.nodes) == 2
    validate_diagram_structure(nodes=parsed.nodes, edges=parsed.edges, settings=VisualSettings())


def test_gemini_http_error_diagnostics_and_secret_redaction() -> None:
    secret = "AIzaUltraSecretTokenDoNotLeak123456"
    req = AIRequest(system_prompt="sys", user_prompt="usr")

    # 400 Invalid Request Payload
    p_400 = GeminiAIProvider(
        api_key=secret,
        model="gemini-3.5-flash-lite",
        transport=httpx.MockTransport(
            lambda _r: httpx.Response(
                400,
                json={"error": {"code": 400, "status": "INVALID_ARGUMENT", "message": "Invalid generationConfig."}},
            )
        ),
    )
    with pytest.raises(AIProviderRequestError) as exc_400:
        p_400.generate(req)
    assert "HTTP 400" in str(exc_400.value)
    assert "Invalid generationConfig" in str(exc_400.value)
    assert secret not in str(exc_400.value)

    # 401 Invalid API Key
    p_401 = GeminiAIProvider(
        api_key=secret,
        model="gemini-3.5-flash-lite",
        transport=httpx.MockTransport(
            lambda _r: httpx.Response(
                401,
                json={"error": {"code": 401, "status": "UNAUTHENTICATED", "message": f"Invalid key {secret}"}},
            )
        ),
    )
    with pytest.raises(AIProviderNotConfiguredError) as exc_401:
        p_401.generate(req)
    assert "HTTP 401" in str(exc_401.value)
    assert secret not in str(exc_401.value)

    # 403 Permission Denied
    p_403 = GeminiAIProvider(
        api_key=secret,
        model="gemini-3.5-flash-lite",
        transport=httpx.MockTransport(
            lambda _r: httpx.Response(
                403,
                json={"error": {"code": 403, "status": "PERMISSION_DENIED", "message": "Generative Language API disabled."}},
            )
        ),
    )
    with pytest.raises(AIProviderNotConfiguredError) as exc_403:
        p_403.generate(req)
    assert "HTTP 403" in str(exc_403.value)
    assert secret not in str(exc_403.value)

    # 404 Model Not Found vs Endpoint Not Found
    p_404_model = GeminiAIProvider(
        api_key=secret,
        model="gemini-2.5-flash",
        transport=httpx.MockTransport(
            lambda _r: httpx.Response(
                404,
                json={
                    "error": {
                        "code": 404,
                        "status": "NOT_FOUND",
                        "message": "This model models/gemini-2.5-flash is no longer available to new users.",
                    }
                },
            )
        ),
    )
    with pytest.raises(AIProviderRequestError) as exc_404_model:
        p_404_model.generate(req)
    assert "gemini-2.5-flash" in str(exc_404_model.value)
    assert "no longer available" in str(exc_404_model.value)

    p_404_endpoint = GeminiAIProvider(
        api_key=secret,
        model="gemini-3.5-flash-lite",
        base_url="https://generativelanguage.googleapis.com/v99",
        transport=httpx.MockTransport(lambda _r: httpx.Response(404, text="Not Found")),
    )
    with pytest.raises(AIProviderRequestError) as exc_404_ep:
        p_404_endpoint.generate(req)
    assert "endpoint or API version" in str(exc_404_ep.value)

    # 429 Rate Limit vs Quota Exhausted
    p_429_quota = GeminiAIProvider(
        api_key=secret,
        model="gemini-3.5-flash-lite",
        transport=httpx.MockTransport(
            lambda _r: httpx.Response(
                429,
                json={"error": {"code": 429, "status": "RESOURCE_EXHAUSTED", "message": "You exceeded your current quota."}},
            )
        ),
    )
    with pytest.raises(AIProviderRateLimitError) as exc_429:
        p_429_quota.generate(req)
    assert "quota" in str(exc_429.value).lower()

    # 500 Server Error
    p_500 = GeminiAIProvider(
        api_key=secret,
        model="gemini-3.5-flash-lite",
        transport=httpx.MockTransport(
            lambda _r: httpx.Response(500, json={"error": {"code": 500, "message": "Internal error."}})
        ),
    )
    with pytest.raises(AIProviderUnavailableError):
        p_500.generate(req)

    # Timeout
    def _timeout(_r: httpx.Request) -> httpx.Response:
        raise httpx.ReadTimeout("timed out")

    p_to = GeminiAIProvider(
        api_key=secret,
        model="gemini-3.5-flash-lite",
        transport=httpx.MockTransport(_timeout),
    )
    with pytest.raises(AIProviderTimeoutError) as exc_to:
        p_to.generate(req)
    assert "timed out" in str(exc_to.value).lower()


def test_gemini_malformed_empty_and_invalid_structured_diagram_outputs() -> None:
    req = AIRequest(system_prompt="sys", user_prompt="usr")

    # Malformed non-JSON HTTP response
    p_bad_json = GeminiAIProvider(
        api_key="test-key",
        model="gemini-3.5-flash-lite",
        transport=httpx.MockTransport(lambda _r: httpx.Response(200, content=b"not-json")),
    )
    with pytest.raises(AIProviderResponseError):
        p_bad_json.generate(req)

    # Missing generated text (safety block / empty parts)
    p_empty_text = GeminiAIProvider(
        api_key="test-key",
        model="gemini-3.5-flash-lite",
        transport=httpx.MockTransport(
            lambda _r: httpx.Response(
                200,
                json={"candidates": [{"finishReason": "SAFETY", "content": {"parts": []}}]},
            )
        ),
    )
    with pytest.raises(AIProviderResponseError) as exc_empty:
        p_empty_text.generate(req)
    assert "SAFETY" in str(exc_empty.value)

    # Invalid structured diagram output (dangling edge / invalid JSON from model)
    p_bad_schema = GeminiAIProvider(
        api_key="test-key",
        model="gemini-3.5-flash-lite",
        transport=httpx.MockTransport(
            lambda _r: httpx.Response(
                200,
                json={"candidates": [{"content": {"parts": [{"text": "{not valid json}"}]}}]},
            )
        ),
    )
    orch = AIOrchestrator(provider=p_bad_schema)
    with pytest.raises(AIProviderResponseError):
        orch.run_structured(request=req, schema=StructuredDiagramAIOutput)

    # Valid JSON that breaks diagram edge integrity
    bad_graph = {
        "title": "Broken Graph",
        "nodes": [
            {
                "node_identifier": "n1",
                "node_type": "central",
                "label": "Topic",
                "position_x": 0,
                "position_y": 0,
            }
        ],
        "edges": [
            {
                "edge_identifier": "e1",
                "source_node_identifier": "n1",
                "target_node_identifier": "missing-node",
                "relationship_label": "links",
            }
        ],
        "layout_metadata": {},
        "warnings": [],
    }
    p_bad_graph = GeminiAIProvider(
        api_key="test-key",
        model="gemini-3.5-flash-lite",
        transport=httpx.MockTransport(
            lambda _r: httpx.Response(
                200,
                json={"candidates": [{"content": {"parts": [{"text": json.dumps(bad_graph)}]}}]},
            )
        ),
    )
    parsed, _ = AIOrchestrator(provider=p_bad_graph).run_structured(
        request=req,
        schema=StructuredDiagramAIOutput,
    )
    with pytest.raises(VisualizationStructureError):
        validate_diagram_structure(nodes=parsed.nodes, edges=parsed.edges, settings=VisualSettings())
