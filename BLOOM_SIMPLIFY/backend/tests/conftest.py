"""Shared pytest fixtures for BLOOM_SIMPLIFY backend test suites."""

from collections.abc import Generator
import json
import os
from pathlib import Path
from uuid import uuid4

os.environ.setdefault("APP_ENV", "test")
os.environ.setdefault("AUTH_SECRET_KEY", "test-only-signing-secret-key-minimum-32-bytes")

from fastapi.testclient import TestClient
import pytest
from sqlalchemy import event
from sqlalchemy.orm import Session, sessionmaker

from AI_ENGINE.error_handling import AIProviderTimeoutError, AIProviderUnavailableError
from AI_ENGINE.providers import BaseAIProvider
from AI_ENGINE.types import AIProviderMetadata, AIRequest, AIResponse
from BACKEND.app.authentication import create_access_token, hash_password
from BACKEND.app.core.config import get_settings
from BACKEND.app.core.database import Base, build_engine
from BACKEND.app.dependencies import get_db
from BACKEND.app.main import create_app
from BACKEND.app.middleware import upload_rate_limiter
from BACKEND.app.models import User
import BLOOM_READER.backend.models  # noqa: F401
import BLOOM_SIMPLIFY.backend.models  # noqa: F401
from BLOOM_SIMPLIFY.backend.dependencies import (
    get_ai_provider_dep,
    get_simplify_db_session_factory,
)


class ControlledTestAIProvider(BaseAIProvider):
    """Deterministic AI provider test double for unit and API integration tests."""

    provider_name = "controlled-test-ai"

    def __init__(
        self,
        *,
        mode_behavior: str = "valid",
        custom_payload: dict | None = None,
    ) -> None:
        self._mode_behavior = mode_behavior
        self._custom_payload = custom_payload

    def is_configured(self) -> bool:
        return self._mode_behavior != "unconfigured"

    def generate(self, request: AIRequest) -> AIResponse:
        if self._mode_behavior == "timeout":
            raise AIProviderTimeoutError("Simulated AI provider timeout.")
        if self._mode_behavior == "unavailable":
            raise AIProviderUnavailableError("Simulated AI provider outage.")
        if self._mode_behavior == "invalid_json":
            return AIResponse(
                raw_text="Not valid JSON at all",
                metadata=AIProviderMetadata(
                    provider=self.provider_name, model="test-model", latency_ms=10.0
                ),
            )

        payload = self._custom_payload or {
            "simplified_text": (
                "Plants use sunlight, water, and carbon dioxide to make food and oxygen. "
                "This process happens in chloroplasts and releases 6 oxygen molecules."
            ),
            "key_concepts": ["Photosynthesis", "Chloroplasts", "Oxygen production"],
            "difficult_terms": [
                {
                    "word": "chloroplast",
                    "simple_definition": "A tiny green part inside plant cells.",
                    "contextual_meaning": "The part of a leaf cell where sunlight turns into food.",
                    "example_sentence": "Light enters the chloroplast during the day.",
                }
            ],
            "explanation_notes": [
                {
                    "concept": "Photosynthesis",
                    "explanation": "It is how green plants turn light energy into sugar.",
                }
            ],
            "warnings": [],
        }
        return AIResponse(
            raw_text=json.dumps(payload),
            metadata=AIProviderMetadata(
                provider=self.provider_name,
                model="test-simplify-model",
                latency_ms=42.5,
                prompt_tokens=120,
                completion_tokens=85,
            ),
        )


@pytest.fixture()
def db_session_factory(tmp_path: Path) -> Generator[sessionmaker[Session], None, None]:
    db_file = tmp_path / "test_bloom_simplify.db"
    engine = build_engine(f"sqlite:///{db_file}")

    @event.listens_for(engine, "connect")
    def _enable_sqlite_fks(dbapi_conn, _conn_record):
        cursor = dbapi_conn.cursor()
        cursor.execute("PRAGMA foreign_keys=ON")
        cursor.close()

    Base.metadata.create_all(bind=engine)
    factory = sessionmaker(
        bind=engine,
        autocommit=False,
        autoflush=False,
        expire_on_commit=False,
    )
    try:
        yield factory
    finally:
        engine.dispose()


@pytest.fixture()
def db_session(db_session_factory: sessionmaker[Session]) -> Generator[Session, None, None]:
    session = db_session_factory()
    try:
        yield session
    finally:
        session.close()


@pytest.fixture()
def user_a(db_session: Session) -> User:
    user = User(
        id=uuid4(),
        email=f"simplify_a_{uuid4().hex[:8]}@lexibloom.test",
        password_hash=hash_password("StrongStudentPass123!"),
        is_active=True,
    )
    db_session.add(user)
    db_session.commit()
    db_session.refresh(user)
    return user


@pytest.fixture()
def user_b(db_session: Session) -> User:
    user = User(
        id=uuid4(),
        email=f"simplify_b_{uuid4().hex[:8]}@lexibloom.test",
        password_hash=hash_password("StrongStudentPass123!"),
        is_active=True,
    )
    db_session.add(user)
    db_session.commit()
    db_session.refresh(user)
    return user


@pytest.fixture()
def auth_headers_a(user_a: User) -> dict[str, str]:
    get_settings.cache_clear()
    token = create_access_token(user_id=user_a.id, email=user_a.email)
    return {"Authorization": f"Bearer {token}"}


@pytest.fixture()
def auth_headers_b(user_b: User) -> dict[str, str]:
    get_settings.cache_clear()
    token = create_access_token(user_id=user_b.id, email=user_b.email)
    return {"Authorization": f"Bearer {token}"}


@pytest.fixture()
def controlled_ai() -> ControlledTestAIProvider:
    return ControlledTestAIProvider()


@pytest.fixture()
def client(
    db_session: Session,
    db_session_factory: sessionmaker[Session],
    controlled_ai: ControlledTestAIProvider,
) -> Generator[TestClient, None, None]:
    upload_rate_limiter.reset()
    app = create_app()

    def _override_db():
        yield db_session

    app.dependency_overrides[get_db] = _override_db
    app.dependency_overrides[get_simplify_db_session_factory] = lambda: db_session_factory
    app.dependency_overrides[get_ai_provider_dep] = lambda: controlled_ai

    with TestClient(app) as tc:
        yield tc
