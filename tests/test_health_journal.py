import pytest
from flask_jwt_extended import create_access_token
from flask_security.utils import hash_password

from backend import create_app
from backend.models import db, HealthReading, Role, User


@pytest.fixture
def journal():
    app = create_app()
    app.config["TESTING"] = True
    with app.app_context():
        users = []
        for name, role in [("journal_one", "senior"), ("journal_two", "senior"), ("journal_care", "caregiver")]:
            user = User(username=name, email=name + "@example.com", password=hash_password("testpass"),
                        role_id=Role.query.filter_by(name=role).one().id)
            db.session.add(user)
            users.append(user)
        db.session.commit()
        headers = [{"Authorization": "Bearer " + create_access_token(identity=str(u.id))} for u in users]
        ids = [u.id for u in users]
    return app, app.test_client(), headers, ids


def test_private_journal_create_list_delete(journal):
    app, client, (owner, other, caregiver), _ = journal
    url = "/api/v1/health-journal"
    response = client.post(url, headers=owner, json={"kind": "blood_pressure", "value": 122, "secondary_value": 79, "unit": "mmHg"})
    assert response.status_code == 201
    row = response.get_json()
    assert row["secondary_value"] == 79
    assert client.get(url, headers=owner).get_json()["readings"][0]["id"] == row["id"]
    assert client.get(url, headers=other).get_json()["readings"] == []
    assert client.get(url, headers=caregiver).status_code == 403
    assert client.delete(url + "/" + str(row["id"]), headers=other).status_code == 404
    assert client.delete(url + "/" + str(row["id"]), headers=owner).status_code == 204
    assert client.get(url, headers=owner).get_json()["readings"] == []


@pytest.mark.parametrize("payload", [
    [],
    {"kind": "oxygen", "value": 101, "unit": "%"},
    {"kind": "pulse", "value": True, "unit": "bpm"},
    {"kind": "glucose", "value": 100, "unit": "kg"},
    {"kind": "blood_pressure", "value": 80, "secondary_value": 120, "unit": "mmHg"},
    {"kind": "weight", "value": "70", "unit": "kg"},
])
def test_invalid_readings(journal, payload):
    _, client, (owner, _, _), _ = journal
    assert client.post("/api/v1/health-journal", headers=owner, json=payload).status_code == 400


def test_account_deletion_removes_readings(journal):
    app, client, (owner, _, _), ids = journal
    assert client.post("/api/v1/health-journal", headers=owner, json={"kind": "pulse", "value": 70, "unit": "bpm"}).status_code == 201
    assert client.delete("/api/v1/account", headers=owner, json={"password": "testpass"}).status_code == 200
    with app.app_context():
        assert HealthReading.query.filter_by(senior_id=ids[0]).count() == 0
