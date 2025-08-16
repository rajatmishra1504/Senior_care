from backend import create_app
from backend.models import User, db
import bcrypt

app = create_app()

with app.app_context():
    # Create a test user with known password
    test_username = "testuser_voice"
    test_password = "testpass123"
    test_email = "test_voice@test.com"
    
    # Check if user already exists
    existing_user = User.query.filter_by(username=test_username).first()
    if existing_user:
        print(f"User {test_username} already exists")
        # Update password
        hashed_password = bcrypt.hashpw(test_password.encode('utf-8'), bcrypt.gensalt()).decode('utf-8')
        existing_user.password = hashed_password
        db.session.commit()
        print(f"Password updated for {test_username}")
    else:
        # Create new user
        hashed_password = bcrypt.hashpw(test_password.encode('utf-8'), bcrypt.gensalt()).decode('utf-8')
        new_user = User(
            username=test_username,
            email=test_email,
            password=hashed_password,
            role="senior"
        )
        db.session.add(new_user)
        db.session.commit()
        print(f"Created new user: {test_username} with password: {test_password}")
    
    print(f"Test credentials: username={test_username}, password={test_password}")
