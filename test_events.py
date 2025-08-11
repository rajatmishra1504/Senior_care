import pytest
from flask_jwt_extended import create_access_token
from backend.models import User, db
from datetime import datetime, timedelta
from backend.models import Events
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
def future_event(test_app):
    # Fixture to create a future event for testing.
    with test_app.app_context():
        timestamp = datetime.utcnow() + timedelta(days=1)
        event = Events(
            title='Test Event',
            description='Test Description',
            timestamp=timestamp,
            location='virtual',
            city='Mumbai'
        )
        db.session.add(event)
        db.session.commit()
        yield event
        db.session.delete(event)
        db.session.commit()

def test_get_events(client, senior_token, future_event):
    # Test = GET /api/v1/events/
    res = client.get('/api/v1/events/', headers=senior_token)
    assert res.status_code == 200
    assert any(e['id'] == future_event.id for e in res.json['events'])


def test_accept_event(client, senior_token, future_event):
    # Test = POST /api/v1/events/accept/<event_id>
    res = client.post(f'/api/v1/events/accept/{future_event.id}', headers=senior_token)
    assert res.status_code == 201
    assert res.json['message'] == 'Event accepted and reminder set.'


def test_accept_event_twice(client, test_app, senior_token):
    # First an event is added
    event_data = {
        'title': 'Dance Workshop',
        'description': 'Classical dance class',
        'timestamp': datetime.utcnow().replace(microsecond=0).isoformat(),
        'location': 'Community Hall',
        'city': 'Mumbai'
    }
    add_response = client.post('/api/v1/events/add', json=event_data, headers=senior_token)
    assert add_response.status_code == 200 or add_response.status_code == 201
    event_id = add_response.get_json()['event_id']

   
    accept_response_1 = client.post(f'/api/v1/events/accept/{event_id}', headers=senior_token)
    assert accept_response_1.status_code == 201
    assert 'Event accepted' in accept_response_1.get_json()['message']

    
    accept_response_2 = client.post(f'/api/v1/events/accept/{event_id}', headers=senior_token)
    assert accept_response_2.status_code == 200
    assert 'already accepted' in accept_response_2.get_json()['message']


def test_get_accepted_events(client, senior_token):
    # Test = GET /api/v1/events/accepted
    res = client.get('/api/v1/events/accepted', headers=senior_token)
    assert res.status_code == 200
    assert 'accepted events' in res.json
    assert isinstance(res.json['accepted events'], list)


def test_mark_event_done(client, test_app, senior_token):
    # New event is created
    event_data = {
        'title': 'Health Talk',
        'description': 'Discussion on elderly health',
        'timestamp': datetime.utcnow().replace(microsecond=0).isoformat(),
        'location': 'virtual',
        'city': 'Delhi'
    }
    add_response = client.post('/api/v1/events/add', json=event_data, headers=senior_token)
    assert add_response.status_code == 200 or add_response.status_code == 201
    event_id = add_response.get_json()['event_id']

    # First accept the event
    accept_response = client.post(f'/api/v1/events/accept/{event_id}', headers=senior_token)
    assert accept_response.status_code == 201

    # Now mark it as done
    done_response = client.post(f'/api/v1/events/done/{event_id}', headers=senior_token)
    assert done_response.status_code == 200
    assert 'marked as done' in done_response.get_json()['message']



def test_cancel_event(client, senior_token, future_event):
    # Test = POST /api/v1/events/cancel/<event_id>
    # Accept event again before cancelling
    client.post(f'/api/v1/events/accept/{future_event.id}', headers=senior_token)
    res = client.post(f'/api/v1/events/cancel/{future_event.id}', headers=senior_token)
    assert res.status_code == 200
    assert res.json['message'] == 'Associated reminders deleted.'



def test_add_event(client, senior_token):
    # Test = POST /api/v1/events/add 
    # creating a virtual event with required fields
    future_time = (datetime.utcnow() + timedelta(days=2)).replace(microsecond=0).isoformat()
    data = {
        'title': 'Added Event',
        'description': 'This is a test virtual event.',
        'timestamp': future_time,
        'location': 'virtual',
        'city': 'Mumbai'
    }
    res = client.post('/api/v1/events/add', headers=senior_token, json=data)
    assert res.status_code == 200
    assert 'event_id' in res.json
    assert res.json['message'] == 'Event created'




















































# # If want to clean up the event after creating it
# # def test_add_event(client, senior_token, test_app):
# #     future_time = (datetime.utcnow() + timedelta(days=2)).replace(microsecond=0).isoformat()
# #     data = {
# #         "title": "Added Event",
# #         "description": "This is a test virtual event.",
# #         "timestamp": future_time,
# #         "location": "virtual"
# #     }
# #     res = client.post("/api/v1/events/add", headers=senior_token, json=data)
# #     assert res.status_code == 200
# #     event_id = res.json["event_id"]

# #     # Cleanup
# #     with test_app.app_context():
# #         from backend.models import Events
# #         event = Events.query.get(event_id)
# #         if event:
# #             db.session.delete(event)
# #             db.session.commit()




