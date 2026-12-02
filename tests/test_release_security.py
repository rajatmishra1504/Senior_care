"""Regression tests for care relationship boundaries and emergency delivery."""
import pytest
from unittest.mock import patch
from flask_jwt_extended import create_access_token
from flask_security.utils import hash_password

from backend import create_app
from backend.models import db, Message, Role, User, senior_association


@pytest.fixture
def clients():
    app = create_app({"TESTING": True})
    with app.app_context():
        users = []
        for name, role in [("s_one", "senior"), ("c_one", "caregiver"), ("s_other", "senior"), ("f_one", "family")]:
            u = User(username=name, email=name + "@example.com", password=hash_password("testpass"),
                     role_id=Role.query.filter_by(name=role).one().id)
            db.session.add(u)
            users.append(u)
        db.session.flush()
        senior, caregiver, other, family = users
        for person, relation in [(caregiver, "caregiver"), (family, "family")]:
            db.session.execute(senior_association.insert().values(
                senior_id=senior.id, related_id=person.id, relation_type=relation))
        db.session.commit()
        ids = [u.id for u in users]
        headers = [{"Authorization": "Bearer " + create_access_token(identity=str(u.id))} for u in users]
    return app, app.test_client(), ids, headers


def test_selected_senior_contact_permissions(clients):
    _, c, ids, h = clients
    path = "/api/v1/emergency/contacts?senior_id=" + str(ids[0])
    assert c.get(path, headers=h[2]).status_code == 404
    result = c.get(path, headers=h[1]).get_json()
    assert result["senior"]["id"] == ids[0]
    assert {x["id"] for x in result["contacts"]} == {ids[1], ids[3]}
    assert all(x["online"] is None for x in result["contacts"])


def test_emergency_email_scope_and_socket_failure(clients):
    app, c, ids, h = clients
    url = "/api/v1/emergency/invite"
    assert c.post(url, headers=h[2], json={"senior_id": ids[0]}).status_code == 404
    assert c.post(url, headers=h[1], json={"senior_id": ids[0], "emails": ["stranger@example.com"]}).status_code == 400
    with patch("backend.routes.emergency.socketio.emit", side_effect=RuntimeError("offline")), patch("backend.routes.emergency.send_emergency_email", return_value=False):
        res = c.post(url, headers=h[1], json={"senior_id": ids[0], "emails": ["f_one@example.com"]})
    assert res.status_code == 200
    assert res.get_json()["email_results"][0]["sent"] is False
    with app.app_context():
        assert Message.query.filter_by(receiver_id=ids[0]).count() == 1
        assert Message.query.filter_by(receiver_id=ids[3]).count() == 1


def test_chat_cannot_contact_stranger_or_spoof_system_message(clients):
    app, c, ids, h = clients
    url = "/api/v1/messages/chat/send"
    assert c.post(url, headers=h[0], json={"receiver_id": ids[2], "content": "hello"}).status_code == 404
    assert c.post(url, headers=h[0], json={"receiver_id": ids[1], "content": "hello", "message_type": "system"}).status_code == 201
    with app.app_context():
        assert Message.query.filter_by(sender_id=ids[0]).one().message_type == "user"


def test_unrelated_user_cannot_find_or_join_call(clients):
    _, c, ids, h = clients
    created = c.post("/api/call/create", headers=h[0])
    assert created.status_code == 201
    room = created.get_json()["room_id"]
    assert c.get("/api/call/active", headers=h[2]).get_json() == []
    assert c.post("/api/call/join/" + room, headers=h[2]).status_code == 404
    assert c.post("/api/call/join/" + room, headers=h[1]).status_code == 200


def test_wellness_checkin_requires_consent_and_connection(clients):
    app, c, ids, h = clients
    url = "/api/v1/wellness/check-in"
    assert c.post(url, headers=h[0], json={"status": "well"}).status_code == 400
    assert c.post(url, headers=h[1], json={"status": "well", "share": True}).status_code == 403
    assert c.post(url, headers=h[2], json={"status": "well", "share": True}).status_code == 409
    res = c.post(url, headers=h[0], json={"status": "call", "share": True})
    assert res.status_code == 201
    assert res.get_json() == {"alerts_saved": 2, "delivery_confirmed": False}
    with app.app_context():
        assert {m.receiver_id for m in Message.query.filter_by(sender_id=ids[0])} == {ids[1], ids[3]}


def test_production_configuration_rejects_development_defaults():
    from backend.config import validate_production_config
    with pytest.raises(RuntimeError, match="Production configuration incomplete"):
        validate_production_config({"SECRET_KEY": "dev-only-change-me", "SQLALCHEMY_DATABASE_URI": "sqlite:///data.db"})
    validate_production_config({
        "SECRET_KEY": "a" * 40, "JWT_SECRET_KEY": "b" * 40,
        "SECURITY_PASSWORD_SALT": "c" * 40,
        "SQLALCHEMY_DATABASE_URI": "mysql://example.invalid/saathi",
        "APP_BASE_URL": "https://saathi.example.invalid",
        "CORS_ORIGINS": "https://saathi.example.invalid",
        "OPERATOR_NAME": "Test operator", "SUPPORT_EMAIL": "help@example.invalid",
        "PRIVATE_MEDIA_DIR": "/var/lib/saathi/media",
        "DEBUG": False,
    })


def test_senior_profile_private_and_revoked_on_disconnect(clients):
    app, c, ids, h = clients
    path = "/api/v1/user/seniors/" + str(ids[0])
    assert c.get(path, headers=h[2]).status_code == 404
    assert c.get(path, headers=h[0]).status_code == 200
    result = c.get(path, headers=h[1])
    assert result.status_code == 200
    assert result.get_json()["health"] is None
    assert c.delete("/api/v1/relationship/connected/" + str(ids[1]), headers=h[0]).status_code == 200
    assert c.get(path, headers=h[1]).status_code == 404


def test_care_relationship_roles_and_reverse_invitation(clients):
    _, c, ids, h = clients
    url = "/api/v1/relationship/invite"
    assert c.post(url, headers=h[0], json={"to_user_id": ids[2], "relation_type": "caregiver"}).status_code == 400
    assert c.post(url, headers=h[1], json={"to_user_id": ids[2], "relation_type": "family"}).status_code == 400
    assert c.post(url, headers=h[1], json={"to_user_id": ids[2], "relation_type": "caregiver"}).status_code == 201
    invitations = c.get("/api/v1/relationship/invitations", headers=h[2]).get_json()
    invite_id = invitations[0]["id"]
    assert c.post(f"/api/v1/relationship/respond/{invite_id}", headers=h[0], json={"action": "accept"}).status_code == 404
    assert c.post(f"/api/v1/relationship/respond/{invite_id}", headers=h[2], json={"action": "accept"}).status_code == 200
    assert c.get("/api/v1/user/seniors/" + str(ids[2]), headers=h[1]).status_code == 200


def test_appointment_participants_scoped_to_one_senior(clients):
    _, c, ids, h = clients
    from datetime import datetime, timedelta
    url = "/api/v1/appointments/add"
    payload = {"title": "Private medical appointment", "timestamp": (datetime.utcnow() + timedelta(days=1)).isoformat(),
               "location": "virtual", "participants": [ids[2]]}
    assert c.post(url, headers=h[0], json=payload).status_code == 403
    assert c.post(url, headers=h[1], json=payload).status_code == 403
    payload["participants"] = [ids[0], ids[3]]
    res = c.post(url, headers=h[1], json=payload)
    assert res.status_code == 201
    appointments = c.get("/api/v1/appointments/", headers=h[0]).get_json()["upcoming_appointments"]
    assert "Private" not in appointments[0]["link"]
    assert {p["id"] for p in appointments[0]["participants"]} == {ids[0], ids[1], ids[3]}


def test_demo_message_endpoint_disabled_outside_testing(clients):
    app, c, _, h = clients
    app.config["TESTING"] = False
    assert c.post("/api/v1/user/messages/create-test", headers=h[0]).status_code == 404


def test_emergency_acknowledgement_is_explicit_and_recipient_only(clients):
    app, c, ids, h = clients
    assert c.post("/api/v1/emergency/", headers=h[0], json={}).status_code == 200
    url = "/api/v1/emergency/receipts"
    received = c.get(url, headers=h[1]).get_json()["receipts"]
    assert len(received) == 1 and received[0]["acknowledged_at"] is None
    ack = f"{url}/{received[0]['id']}/acknowledge"
    assert c.post(ack, headers=h[2]).status_code == 404
    assert c.post(ack, headers=h[0]).status_code == 404
    assert c.post(ack, headers=h[1]).status_code == 200
    assert c.post(ack, headers=h[1]).status_code == 200
    sent = c.get(url, headers=h[0]).get_json()["receipts"]
    assert len(sent) == 2 and sum(bool(row["acknowledged_at"]) for row in sent) == 1
    assert c.delete("/api/v1/relationship/connected/" + str(ids[1]), headers=h[0]).status_code == 200
    assert c.post(ack, headers=h[1]).status_code == 404


def test_emergency_acknowledgements_removed_with_account(clients):
    from backend.models import EmergencyReceipt
    app, c, ids, h = clients
    assert c.post("/api/v1/emergency/", headers=h[0], json={}).status_code == 200
    assert c.delete("/api/v1/account", headers=h[0], json={"password": "testpass"}).status_code == 200
    with app.app_context():
        assert EmergencyReceipt.query.count() == 0
