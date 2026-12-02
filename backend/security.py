"""Production safeguards: rate limiting, security headers, health check, 404s.

The rate limiter keeps counts in memory, which is right for the single server
instance Saathi runs as. If you ever run several instances, move this to Redis.
"""
import threading
import time
from collections import defaultdict, deque
from functools import wraps

from flask import jsonify, request
from sqlalchemy import text

_hits = defaultdict(deque)
_lock = threading.Lock()


def client_ip():
    return request.remote_addr or "unknown"


def rate_limit(max_calls, per_seconds, key=None):
    """Allow at most `max_calls` per `per_seconds` per client IP (and optional key)."""

    def decorator(view):
        @wraps(view)
        def wrapper(*args, **kwargs):
            from flask import current_app

            if current_app.config.get("RATELIMIT_ENABLED", True):
                extra = ""
                if key:
                    try:
                        extra = key() or ""
                    except Exception:
                        extra = ""
                bucket = f"{view.__module__}.{view.__name__}:{client_ip()}:{extra}"
                now = time.monotonic()
                with _lock:
                    q = _hits[bucket]
                    while q and now - q[0] > per_seconds:
                        q.popleft()
                    if len(q) >= max_calls:
                        retry = int(per_seconds - (now - q[0])) + 1
                        res = jsonify({"error": "Too many attempts. Please wait a few minutes and try again."})
                        res.status_code = 429
                        res.headers["Retry-After"] = str(retry)
                        return res
                    q.append(now)
            return view(*args, **kwargs)

        return wrapper

    return decorator


def json_email_key():
    data = request.get_json(silent=True) or {}
    email = data.get("email") if isinstance(data, dict) else None
    if email is None:
        email = request.form.get("email", "")
    return email.strip().lower() if isinstance(email, str) else ""


def reset_rate_limits():
    with _lock:
        _hits.clear()


def init_security(app):
    # Uploads (profile photos, voice notes) are small; refuse anything huge
    if not app.config.get("MAX_CONTENT_LENGTH"):  # Flask's default is None (no limit)
        app.config["MAX_CONTENT_LENGTH"] = 16 * 1024 * 1024

    # Behind a hosting proxy (Render, Railway, Nginx) trust X-Forwarded-For once
    if app.config.get("TRUST_PROXY"):
        from werkzeug.middleware.proxy_fix import ProxyFix

        app.wsgi_app = ProxyFix(app.wsgi_app, x_for=1, x_proto=1, x_host=1)

    @app.after_request
    def security_headers(response):
        response.headers.setdefault("X-Content-Type-Options", "nosniff")
        response.headers.setdefault("X-Frame-Options", "SAMEORIGIN")
        response.headers.setdefault("Referrer-Policy", "strict-origin-when-cross-origin")
        response.headers.setdefault("Permissions-Policy", "geolocation=(self), microphone=(self), camera=(self)")
        if request.is_secure:
            response.headers.setdefault("Strict-Transport-Security", "max-age=31536000; includeSubDomains")
        if request.path.startswith("/api/"):
            response.headers.setdefault("Cache-Control", "no-store")
        return response

    @app.route("/healthz")
    def healthz():
        from backend.models import db

        try:
            db.session.execute(text("SELECT 1"))
            return jsonify({"status": "ok"}), 200
        except Exception:
            return jsonify({"status": "database unavailable"}), 503

    @app.errorhandler(404)
    def not_found(error):
        if request.path.startswith("/api/"):
            return jsonify({"error": "Not found"}), 404
        return error

    @app.errorhandler(413)
    def too_large(error):
        return jsonify({"error": "That file is too large (16 MB maximum)."}), 413
