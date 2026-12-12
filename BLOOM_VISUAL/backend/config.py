"""Configuration for BLOOM_VISUAL backend."""

from functools import lru_cache

from pydantic import Field
from pydantic_settings import BaseSettings, SettingsConfigDict


class VisualSettings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
        populate_by_name=True,
    )

    min_input_chars: int = Field(default=5, alias="BLOOM_VISUAL_MIN_INPUT_CHARS")
    max_input_chars: int = Field(default=15000, alias="BLOOM_VISUAL_MAX_INPUT_CHARS")
    max_nodes: int = Field(default=60, alias="BLOOM_VISUAL_MAX_NODES")
    max_edges: int = Field(default=120, alias="BLOOM_VISUAL_MAX_EDGES")


@lru_cache(maxsize=1)
def get_visual_settings() -> VisualSettings:
    return VisualSettings()


__all__ = ["VisualSettings", "get_visual_settings"]
