import os

try:
    # Load variables from a local .env file during development (optional).
    from dotenv import load_dotenv

    load_dotenv()
except ImportError:  # python-dotenv not installed
    pass


def _env(name, default=None):
    value = os.environ.get(name)
    return value if value not in (None, "") else default


class Config:
    # Secrets: always set these in production (see .env.example).
    SECRET_KEY = _env("SECRET_KEY", "dev-only-change-me")
    JWT_SECRET_KEY = _env("JWT_SECRET_KEY", "dev-only-change-me-jwt")
    SECURITY_PASSWORD_SALT = _env("SECURITY_PASSWORD_SALT", "dev-only-change-me-salt")

    SQLALCHEMY_DATABASE_URI = _env("DATABASE_URL", "sqlite:///saathi.db")
    SQLALCHEMY_TRACK_MODIFICATIONS = False
    SECURITY_REGISTERABLE = True
    SECURITY_CONFIRMABLE = False
    SECURITY_RECOVERABLE = True
    SECURITY_TRACKABLE = True
    SECURITY_PASSWORD_HASH = "bcrypt"
    # Keep Flask-Security's built-in pages away from the app's /login and /register
    SECURITY_URL_PREFIX = "/security"
    CELERY_BROKER_URL = _env("REDIS_URL", "redis://localhost:6379/0")
    CELERY_RESULT_BACKEND = _env("REDIS_URL", "redis://localhost:6379/0")

    # Comma-separated list of origins allowed to call the API, or "*".
    CORS_ORIGINS = _env("CORS_ORIGINS", "*")

    # Third-party API keys
    OPENROUTER_API_KEY = _env("OPENROUTER_API_KEY", "")
    ASSEMBLYAI_API_KEY = _env("ASSEMBLYAI_API_KEY", "")
    # Any OpenRouter model that supports tool calling
    AI_MODEL = _env("AI_MODEL", "openai/gpt-4o-mini")

    # Maps (OpenStreetMap, no key needed). Set MAPS_USER_AGENT to your app name
    # and a contact URL/email, as the OpenStreetMap usage policies ask.
    OVERPASS_URLS = _env(
        "OVERPASS_URLS",
        "https://overpass-api.de/api/interpreter,https://overpass.kumi.systems/api/interpreter",
    )
    NOMINATIM_URL = _env("NOMINATIM_URL", "https://nominatim.openstreetmap.org/search")
    MAPS_USER_AGENT = _env("MAPS_USER_AGENT", "Saathi-senior-care-app/1.0")
    # Optional: Google Places API (New) key for rated "best in your city" lists
    GOOGLE_PLACES_API_KEY = _env("GOOGLE_PLACES_API_KEY", "")

    # Outgoing email for emergency alerts
    PRIVATE_MEDIA_DIR = _env("PRIVATE_MEDIA_DIR", "")
    FCM_PROJECT_ID = _env("FCM_PROJECT_ID", "")
    SMTP_SERVER = _env("SMTP_SERVER", "smtp.gmail.com")
    SMTP_PORT = int(_env("SMTP_PORT", "587"))
    SMTP_USERNAME = _env("SMTP_USERNAME", "")
    SMTP_PASSWORD = _env("SMTP_PASSWORD", "")

    # Public address of the app, used in emailed links (e.g. https://saathi.example.com)
    APP_BASE_URL = _env("APP_BASE_URL", "")

    # Who runs this copy of the app. Shown on the About, Privacy and Terms
    # pages and required by Google Play. Fill these in before publishing.
    APP_NAME = _env("APP_NAME", "Saathi")
    OPERATOR_NAME = _env("OPERATOR_NAME", "")          # person or company
    OPERATOR_ADDRESS = _env("OPERATOR_ADDRESS", "")
    SUPPORT_EMAIL = _env("SUPPORT_EMAIL", "")
    SUPPORT_PHONE = _env("SUPPORT_PHONE", "")
    GRIEVANCE_OFFICER = _env("GRIEVANCE_OFFICER", "")  # name, India IT Rules 2011
    POLICY_UPDATED = _env("POLICY_UPDATED", "2 December 2026")

    # Set TRUST_PROXY=1 when running behind a hosting proxy (Render, Railway, Nginx)
    TRUST_PROXY = _env("TRUST_PROXY", "0") == "1"
    RATELIMIT_ENABLED = _env("RATELIMIT_ENABLED", "1") == "1"

    DEBUG = _env("FLASK_DEBUG", "0") == "1"
    SAATHI_PRODUCTION = _env("SAATHI_PRODUCTION", "0") == "1"


def validate_production_config(config):
    """Fail closed in production when required deployment configuration is missing."""
    from urllib.parse import urlparse

    missing = []
    keys = ("SECRET_KEY", "JWT_SECRET_KEY", "SECURITY_PASSWORD_SALT")
    for key in keys:
        value = config.get(key) or ""
        if len(value) < 32 or value.startswith("dev-only"):
            missing.append(key)
    if len({config.get(k) for k in keys}) != 3:
        missing.append("separate signing secrets")
    uri = config.get("SQLALCHEMY_DATABASE_URI") or ""
    if not uri or uri.startswith("sqlite:"):
        missing.append("persistent production DATABASE_URL")
    url = urlparse(config.get("APP_BASE_URL") or "")
    if url.scheme != "https" or not url.hostname or url.hostname in ("localhost", "your-saathi-address"):
        missing.append("HTTPS APP_BASE_URL")
    origins = config.get("CORS_ORIGINS") or ""
    if not origins.strip() or "*" in origins:
        missing.append("restricted CORS_ORIGINS")
    for key in ("OPERATOR_NAME", "SUPPORT_EMAIL"):
        if not (config.get(key) or "").strip():
            missing.append(key)
    from pathlib import Path
    media_path = config.get("PRIVATE_MEDIA_DIR") or ""
    if not media_path or not Path(media_path).is_absolute() or "static" in Path(media_path).parts:
        missing.append("absolute private persistent PRIVATE_MEDIA_DIR outside static")
    if config.get("DEBUG"):
        missing.append("FLASK_DEBUG must be off")
    if missing:
        raise RuntimeError("Production configuration incomplete: " + ", ".join(missing))
