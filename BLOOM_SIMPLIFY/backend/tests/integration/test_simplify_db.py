"""Database integration tests for BLOOM_SIMPLIFY jobs, results, preferences, and ownership."""

from uuid import uuid4

import pytest

from BLOOM_SIMPLIFY.backend.exceptions import (
    SimplificationAccessDenied,
    SimplificationNotFound,
)
from BLOOM_SIMPLIFY.backend.schemas import SimplificationCreateRequest
from BLOOM_SIMPLIFY.backend.services import (
    SimplificationService,
    SimplifyHistoryService,
    SimplifyPreferenceService,
)
from BLOOM_SIMPLIFY.backend.tests.conftest import ControlledTestAIProvider
from BLOOM_SIMPLIFY.backend.types import SimplificationMode


def test_simplification_persistence_history_regeneration_and_ownership(
    db_session, db_session_factory, user_a, user_b
):
    pref_svc = SimplifyPreferenceService(db_session)
    prefs = pref_svc.get_preferences(user_id=user_a.id)
    assert prefs.default_simplification_mode == "simple"

    ai = ControlledTestAIProvider()
    svc = SimplificationService(
        db=db_session,
        session_factory=db_session_factory,
        ai_provider=ai,
    )
    source = (
        "Photosynthesis is the biochemical process by which green plants use 6 "
        "molecules of carbon dioxide and sunlight inside chloroplasts."
    )
    job, result = svc.submit_request(
        user_id=user_a.id,
        payload=SimplificationCreateRequest(
            source_text=source,
            simplification_mode=SimplificationMode.BALANCED,
        ),
    )
    assert job.status == "completed"
    assert result is not None
    assert result.original_text == source
    assert result.simplification_mode == "balanced"

    # Regenerate in VERY_SIMPLE mode while preserving original text
    regen_job, regen_result = svc.regenerate_result(
        result_id=result.id,
        user_id=user_a.id,
        mode_override=SimplificationMode.VERY_SIMPLE,
    )
    assert regen_job.status == "completed"
    assert regen_result.id != result.id
    assert regen_result.original_text == source
    assert regen_result.simplification_mode == "very_simple"

    history_svc = SimplifyHistoryService(db_session)
    items, total = history_svc.list_history(user_id=user_a.id)
    assert total == 2
    assert len(items) == 2

    # User B cannot access or delete User A's simplification result
    with pytest.raises(SimplificationAccessDenied):
        history_svc.get_result(result_id=result.id, user_id=user_b.id)

    with pytest.raises(SimplificationAccessDenied):
        history_svc.delete_result(result_id=result.id, user_id=user_b.id)

    history_svc.delete_result(result_id=result.id, user_id=user_a.id)
    with pytest.raises(SimplificationNotFound):
        history_svc.get_result(result_id=result.id, user_id=user_a.id)

    # Non-existent ID raises NotFound
    with pytest.raises(SimplificationNotFound):
        history_svc.get_result(result_id=uuid4(), user_id=user_a.id)
