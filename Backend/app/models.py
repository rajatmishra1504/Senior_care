from app.extensions import db
from flask_login import UserMixin
from werkzeug.security import generate_password_hash, check_password_hash

caregiver_senior = db.Table(
    "caregiver_senior",
    db.Column("caregiver_id", db.Integer, db.ForeignKey("users.id")),
    db.Column("senior_id", db.Integer, db.ForeignKey("users.id"))
)


class User(UserMixin, db.Model):
    __tablename__ = "users"

    id = db.Column(db.Integer, primary_key=True)
    email = db.Column(db.String(120), unique=True, nullable=False)
    phone_number = db.Column(db.String(10), nullable=False)
    password_hash = db.Column(db.String(128))
    role = db.Column(db.String(20), nullable=False)

    
    seniors = db.relationship(
        "User",
        secondary="caregiver_senior",
        primaryjoin=(id == caregiver_senior.c.caregiver_id),
        secondaryjoin=(id == caregiver_senior.c.senior_id),
        backref="caregivers"
    )

    def set_password(self, password):
        self.password_hash = generate_password_hash(password)

    def check_password(self, password):
        return check_password_hash(self.password_hash, password)

    def is_senior(self):
        return self.role == "senior"



class Reminder(db.Model):
    id = db.Column(db.Integer, primary_key=True)
    user_id = db.Column(db.Integer, nullable=False)  # To associate reminders with users
    title = db.Column(db.String(120), nullable=False)
    message = db.Column(db.Text, nullable=False)
    date = db.Column(db.String(20), nullable=False)  # 'YYYY-MM-DD'
    time = db.Column(db.String(10), nullable=False)  # 'HH:MM'
    audio_path = db.Column(db.String(200), nullable=False)

