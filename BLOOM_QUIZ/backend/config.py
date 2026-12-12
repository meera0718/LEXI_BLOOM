"""Configuration for BLOOM_QUIZ backend."""

from functools import lru_cache

from pydantic import Field
from pydantic_settings import BaseSettings, SettingsConfigDict


class QuizSettings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
        populate_by_name=True,
    )

    min_input_chars: int = Field(default=15, alias="BLOOM_QUIZ_MIN_INPUT_CHARS")
    max_input_chars: int = Field(default=18000, alias="BLOOM_QUIZ_MAX_INPUT_CHARS")
    min_question_count: int = Field(default=1, alias="BLOOM_QUIZ_MIN_QUESTIONS")
    max_question_count: int = Field(default=20, alias="BLOOM_QUIZ_MAX_QUESTIONS")


@lru_cache(maxsize=1)
def get_quiz_settings() -> QuizSettings:
    return QuizSettings()


__all__ = ["QuizSettings", "get_quiz_settings"]
