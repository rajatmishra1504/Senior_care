import pytest
from flask_jwt_extended import create_access_token
from backend.models import db, User, Message
from datetime import datetime, timezone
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
def caregiver_token(test_app):
    with test_app.app_context():
        caregiver = User.query.filter_by(email='caregiver@gmail.com').first()
        token = create_access_token(identity=caregiver.id)
        token = create_access_token(identity=str(caregiver.id))
        return {'Authorization': f'Bearer {token}'}


# Test Cases

# Caregiver sending a message to a senior
def test_send_message_caregiver_to_senior_success(client, caregiver_token, test_app):
    with test_app.app_context():
        receiver = User.query.filter_by(email='senior@gmail.com').first()
    payload = {
        'receiver_id': receiver.id,
        'content': 'Hello, this is a test message to senior.',
        'priority': 'High'
    }
    
    response = client.post('/api/v1/messages/chat/send', json=payload, headers=caregiver_token)
    assert response.status_code == 201
    assert response.get_json()['msg'] == "Message sent successfully"

# Senior sending a message to a caregiver
def test_send_message_senior_to_caregiver_success(client, senior_token, test_app):
    with test_app.app_context():
        receiver = User.query.filter_by(email='caregiver@gmail.com').first()
    payload = {
        'receiver_id': receiver.id,
        'content': 'Hello, this is a test message to caregiver.',
        'priority': 'High'
    }
    
    response = client.post('/api/v1/messages/chat/send', json=payload, headers=senior_token)
    assert response.status_code == 201
    assert response.get_json()['msg'] == "Message sent successfully"


# Sending a message with missing fields
def test_send_message_missing_fields(client, caregiver_token):
    payload = {
        'content': 'Missing receiver_id'
    }

    response = client.post('/api/v1/messages/chat/send', json=payload, headers=caregiver_token)
    assert response.status_code == 400
    assert response.get_json()['msg'] == "Missing required fields"

# Fetch all chat messages between sender (senior- logged-in user) and receiver (test user)
def test_get_messages_with_user(client, senior_token, test_app):
    with test_app.app_context():
        receiver = User.query.filter_by(email='testuser@gmail.com').first()


    response = client.get(f'/api/v1/messages/chat/{receiver.id}', headers=senior_token)
    assert response.status_code == 200
    assert isinstance(response.get_json(), list)


# Marking a message as read by the senior send by a caregiver
def test_mark_message_as_read(client, senior_token, test_app):
    with test_app.app_context():
        sender = User.query.filter_by(email='caregiver@gmail.com').first()
        receiver = User.query.filter_by(email='senior@gmail.com').first()

        # Adding a new message
        message = Message(
            sender_id=sender.id,
            receiver_id=receiver.id,
            content="Mark this as read",
            timestamp=datetime.now(timezone.utc),
            is_read=False
        )
        db.session.add(message)
        db.session.flush()  # Ensure message has an ID    # (At this point, SQLAlchemy knows about the object, but hasn't sent it to the database yet. SQLAlchemy executes the INSERT statement immediately and assigns the database generated ID (message.id).)   #flush()- Executes the SQL immediately.

        message_id = message.id
        db.session.commit()
   
    response = client.post(f'/api/v1/messages/chat/read/{message_id}', headers=senior_token)
    assert response.status_code == 200
    assert response.get_json()['msg'] == "Message marked as read"

# Fetching conversations for the senior user
def test_get_conversations_senior(client, senior_token):
    response = client.get('/api/v1/messages/conversations', headers=senior_token)
    assert response.status_code == 200
    assert isinstance(response.get_json(), list)














































