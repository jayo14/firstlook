from functools import lru_cache
from pathlib import Path
from typing import Literal, Self
from urllib.parse import urlsplit

from pydantic import Field, SecretStr, field_validator, model_validator
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    """Runtime configuration. Unsafe combinations fail at startup, not at request time."""

    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    environment: Literal["development", "test", "production"] = "development"
    database_url: str
    redis_url: str
    web_origin: str = "http://localhost:3000"

    # Shared with the Next.js proxy. Only requests that carry it may state a client IP.
    proxy_secret: SecretStr = SecretStr("")

    # Seals the AI keys people save. `version:base64`, separated by commas. The highest version is used for new keys.
    key_encryption_keys: SecretStr = SecretStr("")
    # Sends AI requests to a stand-in server while testing. Refused in production.
    ai_test_url: str = ""

    session_days: int = Field(default=30, ge=1, le=90)
    login_token_minutes: int = Field(default=15, ge=5, le=60)

    email_backend: Literal["console", "resend", "smtp"] = "console"
    email_from: str = "FirstLook <login@localhost>"
    resend_api_key: SecretStr = SecretStr("")
    smtp_host: str = ""
    smtp_port: int = 587
    smtp_username: str = ""
    smtp_password: SecretStr = SecretStr("")
    smtp_starttls: bool = True

    storage_backend: Literal["local", "s3"] = "local"
    media_root: Path = Path("var/media")
    # Where the data reader keeps its network extension. The container image fills it at build time.
    duckdb_extension_dir: Path | None = None
    s3_bucket: str = ""
    s3_endpoint_url: str = ""
    s3_region: str = "auto"
    s3_access_key_id: str = ""
    s3_secret_access_key: SecretStr = SecretStr("")

    @field_validator("database_url")
    @classmethod
    def use_psycopg(cls, value: str) -> str:
        scheme, separator, rest = value.partition("://")
        if not separator or scheme.split("+")[0] not in {"postgres", "postgresql"}:
            raise ValueError("DATABASE_URL must be a PostgreSQL URL")
        return f"postgresql+psycopg://{rest}"

    @field_validator("key_encryption_keys")
    @classmethod
    def check_master_keys(cls, value: SecretStr) -> SecretStr:
        from app.core.secrets import parse_master_keys

        parse_master_keys(value.get_secret_value())
        return value

    @field_validator("web_origin")
    @classmethod
    def normalise_origin(cls, value: str) -> str:
        parts = urlsplit(value)
        if parts.scheme not in {"http", "https"} or not parts.netloc:
            raise ValueError("WEB_ORIGIN must be an absolute http(s) origin")
        return f"{parts.scheme}://{parts.netloc}"

    @model_validator(mode="after")
    def check_backends(self) -> Self:
        if self.email_backend == "resend" and not self.resend_api_key.get_secret_value():
            raise ValueError("RESEND_API_KEY is required when EMAIL_BACKEND=resend")
        if self.email_backend == "smtp" and not self.smtp_host:
            raise ValueError("SMTP_HOST is required when EMAIL_BACKEND=smtp")
        if self.storage_backend == "s3" and not (
            self.s3_bucket and self.s3_access_key_id and self.s3_secret_access_key.get_secret_value()
        ):
            raise ValueError("S3 bucket and credentials are required when STORAGE_BACKEND=s3")
        if self.is_production:
            if not self.web_origin.startswith("https://"):
                raise ValueError("WEB_ORIGIN must use https in production")
            if self.email_backend == "console":
                raise ValueError("EMAIL_BACKEND=console prints login links and is not allowed in production")
            if len(self.proxy_secret.get_secret_value()) < 32:
                raise ValueError("PROXY_SECRET must have at least 32 characters in production")
            if not self.key_encryption_keys.get_secret_value():
                raise ValueError("KEY_ENCRYPTION_KEYS is required in production")
            if self.ai_test_url:
                raise ValueError("AI_TEST_URL is only for testing")
        return self

    @property
    def is_production(self) -> bool:
        return self.environment == "production"

    @property
    def session_cookie(self) -> str:
        # The __Host- prefix pins the cookie to this host, but browsers require https for it.
        return "__Host-firstlook" if self.is_production else "firstlook_session"


@lru_cache
def get_settings() -> Settings:
    return Settings()
