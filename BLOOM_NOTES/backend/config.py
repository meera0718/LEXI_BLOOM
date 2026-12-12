"""Configuration for BLOOM_NOTES backend."""

from functools import lru_cache

from pydantic import Field
from pydantic_settings import BaseSettings, SettingsConfigDict


class NotesSettings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
        populate_by_name=True,
    )

    max_title_chars: int = Field(default=255, alias="BLOOM_NOTES_MAX_TITLE_CHARS")
    max_content_chars: int = Field(default=120000, alias="BLOOM_NOTES_MAX_CONTENT_CHARS")
    max_ai_input_chars: int = Field(default=18000, alias="BLOOM_NOTES_MAX_AI_INPUT_CHARS")


@lru_cache(maxsize=1)
def get_notes_settings() -> NotesSettings:
    return NotesSettings()


__all__ = ["NotesSettings", "get_notes_settings"]
