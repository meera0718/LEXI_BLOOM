"""Central configuration for AI_ENGINE providers, timeouts, and token limits."""

from functools import lru_cache

from pydantic import Field
from pydantic_settings import BaseSettings, SettingsConfigDict


class AISettings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
        populate_by_name=True,
    )

    ai_provider: str = Field(default="", alias="AI_PROVIDER")
    ai_model_default: str = Field(default="", alias="AI_MODEL_DEFAULT")
    ai_api_key: str = Field(default="", alias="AI_API_KEY")
    ai_base_url: str = Field(default="", alias="AI_BASE_URL")
    ai_request_timeout_seconds: int = Field(
        default=60, alias="AI_REQUEST_TIMEOUT_SECONDS"
    )
    ai_max_input_chars: int = Field(default=15000, alias="AI_MAX_INPUT_CHARS")
    ai_max_output_tokens: int = Field(default=2048, alias="AI_MAX_OUTPUT_TOKENS")
    ai_max_retries: int = Field(default=2, alias="AI_MAX_RETRIES")


@lru_cache(maxsize=1)
def get_ai_settings() -> AISettings:
    return AISettings()


__all__ = ["AISettings", "get_ai_settings"]
