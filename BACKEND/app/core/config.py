"""Central runtime settings loaded from environment variables."""

from functools import lru_cache
from pathlib import Path
import re

from pydantic import Field
from pydantic_settings import BaseSettings, SettingsConfigDict

_EXTENSION_ID_RE = re.compile(r"^[a-p]{32}$")


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
        populate_by_name=True,
    )

    app_name: str = Field(default="LEXI_BLOOM", alias="APP_NAME")
    app_env: str = Field(default="development", alias="APP_ENV")
    debug: bool = Field(default=False, alias="DEBUG")
    log_level: str = Field(default="INFO", alias="LOG_LEVEL")
    log_format: str = Field(default="json", alias="LOG_FORMAT")

    backend_host: str = Field(default="0.0.0.0", alias="BACKEND_HOST")
    backend_port: int = Field(default=8000, alias="BACKEND_PORT")
    api_prefix: str = Field(default="/api/v1", alias="API_PREFIX")

    frontend_url: str = Field(default="http://localhost:5173", alias="FRONTEND_URL")
    cors_allowed_origins: str = Field(
        default="http://localhost:5173", alias="CORS_ALLOWED_ORIGINS"
    )
    cors_allowed_extension_ids: str = Field(
        default="", alias="CORS_ALLOWED_EXTENSION_IDS"
    )
    allow_dev_chrome_extension_origin: bool = Field(
        default=True, alias="ALLOW_DEV_CHROME_EXTENSION_ORIGIN"
    )

    database_url: str = Field(
        default="postgresql+psycopg://lexi_bloom_user:REPLACE_WITH_SECURE_LOCAL_DB_PASSWORD@localhost:5432/lexi_bloom_dev",
        alias="DATABASE_URL",
    )

    auth_secret_key: str = Field(
        default="REPLACE_WITH_LONG_RANDOM_SECRET_KEY", alias="AUTH_SECRET_KEY"
    )
    auth_token_algorithm: str = Field(default="HS256", alias="AUTH_TOKEN_ALGORITHM")
    access_token_expire_minutes: int = Field(
        default=30, alias="ACCESS_TOKEN_EXPIRE_MINUTES"
    )

    argon2_time_cost: int = Field(default=3, alias="ARGON2_TIME_COST")
    argon2_memory_cost: int = Field(default=65536, alias="ARGON2_MEMORY_COST")
    argon2_parallelism: int = Field(default=4, alias="ARGON2_PARALLELISM")

    redis_enabled: bool = Field(default=False, alias="REDIS_ENABLED")
    redis_url: str = Field(default="redis://localhost:6379/0", alias="REDIS_URL")

    storage_backend: str = Field(default="local", alias="STORAGE_BACKEND")
    local_storage_root: str = Field(
        default=str(Path(__file__).resolve().parents[3] / "FILE_STORAGE"),
        alias="LOCAL_STORAGE_ROOT",
    )
    s3_endpoint_url: str = Field(default="", alias="S3_ENDPOINT_URL")
    s3_bucket_name: str = Field(default="", alias="S3_BUCKET_NAME")
    s3_access_key_id: str = Field(default="", alias="S3_ACCESS_KEY_ID")
    s3_secret_access_key: str = Field(default="", alias="S3_SECRET_ACCESS_KEY")
    s3_region: str = Field(default="us-east-1", alias="S3_REGION")

    @property
    def cors_origins_list(self) -> list[str]:
        origins = [
            o.strip().rstrip("/")
            for o in self.cors_allowed_origins.split(",")
            if o.strip() and o.strip() != "*"
        ]
        for raw_id in self.cors_allowed_extension_ids.split(","):
            ext_id = raw_id.strip().lower()
            if _EXTENSION_ID_RE.match(ext_id):
                origins.append(f"chrome-extension://{ext_id}")
        return origins

    @property
    def cors_origin_regex(self) -> str | None:
        """
        Permit unpacked Chrome extension IDs strictly in development/test when enabled.

        Never enables wildcard HTTP origins and never weakens JWT/Bearer enforcement.
        """
        if (
            self.allow_dev_chrome_extension_origin
            and self.app_env in {"development", "test"}
        ):
            return r"^chrome-extension://[a-p]{32}$"
        return None


@lru_cache(maxsize=1)
def get_settings() -> Settings:
    return Settings()


__all__ = ["Settings", "get_settings"]
