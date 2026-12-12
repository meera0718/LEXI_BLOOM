"""Configuration and validation bounds for BLOOM_VOICE."""

from functools import lru_cache

from pydantic import Field
from pydantic_settings import BaseSettings, SettingsConfigDict


class VoiceSettings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
        populate_by_name=True,
    )

    default_language: str = Field(default="en-US", alias="BLOOM_VOICE_DEFAULT_LANGUAGE")
    default_speech_rate: float = Field(default=1.0, alias="BLOOM_VOICE_DEFAULT_RATE")
    default_pitch: float = Field(default=1.0, alias="BLOOM_VOICE_DEFAULT_PITCH")
    default_volume: float = Field(default=1.0, alias="BLOOM_VOICE_DEFAULT_VOLUME")
    max_session_sentences: int = Field(default=5000, alias="BLOOM_VOICE_MAX_SENTENCES")


@lru_cache(maxsize=1)
def get_voice_settings() -> VoiceSettings:
    return VoiceSettings()


__all__ = ["VoiceSettings", "get_voice_settings"]
