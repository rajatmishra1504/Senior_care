import uuid

import pytest
from flask_jwt_extended import create_access_token
from flask_security.utils import hash_password

from app import create_app
from backend.models import (
    MedicineManager,
    Message,
    Reminder,
    Role,
    User,
    UserSettings,
    db,
    senior_association,
)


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


@pytest.fixture
def client(app):
    return app.test_client()


def make_user(role_name, password="secret123"):
    tag = uuid.uuid4().hex[:10]
    user = User(
        username=f"{role_name}_{tag}",
        email=f"{role_name}_{tag}@example.com",
        password=hash_password(password),
        role_id=Role.query.filter_by(name=role_name).first().id,
    )
    db.session.add(user)
    db.session.commit()
    return user


def link(senior, other, relation):
    db.session.execute(
        senior_association.insert().values(
            senior_id=senior.id, related_id=other.id, relation_type=relation
        )
    )
    db.session.commit()


def test_delete_requires_login(client):
    assert client.delete("/api/v1/account", json={"password": "x"}).status_code == 401


def test_delete_rejects_wrong_password(app, client):
    with app.app_context():
        senior = make_user("senior")
        token = create_access_token(identity=str(senior.id))
        senior_id = senior.id
    res = client.delete(
        "/api/v1/account",
        json={"password": "wrong"},
        headers={"Authorization": f"Bearer {token}"},
    )
    assert res.status_code == 403
    with app.app_context():
        assert db.session.get(User, senior_id) is not None


def test_senior_deletes_account_and_data(app, client):
    with app.app_context():
        senior = make_user("senior")
        caregiver = make_user("caregiver")
        link(senior, caregiver, "caregiver")
        db.session.add_all(
            [
                Message(sender_id=caregiver.id, receiver_id=senior.id, content="hi"),
                MedicineManager(
                    senior_id=senior.id, caregiver_id=caregiver.id, name="BP", no_of_days=5
                ),
                UserSettings(user_id=senior.id),
            ]
        )
        db.session.commit()
        token = create_access_token(identity=str(senior.id))
        senior_id, caregiver_id = senior.id, caregiver.id

    res = client.delete(
        "/api/v1/account",
        json={"password": "secret123"},
        headers={"Authorization": f"Bearer {token}"},
    )
    assert res.status_code == 200, res.get_json()

    with app.app_context():
        assert db.session.get(User, senior_id) is None
        assert db.session.get(User, caregiver_id) is not None
        assert Message.query.filter_by(receiver_id=senior_id).count() == 0
        assert MedicineManager.query.filter_by(senior_id=senior_id).count() == 0
        assert UserSettings.query.filter_by(user_id=senior_id).count() == 0
        rows = db.session.execute(
            senior_association.select().where(senior_association.c.senior_id == senior_id)
        ).fetchall()
        assert rows == []

    # The token used for deletion no longer works
    res = client.delete(
        "/api/v1/account",
        json={"password": "secret123"},
        headers={"Authorization": f"Bearer {token}"},
    )
    assert res.status_code == 401


def test_caregiver_deletion_keeps_seniors_data(app, client):
    with app.app_context():
        senior = make_user("senior")
        caregiver = make_user("caregiver")
        link(senior, caregiver, "caregiver")
        medicine = MedicineManager(
            senior_id=senior.id, caregiver_id=caregiver.id, name="Insulin", no_of_days=30
        )
        db.session.add(medicine)
        db.session.commit()
        medicine_id, senior_id, email = medicine.id, senior.id, caregiver.email

    # Delete through the public web page endpoint
    res = client.post(
        "/api/v1/account/delete", json={"email": email, "password": "secret123"}
    )
    assert res.status_code == 200, res.get_json()

    with app.app_context():
        assert User.query.filter_by(email=email).first() is None
        kept = db.session.get(MedicineManager, medicine_id)
        assert kept is not None
        assert kept.caregiver_id == senior_id


def test_web_delete_rejects_bad_credentials(client):
    res = client.post(
        "/api/v1/account/delete", json={"email": "nobody@example.com", "password": "x"}
    )
    assert res.status_code == 403


def test_refresh_returns_role(app, client):
    from flask_jwt_extended import create_refresh_token

    with app.app_context():
        family = make_user("family")
        refresh = create_refresh_token(identity=str(family.id))
    res = client.post("/api/v1/auth/refresh", headers={"Authorization": f"Bearer {refresh}"})
    assert res.status_code == 200
    assert res.get_json()["role"] == "family"
