"""Configuration for BLOOM_WORDS backend."""

from functools import lru_cache

from pydantic import Field
from pydantic_settings import BaseSettings, SettingsConfigDict


class WordsSettings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
        populate_by_name=True,
    )

    max_word_chars: int = Field(default=120, alias="BLOOM_WORDS_MAX_WORD_CHARS")
    max_context_chars: int = Field(default=2000, alias="BLOOM_WORDS_MAX_CONTEXT_CHARS")
    max_flashcard_deck_size: int = Field(default=50, alias="BLOOM_WORDS_MAX_DECK_SIZE")


@lru_cache(maxsize=1)
def get_words_settings() -> WordsSettings:
    return WordsSettings()


__all__ = ["WordsSettings", "get_words_settings"]
