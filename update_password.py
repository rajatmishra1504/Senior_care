from backend import create_app
from backend.models import User, db
from flask_security.utils import hash_password

app = create_app()

with app.app_context():
    # Update the password for user 'sh' to something simple
    user = User.query.filter_by(username='sh').first()
    if user:
        simple_password = "pass"
        hashed_password = hash_password(simple_password)
        user.password = hashed_password
        db.session.commit()
        print(f"Updated password for user 'sh' (email: {user.email}) to: {simple_password}")
        print(f"Hash: {hashed_password}")
    else:
        print("User 'sh' not found")
