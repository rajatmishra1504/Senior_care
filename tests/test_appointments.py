import pytest
from datetime import datetime, timedelta
from flask_jwt_extended import create_access_token
from backend.models import User, Appointments, Reminder, db, Role
from test_auth import test_app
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


def create_appointment(client, senior_token, participant_id):
    payload = {
        "title": "Doctor Visit",
        "description": "Routine checkup",
        "timestamp": (datetime.utcnow() + timedelta(days=1)).isoformat(),
        "location": "physical",
        "participants": participant_id
    }
    return client.post("/api/v1/appointments/add", json=payload, headers=senior_token)


def test_add_appointment_success(client, test_app, senior_token):
    with test_app.app_context():
        user = User.query.filter_by(email="senior@gmail.com").first()

    res = create_appointment(client, senior_token, [user.id])

    assert res.status_code == 201  # created
    data = res.get_json()
    assert "appointment_id" in data


# Missing required fields
def test_add_appointment_missing_fields(client, senior_token):
    # Missing title and timestamp
    payload = {
        "location": "clinic",
        "participants": []
    }
    res = client.post("/api/v1/appointments/add", json=payload, headers=senior_token)
    assert res.status_code == 400
    assert "error" in res.get_json()
    assert res.get_json()["error"] == "Title and datetime are required"
    

def test_add_virtual_appointment_link(client, test_app, senior_token):
    with test_app.app_context():
        user = User.query.filter_by(email="senior@gmail.com").first()

        payload = {
            "title": "Virtual Meeting",
            "description": "Zoom call",
            "timestamp": (datetime.utcnow() + timedelta(days=2)).isoformat(),
            "location": "virtual",
            "participants": [user.id]
        }
        res = client.post("/api/v1/appointments/add", json=payload, headers=senior_token)
        data = res.get_json()
        assert res.status_code == 201
        appointment = Appointments.query.get(data["appointment_id"])
        assert appointment.link.startswith("https://meet.jit.si/")


# Fetching user's appointments
def test_get_appointments_success(client, test_app, senior_token):
    with test_app.app_context():
        user = User.query.filter_by(email="senior@gmail.com").first()
        
    # Add an appointment first
    create_appointment(client, senior_token, [user.id])
    res = client.get("/api/v1/appointments/", headers=senior_token)
    assert res.status_code == 200
    assert "upcoming_appointments" in res.get_json()


# Cancel by participant
def test_cancel_appointment_success(client, test_app, senior_token):
    with test_app.app_context():
        # Get the user from DB (must match token identity)
        user = User.query.filter_by(email="senior@gmail.com").first()
        assert user is not None

        # Create appointment with this user as participant
        response = create_appointment(client, senior_token, [user.id])
        assert response.status_code == 201

        appointment_id = response.get_json()["appointment_id"]

        # Cancel the appointment
        cancel_response = client.post(f"/api/v1/appointments/cancel/{appointment_id}", headers=senior_token)

        assert cancel_response.status_code == 200
        assert cancel_response.get_json()["message"] == "Appointment and associated reminders deleted."



#Attempt cancel by non-participant
def test_cancel_appointment_unauthorized(client, test_app, senior_token):
    with test_app.app_context():
        role = Role.query.filter_by(name="Senior").first()
        if not role:
            role = Role(name="Senior")
            db.session.add(role)
            db.session.commit()
        # Create a user who is NOT the one authenticated
        other_user = User(
            username="notme",
            email="notme@gmail.com",
            password=generate_password_hash("notme"),
            role_id=role.id
        )
        db.session.add(other_user)
        db.session.commit()
        # Create an appointment with other_user as the ONLY participant
        appointment = Appointments(
            title="Unauthorized",
            timestamp=datetime.utcnow() + timedelta(days=1),
            location="physical",
            description="Invalid",
        )
        appointment.participants.append(other_user)
        db.session.add(appointment)
        db.session.commit()
        # Get the appointment ID after commit
        appointment_id = appointment.id
    # Attempt to cancel as senior_token (NOT a participant)
    res = client.post(f"/api/v1/appointments/cancel/{appointment_id}", headers=senior_token)
    assert res.status_code == 403
    assert res.get_json()["error"] == "Not authorized to cancel this appointment."



# Invalid appointment ID
def test_cancel_appointment_not_found(client, senior_token):
    res = client.post("/api/v1/appointments/cancel/99999", headers=senior_token)
    assert res.status_code == 404
    assert res.get_json()["error"] == "Appointment not found"



# Mark reminder done
def test_mark_appointment_reminder_done_success(client, test_app, senior_token):
    with test_app.app_context():
        user = User.query.filter_by(email="senior@gmail.com").first()
        res = create_appointment(client, senior_token, [user.id])
        appointment_id = res.get_json()["appointment_id"]

        # Set a reminder for that appointment
        reminder = Reminder(
            senior_id=user.id,
            title="Reminder Test",
            message="Complete",
            time=datetime.utcnow().time(),
            is_appointment=True,
            appointment_id=appointment_id,
            frequency="once",
            start_date=datetime.utcnow().date()
        )
        db.session.add(reminder)
        db.session.commit()

    done = client.post(f"/api/v1/appointments/done/{appointment_id}", headers=senior_token)
    assert done.status_code == 200
    assert done.get_json()["message"] == "Appointment reminder marked as done."



# No reminder found for user
def test_mark_appointment_reminder_done_not_found(client, senior_token):
    res = client.post("/api/v1/appointments/done/99999", headers=senior_token)
    assert res.status_code == 404
    assert res.get_json()["error"] == "Appointment reminder not found"



#Attempt mark_appointment_done by non-participant
def test_mark_appointment_done_unauthorized(client, test_app, senior_token):
    with test_app.app_context():
        role = Role.query.filter_by(name="senior").first()
        # Created a different user who will be the actual reminder owner
        real_user = User(
            username="RealUser",
            email="realuser@gmail.com",
            password=generate_password_hash("realuser"),
            role_id=role.id
        )
        db.session.add(real_user)
        db.session.commit()
        # Create an appointment and add real_user as a participant
        appointment = Appointments(
            title="Confidential Meeting",
            description="Private discussion",
            timestamp=datetime.utcnow() + timedelta(days=1),
            location="clinic"
        )
        appointment.participants.append(real_user)
        db.session.add(appointment)
        db.session.commit()
        # Create a reminder for real_user (which is not for senior_token user)
        reminder = Reminder(
            senior_id=real_user.id,
            title="Confidential Reminder",
            message="Don't share!",
            time=appointment.timestamp.time(),
            is_appointment=True,
            appointment_id=appointment.id,
            frequency="once",
            start_date=appointment.timestamp.date()
        )

        db.session.add(reminder)
        db.session.commit()
        # Get the appointment ID
        appointment_id = appointment.id
    # Now try to mark the reminder as done using senior_token (wrong user)
    res = client.post(f"/api/v1/appointments/done/{appointment_id}", headers=senior_token)
    # Should get 404: because no reminder for this user with this appointment_id
    assert res.status_code == 404
    assert res.get_json()["error"] == "Appointment reminder not found"
