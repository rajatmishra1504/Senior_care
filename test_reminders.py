import pytest
from flask_jwt_extended import create_access_token
from backend.models import db, User, Events, Reminder
from datetime import datetime, timedelta, timezone
from test_auth import test_app

@pytest.fixture
def client(test_app):
    return test_app.test_client()

    
@pytest.fixture
def senior_token(test_app):
    with test_app.app_context():
        senior = User.query.filter_by(email='senior@gmail.com').first()
        token = create_access_token(identity=str(senior.id))
        return {'Authorization': f'Bearer {token}'}
    

@pytest.fixture
def create_event(test_app):
    with test_app.app_context():
        senior = User.query.filter_by(email='senior@gmail.com').first()
        event = Events(
            title='Doctor Appointment',
            description='Annual check-up',
            timestamp=datetime.now(timezone.utc) + timedelta(hours=1),
            city='Mumbai'
        )
        db.session.add(event)
        db.session.commit()
        return event.id
    
# Test Cases

# Adding a reminder successfully for an event
def test_add_reminder_success(client, senior_token, create_event):
    payload = {"id": create_event}
    response = client.post('/api/v1/reminders/add', json=payload, headers=senior_token)
    assert response.status_code == 200
    assert 'reminder_id' in response.get_json()


# Adding a reminder for an event that does not exist
def test_add_reminder_event_not_found(client, senior_token):
    payload = {"id": 9999}
    response = client.post('/api/v1/reminders/add', json=payload, headers=senior_token)
    assert response.status_code == 404
    assert response.get_json()['error'] == "Event not found"


# Getting reminders for a senior user
def test_get_reminders(client, senior_token):
    response = client.get('/api/v1/reminders/', headers=senior_token)
    assert response.status_code == 200
    assert 'upcoming_reminders' in response.get_json()


# Marking a reminder as inactive
def test_mark_reminder_inactive(client, senior_token, test_app):
    with test_app.app_context():
        senior = User.query.filter_by(email='senior@gmail.com').first()
        reminder = Reminder.query.filter_by(senior_id=senior.id).first()

    response = client.post(f'/api/v1/reminders/inactive/{reminder.id}', headers=senior_token)
    assert response.status_code == 200
    assert response.get_json()['message'] == "Reminder set to inactive."


# Marking a reminder as done
def test_mark_reminder_done(client, senior_token, test_app):
    with test_app.app_context():
        senior = User.query.filter_by(email='senior@gmail.com').first()
        reminder = Reminder.query.filter_by(senior_id=senior.id).first()

    response = client.post(f'/api/v1/reminders/done/{reminder.id}', headers=senior_token)
    assert response.status_code == 200
    assert response.get_json()['message'] == "Reminder marked as done."

# Marking a reminder as done when it does not exist
def test_mark_reminder_not_found(client, senior_token):
    response = client.post('/api/v1/reminders/done/9999', headers=senior_token)
    assert response.status_code == 404
    assert response.get_json()['error'] == "Reminder not found"


# Getting reminders without a token
def test_get_reminders_no_token(client):
    response = client.get('/api/v1/reminders/')
    assert response.status_code == 401
