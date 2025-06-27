from flask_sqlalchemy import SQLAlchemy
from flask_security import UserMixin, RoleMixin
import uuid
from datetime import datetime

db = SQLAlchemy()


# Role table
class Role(db.Model, RoleMixin):
    id = db.Column(db.Integer, primary_key=True)
    name = db.Column(db.String(80), unique=True)
    description = db.Column(db.String(255))


# User table
class User(db.Model, UserMixin):
    id = db.Column(db.Integer, primary_key=True)
    username = db.Column(db.String(100), unique=True, nullable=False)
    email = db.Column(db.String(120), unique=True, nullable=False)
    password = db.Column(db.String(255), nullable=False)
    contact_number = db.Column(db.String(15), nullable=True)
    flagged = db.Column(db.Boolean, default=False)
    role_id = db.Column(db.Integer, db.ForeignKey("role.id"), nullable=False)

    profile_pic = db.Column(db.String(255), nullable=True, default='/static/profile-placeholder.png')  # URL to the profile picture
    caregiver_id = db.Column(db.Integer, db.ForeignKey('user.id'), nullable=True)  # For one-to-many caregiver-senior

    fs_uniquifier = db.Column(
        db.String(64), unique=True, nullable=False, default=lambda: str(uuid.uuid4())
    )
    role = db.relationship("Role", backref="users", lazy=True)

    # Relationship for caregiver to seniors
    seniors = db.relationship('User', backref=db.backref('caregiver', remote_side=[id]), lazy='dynamic')


# for storing Revoked tokens
class RevokedToken(db.Model):
    """Model to store revoked JWT tokens"""

    id = db.Column(db.Integer, primary_key=True)
    jti = db.Column(db.String(36), unique=True, nullable=False)
    created_at = db.Column(db.DateTime, default=datetime.utcnow)

    @classmethod
    def is_revoked(cls, jti):
        return db.session.query(cls.id).filter_by(jti=jti).scalar() is not None
