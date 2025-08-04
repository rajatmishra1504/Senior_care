"""
Simple test script to create some test users and test the new invitation system.
Run this in Flask shell to create test data.
"""

from backend.models import db, User, Role
from flask_security import hash_password

def create_test_users():
    """Create test users for demonstration"""
    
    # Check if roles exist, create if not
    senior_role = Role.query.filter_by(name='senior').first()
    if not senior_role:
        senior_role = Role(name='senior', description='Senior user')
        db.session.add(senior_role)
    
    family_role = Role.query.filter_by(name='family').first()
    if not family_role:
        family_role = Role(name='family', description='Family member')
        db.session.add(family_role)
    
    caregiver_role = Role.query.filter_by(name='caregiver').first()
    if not caregiver_role:
        caregiver_role = Role(name='caregiver', description='Caregiver')
        db.session.add(caregiver_role)
    
    # Create test senior
    senior = User.query.filter_by(email='senior@test.com').first()
    if not senior:
        senior = User(
            username='TestSenior',
            email='senior@test.com',
            password=hash_password('password123'),
            role_id=senior_role.id
        )
        db.session.add(senior)
    
    # Create test family member
    family = User.query.filter_by(email='family@test.com').first()
    if not family:
        family = User(
            username='TestFamily',
            email='family@test.com',
            password=hash_password('password123'),
            role_id=family_role.id
        )
        db.session.add(family)
    
    # Create test caregiver
    caregiver = User.query.filter_by(email='caregiver@test.com').first()
    if not caregiver:
        caregiver = User(
            username='TestCaregiver',
            email='caregiver@test.com',
            password=hash_password('password123'),
            role_id=caregiver_role.id
        )
        db.session.add(caregiver)
    
    db.session.commit()
    print("Test users created successfully!")
    print("Senior: senior@test.com / password123")
    print("Family: family@test.com / password123")
    print("Caregiver: caregiver@test.com / password123")

if __name__ == "__main__":
    print("Test data creation script. Run this in Flask shell context.")
