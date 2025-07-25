import pytest
from flask_jwt_extended import create_access_token
from backend.models import User
from test_auth import test_app


@pytest.fixture
def client(test_app):
    return test_app.test_client()

@pytest.fixture
def senior_token(test_app):
    with test_app.app_context():
        user = User.query.filter_by(email='senior@gmail.com').first()
        token = create_access_token(identity=str(user.id))
    return {'Authorization': f'Bearer {token}'}

@pytest.fixture
def caregiver_token(test_app):
    with test_app.app_context():
        user = User.query.filter_by(email='caregiver@gmail.com').first()
        token = create_access_token(identity=str(user.id))
    return {'Authorization': f'Bearer {token}'}



def test_get_user_me(client, senior_token):
    response = client.get('/api/v1/user/me', headers=senior_token)
    assert response.status_code == 200
    assert response.get_json()['username'] == 'senioruser'



def test_get_appointments_empty(client, senior_token):
    res = client.get('/api/v1/user/appointments', headers=senior_token)
    assert res.status_code == 200
    assert res.get_json()['appointments'] == []



def test_get_reminders_empty(client, senior_token):
    res = client.get('/api/v1/user/reminders', headers=senior_token)
    assert res.status_code == 200
    assert res.get_json()['reminders'] == []



def test_get_user_messages_missing_param(client, senior_token):
    res = client.get('/api/v1/user/messages/user', headers=senior_token)
    assert res.status_code == 400
    assert 'Missing' in res.get_json()['error']



def test_get_system_messages_empty(client, senior_token):
    res = client.get('/api/v1/user/messages/system', headers=senior_token)
    assert res.status_code == 200
    assert res.get_json()['messages'] == []



def test_get_senior_dashboard(client, senior_token, test_app):
    with test_app.app_context():
        senior = User.query.filter_by(email='senior@gmail.com').first()
        res = client.get(f'/api/v1/user/senior-dashboard/{senior.id}', headers=senior_token)
        assert res.status_code == 200
        assert res.get_json()['username'] == 'senioruser'



def test_get_caregiver_dashboard(client, caregiver_token, test_app):
    with test_app.app_context():
        caregiver = User.query.filter_by(email='caregiver@gmail.com').first()
        res = client.get(f'/api/v1/user/caregiver-dashboard/{caregiver.id}', headers=caregiver_token)
        assert res.status_code == 200
        assert res.get_json()['username'] == 'caregiveruser'



# Senior accessing their own dashboard.
def test_senior_dashboard_authorized(client, senior_token):
    res = client.get('/api/v1/user/senior-dashboard', headers=senior_token)
    assert res.status_code == 200



# caregiver accessing their own dashboard.
def test_caregiver_dashboard_authorized(client, caregiver_token):
    res = client.get('/api/v1/user/caregiver-dashboard', headers=caregiver_token)
    assert res.status_code == 200



# Caregiver trying to access senior dashboard.
def test_senior_dashboard_unauthorized(client, caregiver_token):
    res = client.get('/api/v1/user/senior-dashboard', headers=caregiver_token)
    assert res.status_code == 403



# Senior trying to access caregiver dashboard.
def test_caregiver_dashboard_unauthorized(client, senior_token):
    res = client.get('/api/v1/user/caregiver-dashboard', headers=senior_token)
    assert res.status_code == 403




















