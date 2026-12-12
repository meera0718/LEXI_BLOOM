"""Configuration for BLOOM_SIMPLIFY backend."""

from functools import lru_cache

from pydantic import Field
from pydantic_settings import BaseSettings, SettingsConfigDict


class SimplifySettings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
        populate_by_name=True,
    )

    min_input_chars: int = Field(default=3, alias="BLOOM_SIMPLIFY_MIN_INPUT_CHARS")
    max_input_chars: int = Field(default=12000, alias="BLOOM_SIMPLIFY_MAX_INPUT_CHARS")
    default_mode: str = Field(default="simple", alias="BLOOM_SIMPLIFY_DEFAULT_MODE")


@lru_cache(maxsize=1)
def get_simplify_settings() -> SimplifySettings:
    return SimplifySettings()


__all__ = ["SimplifySettings", "get_simplify_settings"]
