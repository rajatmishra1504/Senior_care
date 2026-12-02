import pytest
from flask_jwt_extended import create_access_token
from app import create_app
from backend.models import User, Role, db, senior_association
from flask_security.utils import hash_password


@pytest.fixture(scope='module')
def test_app():
    app = create_app()
    app.config['TESTING'] = True
    app.config['SQLALCHEMY_DATABASE_URI'] = 'sqlite:///:memory:'
    app.config['WTF_CSRF_ENABLED'] = False
    app.config['JWT_SECRET_KEY'] = 'test-secret'

    with app.app_context():
        db.create_all()
        
        # Role is created
        for role_name in ['senior', 'caregiver', 'family']:
            if not Role.query.filter_by(name=role_name).first():
                db.session.add(Role(name=role_name))
        db.session.commit()

        senior_role = Role.query.filter_by(name='senior').first()
        caregiver_role = Role.query.filter_by(name='caregiver').first()
        family_role = Role.query.filter_by(name='family').first()


        # Adding senior user if it doesn't exists
        senior = User.query.filter_by(email='senior@gmail.com').first()
        if not senior:
            senior = User(
                username='senioruser',
                email='senior@gmail.com',
                password=hash_password('senior'),
                role_id=senior_role.id,
            )
            db.session.add(senior)

        # Adding caregiver user if it doesn't exists
        caregiver = User.query.filter_by(email='caregiver@gmail.com').first()
        if not caregiver:
            caregiver = User(
                username='caregiveruser',
                email='caregiver@gmail.com',
                password=hash_password('caregiver'),
                role_id=caregiver_role.id,
            )
            db.session.add(caregiver)

        # Adding caregiver user if it doesn't exists
        family = User.query.filter_by(email='family@gmail.com').first()
        if not family:
            family = User(
                username='familyuser',
                email='family@gmail.com',
                password=hash_password('family'),
                role_id=caregiver_role.id,
            )
            db.session.add(family)
        
        # Adding  test user if it doesn't exists
        testuser = User.query.filter_by(email='testuser@gmail.com').first()
        if not testuser:
            testuser = User(
                username='testuser',
                email='testuser@gmail.com',
                password=hash_password('testuser'),
                role_id=senior_role.id,
            )
            db.session.add(testuser)
        
        db.session.commit()

        # Users created by older test runs may carry another hash format
        for email, pw in [('senior@gmail.com', 'senior'), ('caregiver@gmail.com', 'caregiver'),
                          ('family@gmail.com', 'family'), ('testuser@gmail.com', 'testuser')]:
            u = User.query.filter_by(email=email).first()
            if u:
                u.password = hash_password(pw)
        db.session.commit()

        # Adding relationship to senior_association
        db.session.execute(senior_association.insert().values(
            senior_id=senior.id,
            related_id=caregiver.id,
            relation_type='caregiver'
        ))
        db.session.commit()

    yield app

    with app.app_context():
        db.drop_all()
  


@pytest.fixture
def client(test_app):
    return test_app.test_client()


@pytest.fixture
def auth_headers(test_app):
    with test_app.app_context():
        user = User.query.filter_by(email='testuser@gmail.com').first()
        token = create_access_token(identity=str(user.id))
        return {'Authorization': f'Bearer {token}'}


def test_login_success(client):
    response = client.post('/api/v1/auth/login', json={
        'email': 'testuser@gmail.com',
        'password': 'testuser'
    })
    assert response.status_code == 200
    data = response.get_json()
    assert 'access_token' in data
    assert 'refresh_token' in data
    assert data['role'] == 'senior'


def test_login_failure(client):
    response = client.post('/api/v1/auth/login', json={
        'email': 'testuser@gmail.com',
        'password': 'user06'
    })
    assert response.status_code == 401


def test_user_profile_authorized(client, auth_headers):
    res = client.get('/api/v1/user/me', headers=auth_headers)
    assert res.status_code == 200
    assert 'username' in res.get_json()


def test_user_profile_unauthorized(client):
    res = client.get('/api/v1/user/me')
    assert res.status_code == 401



























