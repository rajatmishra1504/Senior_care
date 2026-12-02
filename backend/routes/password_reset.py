"""Forgot-password flow.

- POST /api/v1/auth/forgot-password {email}
    Always answers the same way, so it can't be used to find out who has an
    account. If the account exists, emails a link valid for 1 hour.
- POST /api/v1/auth/reset-password {token, password}
    The link works once: it is tied to the current password, so it stops
    working as soon as the password changes.
"""
import hashlib
from html import escape

from flask import Blueprint, current_app, jsonify, request
from flask_security.utils import hash_password
from itsdangerous import BadSignature, SignatureExpired, URLSafeTimedSerializer

from backend.config import Config
from backend.models import User, db
from backend.security import json_email_key, rate_limit
from backend.services.email import send_email

password_reset_bp = Blueprint("password_reset", __name__, url_prefix="/api/v1/auth")

TOKEN_MAX_AGE = 60 * 60  # 1 hour
MIN_PASSWORD_LENGTH = 6
GENERIC_REPLY = "If an account exists for that email, we've sent a link to reset the password. Check your inbox and spam folder."


def _serializer():
    return URLSafeTimedSerializer(current_app.config["SECRET_KEY"], salt="saathi-password-reset")


def _password_fingerprint(user):
    return hashlib.sha256(user.password.encode()).hexdigest()[:16]


def make_reset_token(user):
    return _serializer().dumps({"uid": user.id, "pw": _password_fingerprint(user)})


def user_from_token(token):
    """Returns (user, error)."""
    try:
        data = _serializer().loads(token, max_age=TOKEN_MAX_AGE)
    except SignatureExpired:
        return None, "This link has expired. Please ask for a new one."
    except BadSignature:
        return None, "This link isn't valid. Please ask for a new one."
    user = db.session.get(User, data.get("uid"))
    if not user or data.get("pw") != _password_fingerprint(user):
        return None, "This link has already been used. Please ask for a new one."
    return user, None


def _base_url():
    return (Config.APP_BASE_URL or request.host_url).rstrip("/")


@password_reset_bp.route("/forgot-password", methods=["POST"])
@rate_limit(5, 900)
@rate_limit(3, 900, key=json_email_key)
def forgot_password():
    email = json_email_key()
    from sqlalchemy import func

    user = User.query.filter(func.lower(User.email) == email).first() if email else None
    if user:
        link = f"{_base_url()}/reset-password?token={make_reset_token(user)}"
        name = Config.APP_NAME
        text = (
            f"Hello {user.username},\n\n"
            f"Someone (hopefully you) asked to reset your {name} password. Open this link to choose a new one:\n\n"
            f"{link}\n\nThe link works for 1 hour. If you didn't ask for this, you can ignore this email; your password won't change.\n"
        )
        html = (
            f"<p>Hello {escape(user.username)},</p>"
            f"<p>Someone (hopefully you) asked to reset your {escape(name)} password.</p>"
            f'<p><a href="{escape(link, quote=True)}" style="display:inline-block;padding:12px 20px;background:#0f766e;color:#fff;'
            f'border-radius:10px;text-decoration:none;font-weight:600">Choose a new password</a></p>'
            f"<p>The link works for 1 hour. If you didn't ask for this, you can ignore this email.</p>"
        )
        send_email(user.email, f"Reset your {name} password", text, html)
    return jsonify({"message": GENERIC_REPLY}), 200


@password_reset_bp.route("/reset-password", methods=["POST"])
@rate_limit(10, 900)
def reset_password():
    data = request.get_json(silent=True) or {}
    if not isinstance(data, dict) or not isinstance(data.get("password"), str) or not isinstance(data.get("token"), str):
        return jsonify({"error": "Please provide a valid token and password."}), 400
    password = data["password"]
    if len(password) < MIN_PASSWORD_LENGTH:
        return jsonify({"error": f"Please use at least {MIN_PASSWORD_LENGTH} characters."}), 400
    user, error = user_from_token(data.get("token") or "")
    if error:
        return jsonify({"error": error}), 400
    user.password = hash_password(password)
    db.session.commit()
    return jsonify({"message": "Your password has been changed. You can log in now."}), 200
