"""FastAPI dependency providers for BLOOM_CONNECT."""

from fastapi import Depends
from sqlalchemy.orm import Session, sessionmaker

from BACKEND.app.dependencies import (
    AuthenticatedUser,
    get_current_user,
    get_db,
    get_storage_adapter,
    rate_limit_by_ip,
)
from BLOOM_CONNECT.backend.config import ConnectSettings, get_connect_settings
from BLOOM_CONNECT.backend.services import (
    ConnectAuthService,
    ConnectIntegrationService,
    ConnectPreferenceService,
)
from BLOOM_READER.backend.dependencies import get_db_session_factory
from FILE_STORAGE.storage_adapters import StorageAdapter


def get_connect_auth_service(
    db: Session = Depends(get_db),
    settings: ConnectSettings = Depends(get_connect_settings),
) -> ConnectAuthService:
    return ConnectAuthService(db=db, settings=settings)


def get_connect_preference_service(
    db: Session = Depends(get_db),
    settings: ConnectSettings = Depends(get_connect_settings),
) -> ConnectPreferenceService:
    return ConnectPreferenceService(db=db, settings=settings)


def get_connect_integration_service(
    db: Session = Depends(get_db),
    settings: ConnectSettings = Depends(get_connect_settings),
    storage: StorageAdapter = Depends(get_storage_adapter),
    session_factory: sessionmaker[Session] = Depends(get_db_session_factory),
) -> ConnectIntegrationService:
    return ConnectIntegrationService(
        db=db,
        settings=settings,
        storage=storage,
        session_factory=session_factory,
    )


__all__ = [
    "AuthenticatedUser",
    "get_connect_auth_service",
    "get_connect_integration_service",
    "get_connect_preference_service",
    "get_current_user",
    "rate_limit_by_ip",
]
