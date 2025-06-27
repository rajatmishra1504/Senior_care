from backend.models import db, Role


def create_initial_data(app):
    with app.app_context():
        db.create_all()

        # Create roles if they don't exist
        roles = {
            "family": "Family Member role",
            "caregiver": "Caregiver Professional",
            "senior": "Senior Citizen",
        }

        for role_name, description in roles.items():
            role = Role.query.filter_by(name=role_name).first()
            if not role:
                role = Role(name=role_name, description=description)
                db.session.add(role)

        db.session.commit()  # Commit changes
