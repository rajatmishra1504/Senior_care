
import pytest
from flask_jwt_extended import create_access_token
from backend.models import User, Message, db, Role, senior_association
from test_auth import test_app
from unittest.mock import patch
from werkzeug.security import generate_password_hash



@pytest.fixture
def client(test_app):
    return test_app.test_client()


@pytest.fixture
def senior_token(test_app):
    with test_app.app_context():
        user = User.query.filter_by(email='senior@gmail.com').first()
        token = create_access_token(identity=str(user.id))
    return {'Authorization': f'Bearer {token}'}


#Emergency call by senior user with related users
@patch("backend.routes.emergency.socketio.emit")
def test_emergency_call_success(mock_emit, client, test_app, senior_token):
    with test_app.app_context():
        role = Role.query.filter_by(name="Caregiver").first()
        if not role:
            role = Role(name="Caregiver")
            db.session.add(role)
            db.session.commit()

        senior = User.query.filter_by(email="senior@gmail.com").first()
        
        # Add a related user
        care_giver_01 = User(
            username="caregiver01", 
            email="caregiver01@gmail.com", 
            password=generate_password_hash("caregiver01"),
            role_id=role.id
        )
        db.session.add(care_giver_01)
        db.session.commit()


        # Insert into association table manually with relation_type
        db.session.execute(
            senior_association.insert().values(
                senior_id=senior.id,
                related_id=care_giver_01.id,
                relation_type="caregiver"
            )
        )
        db.session.commit()


    # Perform the emergency call
    res = client.post("/api/v1/emergency/", headers=senior_token)
    data = res.get_json()

    assert res.status_code == 200
    assert "room" in data
    assert "jitsi_url" in data
    assert data["jitsi_url"].startswith("https://meet.jit.si/senior-")

    # Confirm socket emit was called
    mock_emit.assert_called()


# Emergency call when senior has no related users (Edge Case)
def test_emergency_call_no_related_users(client, test_app, senior_token):
    with test_app.app_context():
        senior = User.query.filter_by(email="senior@gmail.com").first()
        senior.related_users.clear()  # remove related users if any
        db.session.commit()

    res = client.post("/api/v1/emergency/", headers=senior_token)
    data = res.get_json()

    assert res.status_code == 200
    assert "room" in data
    assert "jitsi_url" in data
    # Ensure no Message was created
    with test_app.app_context():
        msgs = Message.query.filter_by(content=data["jitsi_url"]).all()
        assert len(msgs) == 0


# Error Case – Unauthenticated user (missing or invalid token)
def test_emergency_call_unauthorized(client):
    res = client.post("/api/v1/emergency/")
    assert res.status_code == 401  # Missing Authorization header or missing token
    assert res.get_json()["msg"] in ["Missing Authorization Header", "Token has expired", "Not enough segments"]


# Data Integrity Case – Message and room emit verification
@patch("backend.routes.emergency.socketio.emit")
def test_emergency_call_creates_message(mock_emit, client, test_app, senior_token):
    with test_app.app_context():
        # Ensure Caregiver role
        role = Role.query.filter_by(name="Caregiver").first()
        if not role:
            role = Role(name="Caregiver")
            db.session.add(role)
            db.session.commit()

        # Get senior, store name and
        senior = User.query.filter_by(email="senior@gmail.com").first()
        senior_name = senior.username  # Store before session ends

        # Create a caregiver user
        # This user will receive the emergency messages
        care_giver_02 = User(
            username="caregiver02", 
            email="caregiver02@gmail.com", 
            password=generate_password_hash("caregiver02"),
            role_id=role.id
        )
        # Add caregiver to the database
        # and associate with the senior
        db.session.add(care_giver_02)
        db.session.commit()

        # Insert into association table manually with relation_type
        db.session.execute(
            senior_association.insert().values(
                senior_id=senior.id,
                related_id=care_giver_02.id,
                relation_type="caregiver"
            )
        )
        # Commit the sesssion to save changes
        # This is important to ensure the association is saved before the emergency call
        db.session.commit()
        caregiver_id = care_giver_02.id  # Store before session ends
        
    # Call the emergency endpoint and Perform emergency call
    res = client.post("/api/v1/emergency/", headers=senior_token)
    data = res.get_json()
    assert res.status_code == 200

    # Validate DB and emitted message
    with test_app.app_context():
        msg = Message.query.filter_by(receiver_id=caregiver_id).first()
        assert msg is not None
        assert msg.priority == "High"
        assert f"Emergency Call from {senior_name}" in msg.content

    


def test_emergency_call_emit_failure(client, senior_token):
    with patch("backend.routes.emergency.socketio.emit", side_effect=Exception("Emit Failed")):
        res = client.post("/api/v1/emergency/", headers=senior_token)
        data = res.get_json()
        assert res.status_code == 200
        assert "jitsi_url" in data
        assert "room" in data















































































































































































































# import pytest
# from flask_jwt_extended import create_access_token
# from app import create_app
# from backend.models import db, User, Role, senior_association

# @pytest.fixture(scope="module")
# def app():
#     app = create_app()
#     app.config['TESTING'] = True
#     app.config['SQLALCHEMY_DATABASE_URI'] = 'sqlite:///:memory:'
#     app.config['JWT_SECRET_KEY'] = 'test-secret'
#     app.config['WTF_CSRF_ENABLED'] = False

#     with app.app_context():
#         db.create_all()

#         # Create roles
#         senior_role = Role.query.filter_by(name="senior").first()
#         if not senior_role:
#             senior_role = Role(name="senior")
#             db.session.add(senior_role)

#         caregiver_role = Role.query.filter_by(name="caregiver").first()
#         if not caregiver_role:
#             caregiver_role = Role(name="caregiver")
#             db.session.add(caregiver_role)

#         db.session.commit()

#         # Create senior and caregiver users
#         senior = User(username="senior", email="senior@example.com", password="test", role_id=senior_role.id)
#         caregiver = User(username="caregiver", email="caregiver@example.com", password="test", role_id=caregiver_role.id)
#         db.session.add_all([senior, caregiver])
#         db.session.commit()

#         # Add relationship to senior_association
#         db.session.execute(senior_association.insert().values(
#             senior_id=senior.id,
#             related_id=caregiver.id,
#             relation_type="caregiver"
#         ))
#         db.session.commit()

#     yield app

#     with app.app_context():
#         db.drop_all()

# @pytest.fixture
# def client(app):
#     return app.test_client()

# @pytest.fixture
# def senior_token(app):
#     with app.app_context():
#         user = User.query.filter_by(email="senior@example.com").first()
#         return create_access_token(identity=user.id)

# def test_emergency_call(client, senior_token):
#     headers = {'Authorization': f'Bearer {senior_token}'}
#     response = client.post("/emergency/", headers=headers)
#     assert response.status_code == 200
#     data = response.get_json()
#     assert "room" in data
#     assert data["room"].startswith("senior-")
#     assert "jitsi_url" in data
#     assert data["jitsi_url"].startswith("https://meet.jit.si/")



