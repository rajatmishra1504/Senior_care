import re
import uuid

import pytest
from flask_security.utils import hash_password

from app import create_app
from backend.models import Role, User, db
from backend.routes import password_reset as pr


@pytest.fixture(scope="module")
def app():
    app = create_app()
    app.config["TESTING"] = True
    with app.app_context():
        if not Role.query.filter_by(name="senior").first():
            db.session.add(Role(name="senior"))
            db.session.commit()
    return app


@pytest.fixture
def outbox(monkeypatch):
    sent = []
    monkeypatch.setattr(pr, "send_email", lambda to, subject, text, html=None: sent.append((to, subject, text)) or True)
    return sent


def make_user():
    email = f"r_{uuid.uuid4().hex[:8]}@example.com"
    u = User(username="Reset " + email[:10], email=email, password=hash_password("oldpass1"),
             role_id=Role.query.filter_by(name="senior").first().id)
    db.session.add(u)
    db.session.commit()
    return email


def link_token(text):
    return re.search(r"reset-password\?token=(\S+)", text).group(1)


def test_full_reset_flow(app, outbox):
    with app.app_context():
        email = make_user()
    c = app.test_client()
    res = c.post("/api/v1/auth/forgot-password", json={"email": email})
    assert res.status_code == 200 and "If an account exists" in res.get_json()["message"]
    assert outbox[0][0] == email
    token = link_token(outbox[0][2])

    assert c.post("/api/v1/auth/reset-password", json={"token": token, "password": "123"}).status_code == 400
    assert c.post("/api/v1/auth/reset-password", json={"token": token, "password": "newpass1"}).status_code == 200
    assert c.post("/api/v1/auth/login", json={"email": email, "password": "newpass1"}).status_code == 200
    assert c.post("/api/v1/auth/login", json={"email": email, "password": "oldpass1"}).status_code == 401
    # The link works only once
    again = c.post("/api/v1/auth/reset-password", json={"token": token, "password": "another1"})
    assert again.status_code == 400 and "already been used" in again.get_json()["error"]


def test_unknown_email_same_reply_and_no_email(app, outbox):
    res = app.test_client().post("/api/v1/auth/forgot-password", json={"email": "nobody-here@example.com"})
    assert res.status_code == 200 and "If an account exists" in res.get_json()["message"]
    assert outbox == []


def test_bad_and_expired_tokens(app, monkeypatch):
    c = app.test_client()
    res = c.post("/api/v1/auth/reset-password", json={"token": "garbage", "password": "newpass1"})
    assert "isn't valid" in res.get_json()["error"]
    with app.app_context():
        email = make_user()
        token = pr.make_reset_token(User.query.filter_by(email=email).first())
    monkeypatch.setattr(pr, "TOKEN_MAX_AGE", -1)
    res = c.post("/api/v1/auth/reset-password", json={"token": token, "password": "newpass1"})
    assert "expired" in res.get_json()["error"]


def test_register_validation_and_duplicate_names(app):
    import uuid as _uuid
    c = app.test_client()
    t = _uuid.uuid4().hex[:6]
    base = dict(password="abcdef1", role="senior", contact_number="98350 12345")
    assert c.post("/api/v1/auth/register", data=dict(base, username=f"Ramesh {t}", email=f"a{t}@example.com")).status_code == 201
    dup = c.post("/api/v1/auth/register", data=dict(base, username=f"RAMESH {t}", email=f"b{t}@example.com"))
    assert dup.status_code == 409 and "surname" in dup.get_json()["error"]
    same_email = c.post("/api/v1/auth/register", data=dict(base, username=f"Other {t}", email=f"A{t}@Example.com"))
    assert same_email.status_code == 400
    assert c.post("/api/v1/auth/register", data=dict(base, username=f"X {t}", email="not-an-email")).status_code == 400
    assert c.post("/api/v1/auth/register", data=dict(base, username=f"Y {t}", email=f"y{t}@example.com", password="")).status_code == 400
    assert c.post("/api/v1/auth/login", json={"email": f"A{t}@EXAMPLE.COM", "password": "abcdef1"}).status_code == 200
