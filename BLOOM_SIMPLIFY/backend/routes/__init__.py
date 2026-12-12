"""BLOOM_SIMPLIFY API router assembly and central health probe registration."""

from fastapi import APIRouter

from AI_ENGINE.adapters import create_ai_provider
from AI_ENGINE.configuration import get_ai_settings
from BACKEND.app.core.health import health_registry
from BLOOM_SIMPLIFY.backend.routes.history_routes import router as history_router
from BLOOM_SIMPLIFY.backend.routes.preference_routes import router as preference_router
from BLOOM_SIMPLIFY.backend.routes.simplify_routes import router as simplify_router
from SHARED.api_contracts import FeatureHealthReport

router = APIRouter(tags=["BLOOM SIMPLIFY"])
router.include_router(simplify_router)
router.include_router(history_router)
router.include_router(preference_router)


def check_simplify_health() -> FeatureHealthReport:
    ai_settings = get_ai_settings()
    provider = create_ai_provider(ai_settings)
    configured = provider.is_configured()
    return FeatureHealthReport(
        name="bloom_simplify",
        status="healthy" if configured else "degraded",
        details={
            "ai_provider": provider.provider_name,
            "ai_configured": configured,
        },
    )


def register_simplify_health() -> None:
    health_registry.register("bloom_simplify", check_simplify_health)


__all__ = ["check_simplify_health", "register_simplify_health", "router"]
