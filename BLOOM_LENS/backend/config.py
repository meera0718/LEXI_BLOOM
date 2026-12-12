"""Configuration for BLOOM_LENS orchestration engine."""

from functools import lru_cache

from pydantic import Field
from pydantic_settings import BaseSettings, SettingsConfigDict


class LensSettings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
        populate_by_name=True,
    )

    max_source_chars: int = Field(default=120000, alias="BLOOM_LENS_MAX_SOURCE_CHARS")
    long_doc_threshold_chars: int = Field(
        default=12000, alias="BLOOM_LENS_LONG_DOC_THRESHOLD_CHARS"
    )
    chunk_char_limit: int = Field(default=8000, alias="BLOOM_LENS_CHUNK_CHAR_LIMIT")
    max_transformations_per_job: int = Field(
        default=18, alias="BLOOM_LENS_MAX_TRANSFORMATIONS"
    )
    max_vocab_extract: int = Field(default=5, alias="BLOOM_LENS_MAX_VOCAB_EXTRACT")


@lru_cache(maxsize=1)
def get_lens_settings() -> LensSettings:
    return LensSettings()


__all__ = ["LensSettings", "get_lens_settings"]
