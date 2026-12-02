"""Optional push transport and credential lifecycle regressions."""
import pytest
from unittest.mock import Mock, patch
from flask_jwt_extended import create_access_token, create_refresh_token
from flask_security.utils import hash_password
from backend import create_app
from backend.models import db, User, Role, PushDevice, Message
from backend.services.push import process_devices, send_generic

TOKEN = "synthetic-device-token-1234567890"


@pytest.fixture
def people():
    app = create_app({"TESTING": True, "FCM_PROJECT_ID": "test-project"})
    with app.app_context():
        role = Role.query.filter_by(name="senior").one()
        users = [User(username=f"push_user{i}", email=f"push{i}@example.com",
                      role_id=role.id, password=hash_password("testpass")) for i in range(2)]
        db.session.add_all(users)
        db.session.commit()
        ids = [u.id for u in users]
        headers = [{"Authorization": "Bearer " + create_access_token(identity=str(u.id))} for u in users]
        refresh = {"Authorization": "Bearer " + create_refresh_token(identity=str(users[0].id))}
    return app, app.test_client(), ids, headers, refresh


def test_push_optin_and_owner_removal(people):
    app, c, ids, headers, _ = people
    url = "/api/v1/push/device"
    assert c.post(url, headers=headers[0], json={"token": TOKEN}).status_code == 400
    assert c.post(url, headers=headers[0], json={"token": TOKEN, "consent": True}).status_code == 200
    assert c.delete(url, headers=headers[1], json={"token": TOKEN}).status_code == 204
    with app.app_context():
        assert PushDevice.query.one().user_id == ids[0]
    assert c.delete(url, headers=headers[0], json={"token": TOKEN}).status_code == 204
    with app.app_context():
        assert PushDevice.query.count() == 0


def test_push_retry_and_generic_payload(people):
    app, c, ids, headers, _ = people
    assert c.post("/api/v1/push/device", headers=headers[0], json={"token": TOKEN, "consent": True}).status_code == 200
    session = Mock()
    with app.app_context():
        row = Message(receiver_id=ids[0], content="Private health data", message_type="system")
        db.session.add(row)
        db.session.commit()
        mid = row.id
        with patch("backend.services.push.send_generic", return_value="retry"):
            process_devices(session, "test-project")
        assert PushDevice.query.one().last_message_id < mid
        with patch("backend.services.push.send_generic", return_value="accepted"):
            process_devices(session, "test-project")
        assert PushDevice.query.one().last_message_id == mid
    session.post.return_value.ok = True
    assert send_generic(session, "test-project", TOKEN) == "accepted"
    payload = session.post.call_args.kwargs["json"]
    assert payload["message"]["notification"]["body"] == "You have a new update. Open Saathi to view it."
    assert "Private health data" not in str(payload)


def test_password_change_revokes_both_tokens(people):
    app, c, ids, headers, refresh = people
    with app.app_context():
        db.session.get(User, ids[0]).password = hash_password("newpass123")
        db.session.commit()
    assert c.get("/api/v1/user/me", headers=headers[0]).status_code == 401
    assert c.post("/api/v1/auth/refresh", headers=refresh).status_code == 401


def test_refresh_logout(people):
    _, c, _, _, refresh = people
    assert c.post("/api/v1/auth/logout-refresh", headers=refresh).status_code == 200
    assert c.post("/api/v1/auth/refresh", headers=refresh).status_code == 401


def test_push_removed_on_account_deletion(people):
    app, c, _, headers, _ = people
    assert c.post("/api/v1/push/device", headers=headers[0], json={"token": TOKEN, "consent": True}).status_code == 200
    assert c.delete("/api/v1/account", headers=headers[0], json={"password": "testpass"}).status_code == 200
    with app.app_context():
        assert PushDevice.query.count() == 0
