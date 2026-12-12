"""LEXI BLOOM — Central FastAPI Application Factory."""

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from BACKEND.app.api.routes import register_feature_health_probes
from BACKEND.app.api.versioning import v1_router
from BACKEND.app.core.config import get_settings
from BACKEND.app.core.health import health_registry
from BACKEND.app.core.logging import configure_logging
from BACKEND.app.middleware import CorrelationIdMiddleware, register_exception_handlers


def create_app() -> FastAPI:
    settings = get_settings()
    configure_logging(settings.log_level)

    app = FastAPI(
        title="LEXI BLOOM API",
        version="0.1.0",
        description=(
            "Central FastAPI application for the LEXI BLOOM dyslexia-friendly "
            "AI learning ecosystem."
        ),
        openapi_url=f"{settings.api_prefix}/openapi.json",
        docs_url=f"{settings.api_prefix}/docs",
        redoc_url=f"{settings.api_prefix}/redoc",
    )

    app.add_middleware(CorrelationIdMiddleware)
    app.add_middleware(
        CORSMiddleware,
        allow_origins=settings.cors_origins_list,
        allow_origin_regex=settings.cors_origin_regex,
        allow_credentials=True,
        allow_methods=["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
        allow_headers=["Authorization", "Content-Type", "X-Correlation-ID"],
    )

    register_exception_handlers(app)
    register_feature_health_probes()

    @app.get("/health", tags=["Health"], summary="Central application health check")
    def health_check() -> dict[str, object]:
        features = {
            name: report.model_dump()
            for name, report in health_registry.run_all().items()
        }
        return {
            "status": "ok",
            "environment": settings.app_env,
            "features": features,
        }

    app.include_router(v1_router)
    return app


app = create_app()

__all__ = ["app", "create_app"]
