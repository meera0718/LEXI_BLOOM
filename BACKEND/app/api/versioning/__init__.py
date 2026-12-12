"""API versioning mount point."""

from fastapi import APIRouter

from BACKEND.app.api.routes import api_router

v1_router = APIRouter(prefix="/api/v1")
v1_router.include_router(api_router)

__all__ = ["v1_router"]
