"""BLOOM_READER API router assembly and central health probe registration."""

from fastapi import APIRouter

from BACKEND.app.core.health import health_registry
from BLOOM_READER.backend.config import get_reader_settings
from BLOOM_READER.backend.routes.document_routes import router as document_router
from BLOOM_READER.backend.routes.extraction_routes import router as extraction_router
from BLOOM_READER.backend.routes.preference_routes import router as preference_router
from BLOOM_READER.backend.routes.reading_routes import router as reading_router
from BLOOM_READER.backend.services.ocr_service import OCRService
from SHARED.api_contracts import FeatureHealthReport

router = APIRouter(tags=["BLOOM READER"])
router.include_router(document_router)
router.include_router(extraction_router)
router.include_router(reading_router)
router.include_router(preference_router)


def check_reader_health() -> FeatureHealthReport:
    settings = get_reader_settings()
    ocr = OCRService(settings=settings)
    ocr_ready = ocr.is_available()
    langs = sorted(ocr.available_languages()) if ocr_ready else []
    return FeatureHealthReport(
        name="bloom_reader",
        status="healthy" if ocr_ready else "degraded",
        details={
            "ocr_engine": ocr.engine_name,
            "ocr_available": ocr_ready,
            "tesseract_cmd_configured": bool(settings.tesseract_cmd.strip()),
            "english_lang_available": "eng" in langs,
        },
    )


def register_reader_health() -> None:
    health_registry.register("bloom_reader", check_reader_health)


__all__ = ["check_reader_health", "register_reader_health", "router"]
