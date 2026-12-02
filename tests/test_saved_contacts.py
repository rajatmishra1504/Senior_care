import uuid

import pytest
from flask_jwt_extended import create_access_token
from flask_security.utils import hash_password

from app import create_app
from backend.ai.assistant import respond
from backend.models import Message, Role, SavedContact, User, db, senior_association


@pytest.fixture(scope="module")
def app():
    app = create_app()
    app.config["TESTING"] = True
    with app.app_context():
        for name in ["senior", "caregiver", "family"]:
            if not Role.query.filter_by(name=name).first():
                db.session.add(Role(name=name))
        db.session.commit()
    return app


def make_user(role):
    tag = uuid.uuid4().hex[:10]
    user = User(username=f"{role}_{tag}", email=f"{role}_{tag}@example.com", password=hash_password("Passw0rd!"),
                role_id=Role.query.filter_by(name=role).first().id)
    db.session.add(user)
    db.session.commit()
    return user


@pytest.fixture
def people(app):
    with app.app_context():
        senior, family, stranger = make_user("senior"), make_user("family"), make_user("family")
        db.session.execute(senior_association.insert().values(senior_id=senior.id, related_id=family.id, relation_type="family"))
        db.session.commit()
        return {
            "senior_id": senior.id,
            "family_id": family.id,
            "senior": {"Authorization": f"Bearer {create_access_token(identity=str(senior.id))}"},
            "family": {"Authorization": f"Bearer {create_access_token(identity=str(family.id))}"},
            "stranger": {"Authorization": f"Bearer {create_access_token(identity=str(stranger.id))}"},
        }


def test_senior_adds_and_lists(app, people):
    c = app.test_client()
    res = c.post("/api/v1/saved-contacts", json={"kind": "doctor", "name": "Dr. Anil Rao", "phone": "+91 98350 12345",
                                                 "notes": "Family doctor"}, headers=people["senior"])
    assert res.status_code == 201
    assert res.get_json()["is_primary"] is True  # first doctor becomes the main one
    c.post("/api/v1/saved-contacts", json={"kind": "hospital", "name": "Asarfi Hospital", "phone": "0326 220 1777"},
           headers=people["senior"])
    listed = c.get("/api/v1/saved-contacts", headers=people["senior"]).get_json()
    assert [x["kind"] for x in listed] == ["doctor", "hospital"]


def test_family_manages_senior_contacts(app, people):
    c = app.test_client()
    sid = people["senior_id"]
    seniors = c.get("/api/v1/saved-contacts/seniors", headers=people["family"]).get_json()
    assert seniors == [{"id": sid, "name": seniors[0]["name"]}]
    res = c.post("/api/v1/saved-contacts", json={"senior_id": sid, "kind": "ambulance", "name": "Jeevan Ambulance",
                                                 "phone": "98000 11111"}, headers=people["family"])
    assert res.status_code == 201
    with app.app_context():
        assert db.session.get(SavedContact, res.get_json()["id"]).added_by == people["family_id"]
    # Senior sees what family added
    assert c.get("/api/v1/saved-contacts", headers=people["senior"]).get_json()[0]["name"] == "Jeevan Ambulance"


def test_stranger_cannot_see_or_edit(app, people):
    c = app.test_client()
    sid = people["senior_id"]
    cid = c.post("/api/v1/saved-contacts", json={"kind": "doctor", "name": "Dr X", "phone": "12345"},
                 headers=people["senior"]).get_json()["id"]
    assert c.get(f"/api/v1/saved-contacts?senior_id={sid}", headers=people["stranger"]).status_code == 404
    assert c.post("/api/v1/saved-contacts", json={"senior_id": sid, "kind": "doctor", "name": "Bad", "phone": "1234"},
                  headers=people["stranger"]).status_code == 404
    assert c.put(f"/api/v1/saved-contacts/{cid}", json={"name": "Hacked"}, headers=people["stranger"]).status_code == 404
    assert c.delete(f"/api/v1/saved-contacts/{cid}", headers=people["stranger"]).status_code == 404
    # A family member without a senior id has nothing to list
    assert c.get("/api/v1/saved-contacts", headers=people["family"]).status_code == 404


@pytest.mark.parametrize("body, error", [
    ({"kind": "doctor", "name": "", "phone": "12345"}, "name is required"),
    ({"kind": "doctor", "name": "Dr", "phone": ""}, "phone is required"),
    ({"kind": "doctor", "name": "Dr", "phone": "call me maybe"}, "phone doesn't look like a phone number"),
    ({"kind": "astrologer", "name": "X", "phone": "12345"}, "kind must be one of"),
])
def test_validation(app, people, body, error):
    res = app.test_client().post("/api/v1/saved-contacts", json=body, headers=people["senior"])
    assert res.status_code == 400 and res.get_json()["error"].startswith(error)


def test_one_main_per_kind_and_promotion(app, people):
    c = app.test_client()
    h = people["senior"]
    first = c.post("/api/v1/saved-contacts", json={"kind": "doctor", "name": "Dr A", "phone": "11111"}, headers=h).get_json()
    second = c.post("/api/v1/saved-contacts", json={"kind": "doctor", "name": "Dr B", "phone": "22222",
                                                    "is_primary": True}, headers=h).get_json()
    listed = {x["name"]: x["is_primary"] for x in c.get("/api/v1/saved-contacts", headers=h).get_json()}
    assert listed == {"Dr B": True, "Dr A": False}
    c.delete(f"/api/v1/saved-contacts/{second['id']}", headers=h)
    listed = c.get("/api/v1/saved-contacts", headers=h).get_json()
    assert listed[0]["name"] == "Dr A" and listed[0]["is_primary"] is True
    res = c.put(f"/api/v1/saved-contacts/{first['id']}", json={"phone": "33333", "notes": "Home visits"}, headers=h)
    assert res.get_json()["phone"] == "33333" and res.get_json()["notes"] == "Home visits"


def test_emergency_message_includes_saved_contacts(app, people):
    c = app.test_client()
    c.post("/api/v1/saved-contacts", json={"kind": "doctor", "name": "Dr. Rao", "phone": "98350 12345"}, headers=people["senior"])
    c.post("/api/v1/saved-contacts", json={"kind": "hospital", "name": "Asarfi", "phone": "0326 220 1777"}, headers=people["senior"])
    assert c.post("/api/v1/emergency/", json={}, headers=people["senior"]).status_code == 200
    with app.app_context():
        msg = Message.query.filter_by(receiver_id=people["family_id"]).one()
        assert "Doctor: Dr. Rao 98350 12345. Hospital: Asarfi 0326 220 1777." in msg.content


def test_assistant_answers_from_saved_contacts(app, people):
    c = app.test_client()
    with app.app_context():
        senior = db.session.get(User, people["senior_id"])
        assert "haven't saved a doctor" in respond(senior, "call my doctor")
    c.post("/api/v1/saved-contacts", json={"kind": "doctor", "name": "Dr. Rao", "phone": "98350 12345",
                                           "alt_phone": "0326 222 3333"}, headers=people["senior"])
    c.post("/api/v1/saved-contacts", json={"kind": "ambulance", "name": "Jeevan Ambulance", "phone": "98000 11111"},
           headers=people["senior"])
    with app.app_context():
        senior = db.session.get(User, people["senior_id"])
        assert respond(senior, "call my doctor").startswith("Your doctor is Dr. Rao, phone 98350 12345 or 0326 222 3333")
        reply = respond(senior, "ambulance number")
        assert reply.index("Jeevan Ambulance: 98000 11111") < reply.index("108")


def test_account_deletion_removes_contacts(app, people):
    c = app.test_client()
    c.post("/api/v1/saved-contacts", json={"kind": "doctor", "name": "Dr", "phone": "12345"}, headers=people["senior"])
    assert c.delete("/api/v1/account", json={"password": "Passw0rd!"}, headers=people["senior"]).status_code == 200
    with app.app_context():
        assert SavedContact.query.filter_by(senior_id=people["senior_id"]).count() == 0


def test_duplicate_number_rejected(app, people):
    c = app.test_client()
    h = people["senior"]
    assert c.post("/api/v1/saved-contacts", json={"kind": "doctor", "name": "Dr. Rao", "phone": "+91 98350 12345"},
                  headers=h).status_code == 201
    res = c.post("/api/v1/saved-contacts", json={"kind": "doctor", "name": "Dr Rao", "phone": "9835012345"}, headers=h)
    assert res.status_code == 409 and "already saved" in res.get_json()["error"]
    # Same number as a different type is fine (e.g. a doctor who also runs the clinic)
    assert c.post("/api/v1/saved-contacts", json={"kind": "hospital", "name": "Rao Clinic", "phone": "9835012345"},
                  headers=h).status_code == 201
