from flask_sqlalchemy import SQLAlchemy
from flask_security import UserMixin, RoleMixin
import uuid
from datetime import datetime,timezone

db = SQLAlchemy()

senior_association = db.Table(
    #many to many relationship for both caregivers and family. Might not be strictly be needed for caregivers, but it's more uniform in my opinion
    'senior_association',
    db.Column('senior_id', db.Integer, db.ForeignKey('user.id'), primary_key=True),
    db.Column('related_id', db.Integer, db.ForeignKey('user.id'), primary_key=True),
    db.Column('relation_type', db.String(20), nullable=False),  # 'caregiver' or 'family'
    db.Column('specific_relation', db.String(50), nullable=True)  # 'son', 'father', 'grandfather', etc.
)

appointment_participants = db.Table(
    'appointment_participants',
    db.Column('appointment_id', db.Integer, db.ForeignKey('appointments.id'), primary_key=True),
    db.Column('user_id', db.Integer, db.ForeignKey('user.id'), primary_key=True)
)

class Role(db.Model, RoleMixin):
    #three roles:seniors, caregivers and family
    id = db.Column(db.Integer, primary_key=True)
    name = db.Column(db.String(80), unique=True)
    description = db.Column(db.String(255))


class User(db.Model, UserMixin):
    id = db.Column(db.Integer, primary_key=True)
    username = db.Column(db.String(100), unique=True, nullable=False)
    email = db.Column(db.String(120), unique=True, nullable=False)
    password = db.Column(db.String(255), nullable=False)
    contact_number = db.Column(db.String(15), nullable=True)
    flagged = db.Column(db.Boolean, default=False)
    location = db.Column(db.String(255), nullable=True)
    profile_pic = db.Column(db.String(255), nullable=True, default='/static/profile-placeholder.png')
    role_id = db.Column(db.Integer, db.ForeignKey("role.id"), nullable=False)
    role = db.relationship("Role", backref="users", lazy=True)
    
    # New fields for date of birth and address
    date_of_birth = db.Column(db.Date, nullable=True)
    city = db.Column(db.String(100), nullable=True)
    state = db.Column(db.String(100), nullable=True)
    country = db.Column(db.String(100), nullable=True)

    fs_uniquifier = db.Column(
        db.String(64), unique=True, nullable=False, default=lambda: str(uuid.uuid4())
    )

    related_seniors = db.relationship(
        'User',
        secondary=senior_association,
        primaryjoin=id == senior_association.c.related_id,
        secondaryjoin=id == senior_association.c.senior_id,
        backref='related_users'
    )
    def get_caregivers(self): #senior.get_caregivers() will get all caregivers for the senior. Similar for family members
        from sqlalchemy import and_
        return db.session.query(User).join(
            senior_association,
            and_(
                senior_association.c.related_id == User.id,
                senior_association.c.senior_id == self.id,
                senior_association.c.relation_type == 'caregiver'
            )
        ).all()

    def get_family_members(self):
        from sqlalchemy import and_
        return db.session.query(User).join(
            senior_association,
            and_(
                senior_association.c.related_id == User.id,
                senior_association.c.senior_id == self.id,
                senior_association.c.relation_type == 'family'
            )
        ).all()

class Reminder(db.Model):
    #for the reminders feature. If events or appointments are accepted, they will get added as a type of reminder
    id = db.Column(db.Integer, primary_key=True)
    senior_id = db.Column(db.Integer, db.ForeignKey('user.id'), nullable=False)
    title = db.Column(db.String(255), nullable=False)
    message = db.Column(db.String(255))
    time = db.Column(db.Time, nullable=False)
    #only if it is an event
    is_event = db.Column(db.Boolean, default=False)
    event_id = db.Column(db.Integer, db.ForeignKey('events.id'), nullable=True)
    event = db.relationship('Events', backref='linked_reminders')
    #only if it is an appointment
    is_appointment = db.Column(db.Boolean, default=False)
    appointment_id = db.Column(db.Integer, db.ForeignKey('appointments.id'), nullable=True)
    appointment = db.relationship('Appointments', backref='linked_reminders')

    frequency = db.Column(db.String(20), default='daily')
    is_active = db.Column(db.Boolean, default=True)
    is_done = db.Column(db.Boolean, default=False)
    start_date = db.Column(db.Date, default=lambda: datetime.now(timezone.utc))
    last_triggered = db.Column(db.DateTime, nullable=True)
    missed_count = db.Column(db.Integer, default=0)
    grace_period_minutes = db.Column(db.Integer, default=30)  # Grace period in minutes after deadline
    grace_period_notified = db.Column(db.Boolean, default=False)  # Track if caregiver was notified
    created_by = db.Column(db.Integer, db.ForeignKey('user.id'), nullable=True)  # Track who created the reminder
    # Ignored activity tracking
    ignored = db.Column(db.Boolean, default=False)  # Whether the missed activity was ignored
    ignored_by = db.Column(db.Integer, db.ForeignKey('user.id'), nullable=True)  # Who ignored the activity
    ignored_at = db.Column(db.DateTime, nullable=True)  # When was it ignored
    senior = db.relationship('User', foreign_keys=[senior_id], backref=db.backref('reminders', lazy=True))
    creator = db.relationship('User', foreign_keys=[created_by], backref='created_reminders')
    ignorer = db.relationship('User', foreign_keys=[ignored_by], backref='ignored_reminders')


class Message(db.Model):
    id = db.Column(db.Integer, primary_key=True)

    sender_id = db.Column(db.Integer, db.ForeignKey('user.id'), nullable=True)
    receiver_id = db.Column(db.Integer, db.ForeignKey('user.id'), nullable=False)

    content = db.Column(db.Text, nullable=False)
    timestamp = db.Column(db.DateTime, default=lambda: datetime.now(timezone.utc))
    is_read = db.Column(db.Boolean, default=False)
    priority=db.Column(db.String(20),default="Low")
    message_type = db.Column(db.String(20), default='user')
    acknowledged_at = db.Column(db.DateTime, nullable=True)  # For alarm acknowledgment  

class Events(db.Model):
    #Events model. When an event is accepted it can be added to the reminder class
    id = db.Column(db.Integer, primary_key=True)
    city=db.Column(db.String(255), nullable=True)
    location = db.Column(db.String(255), nullable=True)
    title = db.Column(db.String(255), nullable=False)
    description = db.Column(db.String(255))
    timestamp = db.Column(db.DateTime,nullable=False)
    link = db.Column(db.String(255), nullable=True)

class Appointments(db.Model):
    #for appointments- same as events
    id = db.Column(db.Integer, primary_key=True) 
    timestamp = db.Column(db.DateTime, nullable=False) 
    location = db.Column(db.String(255), nullable=True)
    description = db.Column(db.String(255), nullable=True)
    title = db.Column(db.String(255), nullable=False)
    link = db.Column(db.String(255), nullable=True)
    participants = db.relationship('User', secondary=appointment_participants, backref='appointments')


class MedicineManager(db.Model):
    id = db.Column(db.Integer, primary_key=True)
    senior_id = db.Column(db.Integer, db.ForeignKey('user.id'), nullable=False)
    caregiver_id = db.Column(db.Integer, db.ForeignKey('user.id'), nullable=False)
    name = db.Column(db.String(255), nullable=False)
    description = db.Column(db.String(255))
    no_of_days = db.Column(db.Integer, nullable=False)
    purpose = db.Column(db.String(255))
    image = db.Column(db.String(255), nullable=True)

    senior = db.relationship('User', foreign_keys=[senior_id], backref='medications')
    caregiver = db.relationship('User', foreign_keys=[caregiver_id])


class RevokedToken(db.Model):
    """Model to store revoked JWT tokens"""
    id = db.Column(db.Integer, primary_key=True)
    jti = db.Column(db.String(36), unique=True, nullable=False)
    created_at = db.Column(db.DateTime, default=lambda: datetime.now(timezone.utc))

    @classmethod
    def is_revoked(cls, jti):
        return db.session.query(cls.id).filter_by(jti=jti).scalar() is not None

class RelationshipInvitation(db.Model):
    __tablename__ = 'relationship_invitation'
    id = db.Column(db.Integer, primary_key=True)
    from_user_id = db.Column(db.Integer, db.ForeignKey('user.id'), nullable=False)
    to_user_id = db.Column(db.Integer, db.ForeignKey('user.id'), nullable=False)
    relation_type = db.Column(db.String(20), nullable=False)  # 'caregiver' or 'family'
    specific_relation = db.Column(db.String(50), nullable=True)  # Legacy field for backward compatibility
    your_relation_to_them = db.Column(db.String(50), nullable=True)  # How inviter is related to invitee
    their_relation_to_you = db.Column(db.String(50), nullable=True)  # How invitee is related to inviter
    custom_message = db.Column(db.Text, nullable=True)  # Custom invitation message
    status = db.Column(db.String(20), nullable=False, default='pending')
    created_at = db.Column(db.DateTime, default=lambda: datetime.now(timezone.utc))
    from_user = db.relationship('User', foreign_keys=[from_user_id], backref='sent_relationship_invitations')
    to_user = db.relationship('User', foreign_keys=[to_user_id], backref='received_relationship_invitations')

class VoiceAssistantChat(db.Model):
    """
    Stores each user-to-voice-assistant conversation exchange.
    """
    __tablename__ = 'voice_assistant_chat'

    id = db.Column(db.Integer, primary_key=True)
    user_id = db.Column(db.Integer, db.ForeignKey('user.id'), nullable=False)
    user_message = db.Column(db.Text, nullable=False)      # What the user said (transcript)
    ai_response = db.Column(db.Text, nullable=True)        # What the AI replied
    audio_filename = db.Column(db.String(255), nullable=True)  # Original audio file name, if you want to keep reference
    created_at = db.Column(db.DateTime, default=lambda: datetime.now(timezone.utc))

    user = db.relationship('User', backref=db.backref('voice_assistant_chats', lazy=True))

    def as_dict(self):
        return {
            "id": self.id,
            "user_id": self.user_id,
            "user_message": self.user_message,
            "ai_response": self.ai_response,
            "audio_filename": self.audio_filename,
            "created_at": self.created_at.isoformat(),
        }
class UserSettings(db.Model):
    id = db.Column(db.Integer, primary_key=True)
    user_id = db.Column(db.Integer, db.ForeignKey('user.id'), unique=True, nullable=False)

    font_size = db.Column(db.String(20), default="medium")            
    color_scheme = db.Column(db.String(20), default="light")          
    brightness = db.Column(db.Integer, default=100)                   
    font_family = db.Column(db.String(50), default="Arial")           
    button_size = db.Column(db.String(10), default="normal")          

    user = db.relationship('User', backref=db.backref('settings', uselist=False))


class ReminderLog(db.Model):
    """One row per reminder per day: was it done or missed, and when.

    This history feeds the health-risk model (backend/ai/health_risk.py).
    reminder_id is not a foreign key so logs survive reminder deletion.
    """
    __tablename__ = 'reminder_log'
    __table_args__ = (db.UniqueConstraint('reminder_id', 'scheduled_date', name='uq_reminder_log_day'),)
    id = db.Column(db.Integer, primary_key=True)
    reminder_id = db.Column(db.Integer, nullable=False, index=True)
    senior_id = db.Column(db.Integer, db.ForeignKey('user.id'), nullable=False, index=True)
    title = db.Column(db.String(255), nullable=False)
    is_medicine = db.Column(db.Boolean, default=False)
    scheduled_date = db.Column(db.Date, nullable=False)
    scheduled_time = db.Column(db.Time, nullable=False)
    status = db.Column(db.String(10), nullable=False)  # 'done' or 'missed'
    completed_at = db.Column(db.DateTime, nullable=True)  # local time it was marked done
    created_at = db.Column(db.DateTime, default=lambda: datetime.now(timezone.utc))


class RiskAssessment(db.Model):
    """Saved result of a health-risk check for a senior."""
    __tablename__ = 'risk_assessment'
    id = db.Column(db.Integer, primary_key=True)
    senior_id = db.Column(db.Integer, db.ForeignKey('user.id'), nullable=False, index=True)
    level = db.Column(db.String(20), nullable=False)  # low, medium, high, insufficient_data
    score = db.Column(db.Integer, nullable=False, default=0)
    reasons = db.Column(db.Text, nullable=True)  # JSON list of strings
    alerted = db.Column(db.Boolean, default=False)  # family/caregivers were notified
    created_at = db.Column(db.DateTime, default=lambda: datetime.now(timezone.utc))


class SavedContact(db.Model):
    """A senior's own doctor, hospital, ambulance, pharmacy or other contact.

    Added by the senior or by their connected family/caregivers.
    """
    __tablename__ = 'saved_contact'
    KINDS = ('doctor', 'hospital', 'ambulance', 'pharmacy', 'other')

    id = db.Column(db.Integer, primary_key=True)
    senior_id = db.Column(db.Integer, db.ForeignKey('user.id'), nullable=False, index=True)
    kind = db.Column(db.String(20), nullable=False)
    name = db.Column(db.String(150), nullable=False)
    phone = db.Column(db.String(30), nullable=False)
    alt_phone = db.Column(db.String(30), nullable=True)
    address = db.Column(db.String(255), nullable=True)
    notes = db.Column(db.String(255), nullable=True)  # e.g. "Cardiologist, visits on Tuesdays"
    is_primary = db.Column(db.Boolean, default=False)  # the main one of its kind
    lat = db.Column(db.Float, nullable=True)
    lon = db.Column(db.Float, nullable=True)
    added_by = db.Column(db.Integer, db.ForeignKey('user.id'), nullable=True)
    created_at = db.Column(db.DateTime, default=lambda: datetime.now(timezone.utc))
    updated_at = db.Column(db.DateTime, default=lambda: datetime.now(timezone.utc),
                           onupdate=lambda: datetime.now(timezone.utc))

    def as_dict(self):
        return {
            "id": self.id,
            "senior_id": self.senior_id,
            "kind": self.kind,
            "name": self.name,
            "phone": self.phone,
            "alt_phone": self.alt_phone or "",
            "address": self.address or "",
            "notes": self.notes or "",
            "is_primary": bool(self.is_primary),
            "lat": self.lat,
            "lon": self.lon,
            "added_by": self.added_by,
        }


class HealthReading(db.Model):
    """Personal measurements recorded by the senior, not clinical assessments."""
    __tablename__ = "health_reading"
    id = db.Column(db.Integer, primary_key=True)
    senior_id = db.Column(db.Integer, db.ForeignKey("user.id"), nullable=False, index=True)
    kind = db.Column(db.String(30), nullable=False)
    value = db.Column(db.Float, nullable=False)
    secondary_value = db.Column(db.Float, nullable=True)
    unit = db.Column(db.String(20), nullable=False)
    recorded_at = db.Column(db.DateTime, nullable=False, default=lambda: datetime.now(timezone.utc))

    def as_dict(self):
        timestamp = self.recorded_at
        if timestamp.tzinfo is None:
            timestamp = timestamp.replace(tzinfo=timezone.utc)
        return {"id": self.id, "kind": self.kind, "value": self.value,
                "secondary_value": self.secondary_value, "unit": self.unit,
                "recorded_at": timestamp.isoformat()}


class PrescriptionNote(db.Model):
    """Private prescription transcription explicitly reviewed by its owner."""
    __tablename__ = "prescription_note"
    id = db.Column(db.Integer, primary_key=True)
    senior_id = db.Column(db.Integer, db.ForeignKey("user.id"), nullable=False, index=True)
    title = db.Column(db.String(120), nullable=False)
    text = db.Column(db.Text, nullable=False)
    created_at = db.Column(db.DateTime, nullable=False, default=lambda: datetime.now(timezone.utc))

    def as_dict(self):
        timestamp = self.created_at
        if timestamp.tzinfo is None:
            timestamp = timestamp.replace(tzinfo=timezone.utc)
        return {"id": self.id, "title": self.title, "text": self.text,
                "created_at": timestamp.isoformat()}


class PushDevice(db.Model):
    """Private FCM token and per-device inbox notification cursor."""
    __tablename__ = "push_device"
    id = db.Column(db.Integer, primary_key=True)
    user_id = db.Column(db.Integer, db.ForeignKey("user.id"), nullable=False, index=True)
    token = db.Column(db.String(512), nullable=False, unique=True)
    last_message_id = db.Column(db.Integer, nullable=False, default=0)
    updated_at = db.Column(db.DateTime, nullable=False, default=datetime.utcnow)
    checked_at = db.Column(db.DateTime, nullable=False, default=datetime.utcnow, index=True)


class EmergencyReceipt(db.Model):
    """Explicit acknowledgement of an alert; not confirmation of assistance."""
    __tablename__ = "emergency_receipt"
    id = db.Column(db.Integer, primary_key=True)
    incident_id = db.Column(db.String(100), nullable=False, index=True)
    senior_id = db.Column(db.Integer, db.ForeignKey("user.id"), nullable=False, index=True)
    sender_id = db.Column(db.Integer, db.ForeignKey("user.id"), nullable=False, index=True)
    recipient_id = db.Column(db.Integer, db.ForeignKey("user.id"), nullable=False, index=True)
    created_at = db.Column(db.DateTime, nullable=False, default=lambda: datetime.now(timezone.utc))
    acknowledged_at = db.Column(db.DateTime, nullable=True)
    __table_args__ = (db.UniqueConstraint("incident_id", "recipient_id", name="uq_emergency_receipt_recipient"),)
