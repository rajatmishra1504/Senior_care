import uuid

import pytest
from flask_jwt_extended import create_access_token
from flask_security.utils import hash_password

from app import create_app
from backend.config import Config
from backend.models import Message, Role, User, db, senior_association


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
    u = User(username=f"{role}_{tag}", email=f"{role}_{tag}@example.com", password=hash_password("x"),
             role_id=Role.query.filter_by(name=role).first().id)
    db.session.add(u)
    db.session.commit()
    return u


def test_app_info_unconfigured_and_configured(app, monkeypatch):
    c = app.test_client()
    data = c.get("/api/v1/app-info").get_json()
    assert data["app_name"] == "Saathi"
    monkeypatch.setattr(Config, "OPERATOR_NAME", "Asha Care Pvt Ltd")
    monkeypatch.setattr(Config, "SUPPORT_EMAIL", "help@asha.example")
    data = c.get("/api/v1/app-info").get_json()
    assert data["configured"] is True and data["operator_name"] == "Asha Care Pvt Ltd"


def test_remove_connection_either_side(app):
    with app.app_context():
        senior, caregiver, stranger = make_user("senior"), make_user("caregiver"), make_user("family")
        db.session.execute(senior_association.insert().values(senior_id=senior.id, related_id=caregiver.id, relation_type="caregiver"))
        db.session.commit()
        s_tok = create_access_token(identity=str(senior.id))
        x_tok = create_access_token(identity=str(stranger.id))
        ids = (senior.id, caregiver.id, stranger.id)
    c = app.test_client()
    sid, cid, xid = ids
    # A stranger can't remove someone else's connection
    assert c.delete(f"/api/v1/relationship/connected/{cid}", headers={"Authorization": f"Bearer {x_tok}"}).status_code == 404
    # The senior removes the caregiver
    res = c.delete(f"/api/v1/relationship/connected/{cid}", headers={"Authorization": f"Bearer {s_tok}"})
    assert res.status_code == 200
    with app.app_context():
        rows = db.session.execute(senior_association.select().where(senior_association.c.senior_id == sid)).fetchall()
        assert rows == []
        note = Message.query.filter_by(receiver_id=cid).one()
        assert "removed their Saathi connection" in note.content
    # Removing again: not connected
    assert c.delete(f"/api/v1/relationship/connected/{cid}", headers={"Authorization": f"Bearer {s_tok}"}).status_code == 404
