from functools import lru_cache
from typing import List
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
    )

    APP_ENV: str = "development"
    APP_NAME: str = "ResQ-Nova Emergency Response API"
    APP_VERSION: str = "1.0.0-prototype"
    DEBUG: bool = True
    DEMO_MODE: bool = True
    DEMO_AUTH_ENABLED: bool = True
    CORS_ORIGINS: str = "http://localhost:5173,http://127.0.0.1:5173,http://localhost:3000,http://localhost:8080"

    DATABASE_URL: str = "sqlite:///./resq_nova.db"

    JWT_SECRET_KEY: str = "resq-nova-dev-jwt-secret-change-in-production-2027"
    JWT_ALGORITHM: str = "HS256"
    JWT_ACCESS_TOKEN_EXPIRE_MINUTES: int = 120
    JWT_REFRESH_TOKEN_EXPIRE_DAYS: int = 7
    ALERT_SIGNING_SECRET: str = "resq-nova-dev-hmac-secret-change-in-production-2027"

    MQTT_ENABLED: bool = False
    MQTT_BROKER_HOST: str = "localhost"
    MQTT_BROKER_PORT: int = 1883
    MQTT_TOPIC_PREFIX: str = "resqnova"

    OSRM_BASE_URL: str = "https://router.project-osrm.org"
    ENABLE_EXTERNAL_OSRM: bool = False

    ENABLE_MOCK_SMS_GATEWAY: bool = True
    ALLOW_REAL_EMERGENCY_DISPATCH: bool = False

    MAX_RELAY_HOPS: int = 5
    RELAY_TTL_SECONDS: int = 3600
    RATE_LIMIT_REQUESTS_PER_MINUTE: int = 240

    @property
    def cors_origins_list(self) -> List[str]:
        return [o.strip() for o in self.CORS_ORIGINS.split(",") if o.strip()]

    @property
    def is_production(self) -> bool:
        return self.APP_ENV.lower() == "production"

    @property
    def effective_demo_auth_enabled(self) -> bool:
        return self.DEMO_AUTH_ENABLED and not self.is_production


@lru_cache
def get_settings() -> Settings:
    return Settings()


settings = get_settings()
