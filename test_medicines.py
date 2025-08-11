import pytest
from flask_jwt_extended import create_access_token
from backend.models import db, User, Role, MedicineManager, senior_association
from test_auth import test_app

@pytest.fixture
def client(test_app):
    return test_app.test_client()

@pytest.fixture
def auth_headers(test_app):
    with test_app.app_context():
        user = User.query.filter_by(email='testuser@gmail.com').first()
        token = create_access_token(identity=str(user.id))
        return {'Authorization': f'Bearer {token}'}
    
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

#Adding a medicine for a senior by a caregiver
def test_add_medicine_success(client, caregiver_token, test_app):
    with test_app.app_context():
        senior = User.query.filter_by(email='senior@gmail.com').first()
    payload = {
        "senior_id": senior.id,
        "name": "Paracetamol",
        "description": "Take twice daily",
        "no_of_days": 5,
        "purpose": "Fever"
    }
    response = client.post('/api/v1/medicines/add', json=payload, headers=caregiver_token)
    assert response.status_code == 201
    data = response.get_json()
    assert data['message'] == "Medicine added."
    assert 'medicine_id' in data


# Adding a medicine for a senior who does not exist
def test_add_medicine_invalid_senior(client, caregiver_token):
    payload = {
        "senior_id": 99999,  # This ID does not exist
        "name": "Dulcolax",
        "no_of_days": 3
    }
    response = client.post('/api/v1/medicines/add', json=payload, headers=caregiver_token)
    assert response.status_code == 404
    assert response.get_json()['error'] == "Senior not found."



# Adding a medicine for a senior by a user who is not a caregiver
def test_add_medicine_not_assigned_caregiver(client, auth_headers, test_app):
    with test_app.app_context():
        senior = User.query.filter_by(email='senior@gmail.com').first()
    payload = {
        "senior_id": senior.id,
        "name": "Aspirin",
        "no_of_days": 10
    }
    response = client.post('/api/v1/medicines/add', json=payload, headers=auth_headers)
    assert response.status_code == 403
    assert response.get_json()['error'] == "Only caregivers can add medicines."
# It Blocked at Role Check (is_caregiver)
# Test that non-caregiver roles cannot access this endpoint



# Adding a medicine by unauthorized user
# A senior user themselves tries to add a medicine for themselves
def test_add_medicine_unauthorized_role(client, senior_token, test_app):
    with test_app.app_context():
        senior = User.query.filter_by(email='senior@gmail.com').first()
    payload = {
        "senior_id": senior.id,
        "name": "Cough Syrup",
        "no_of_days": 7
    }
    response = client.post('/api/v1/medicines/add', json=payload, headers=senior_token)
    assert response.status_code == 403
    assert response.get_json()['error'] == "Only caregivers can add medicines."
# Blocked at Role Check (is_caregiver)
# Test that even seniors (who are valid system users) cannot add medicines


# Fetching Medicines as Senior User
def test_get_medicines_as_senior(client, senior_token):
    response = client.get('/api/v1/medicines/', headers=senior_token)
    assert response.status_code == 200
    data = response.get_json()
    assert 'medicines' in data
    assert isinstance(data['medicines'], list)


# Fetching Medicines as Caregiver User
def test_get_medicines_as_caregiver(client, caregiver_token):
    response = client.get('/api/v1/medicines/', headers=caregiver_token)
    assert response.status_code == 200
    data = response.get_json()
    assert 'medicines' in data
    assert isinstance(data['medicines'], list)


#  Deleting a Medicine (Medicine Not Found)
def test_remove_medicine_not_found(client, caregiver_token):
    response = client.delete('/api/v1/medicines/remove/2000', headers=caregiver_token)
    assert response.status_code == 404
    assert response.get_json()['error'] == "Medicine not found."








































# def test_remove_medicine_authorized(client, caregiver_token, test_app):
#     with test_app.app_context():
#         # medicine = MedicineManager.query.first()
#         senior = User.query.filter_by(email='senior@gmail.com').first()
#         caregiver = User.query.filter_by(email='caregiver@gmail.com').first()

#         # Patch get_caregivers for senior
#         senior.get_caregivers = lambda: [caregiver]
    
#     # First Adding Medicine
#     payload = {
#         "senior_id": senior.id,
#         "name": "Test Medicine Remove",
#         "no_of_days": 3
#     }
#     headers = caregiver_token.copy()
#     headers['Content-Type'] = 'application/json'

#     add_response = client.post('/api/v1/medicines/add', json=payload, headers=headers)
#     assert add_response.status_code == 201  # Ensure it was added successfully
#     medicine_id = add_response.get_json()['medicine_id']

#     # Now Removing the same medicine
#     remove_response = client.delete(f'/api/v1/medicines/remove/{medicine_id}', headers=caregiver_token)
#     assert remove_response.status_code == 200
#     assert remove_response.get_json()['message'] == "Medicine removed."




# def test_remove_medicine_unauthorized(client, auth_headers, test_app):
#     with test_app.app_context():
#         senior = User.query.filter_by(email='senior@gmail.com').first()
#         medicine = MedicineManager(
#             senior_id=senior.id,
#             caregiver_id=senior.id,
#             name="Test Medicine",
#             no_of_days=3
#         )
#         db.session.add(medicine)
#         db.session.commit()
#     response = client.delete(f'/api/v1/medicines/remove/{medicine.id}', headers=auth_headers)
#     assert response.status_code == 403
#     assert response.get_json()['error'] == "Not authorized to remove this medicine."





