"""Application configuration loaded from backend/.env."""

import os
from pathlib import Path
from urllib.parse import quote

from dotenv import load_dotenv

BACKEND_DIR = Path(__file__).resolve().parents[1]
load_dotenv(BACKEND_DIR / ".env")


def get_env(name: str, default: str = "") -> str:
    return os.getenv(name, default).strip()


def allowed_origins() -> list[str]:
    return [origin.strip() for origin in get_env(
        "ALLOWED_ORIGINS", "http://localhost:3000,http://127.0.0.1:3000"
    ).split(",") if origin.strip()]


def database_url() -> str:
    """Load DATABASE_URL and percent-encode reserved characters in its password."""
    value = get_env("DATABASE_URL")
    if value.startswith("postgresql://"):
        value = value.replace("postgresql://", "postgresql+psycopg://", 1)
    if "://" not in value or "@" not in value:
        return value
    scheme, rest = value.split("://", 1)
    authority, endpoint = rest.rsplit("@", 1)
    if ":" not in authority:
        return value
    username, password = authority.split(":", 1)
    password = quote(password, safe="%")
    return f"{scheme}://{username}:{password}@{endpoint}"
