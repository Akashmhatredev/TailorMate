import os

from dotenv import load_dotenv

load_dotenv()


def database_url(url):
    """Hosted Postgres hands out postgres:// URLs; SQLAlchemy needs the driver named."""
    for prefix in ("postgres://", "postgresql://"):
        if url.startswith(prefix):
            return "postgresql+psycopg://" + url[len(prefix):]
    return url


class Config:
    SECRET_KEY = os.environ.get("SECRET_KEY")
    SQLALCHEMY_DATABASE_URI = database_url(
        os.environ.get("DATABASE_URL", "postgresql://localhost/tailormate")
    )
    ALLOW_REGISTRATION = os.environ.get("ALLOW_REGISTRATION", "true").lower() != "false"
    CORS_ORIGINS = [o.strip() for o in os.environ.get("CORS_ORIGINS", "").split(",") if o.strip()]
    TOKEN_DAYS = 30
    MAX_CONTENT_LENGTH = 2 * 1024 * 1024
