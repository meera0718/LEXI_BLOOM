"""Feature settings for BLOOM_CONNECT backend integration."""

from functools import lru_cache

from pydantic import Field
from pydantic_settings import BaseSettings, SettingsConfigDict


class ConnectSettings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
        populate_by_name=True,
    )

    extension_version: str = Field(default="0.1.0", alias="BLOOM_CONNECT_VERSION")
    min_chrome_version: str = Field(
        default="114", alias="BLOOM_CONNECT_MIN_CHROME_VERSION"
    )
    max_selection_chars: int = Field(
        default=12000, alias="BLOOM_CONNECT_MAX_SELECTION_CHARS"
    )
    max_page_chars: int = Field(default=24000, alias="BLOOM_CONNECT_MAX_PAGE_CHARS")
    refresh_token_expire_days: int = Field(
        default=7, alias="REFRESH_TOKEN_EXPIRE_DAYS"
    )
    default_web_app_url: str = Field(
        default="http://localhost:5173", alias="FRONTEND_URL"
    )


@lru_cache(maxsize=1)
def get_connect_settings() -> ConnectSettings:
    return ConnectSettings()


__all__ = ["ConnectSettings", "get_connect_settings"]
