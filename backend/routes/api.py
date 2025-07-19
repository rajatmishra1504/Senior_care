from flask import Blueprint, jsonify,request
from flask_jwt_extended import jwt_required, get_jwt_identity
from datetime import datetime
from backend.models import Appointments, Reminder, User, Message, db, senior_association
from sqlalchemy import and_
from flask_security.utils import verify_password, hash_password

api = Blueprint("api", __name__, url_prefix="/api")

@api.route("/user/me", methods=["GET"])
@jwt_required()
def get_current_user():
    user_id = get_jwt_identity()
    user = User.query.get(user_id)
    return jsonify({"id": user.id, "username": user.username})


@api.route("/appointments", methods=["GET"])
@jwt_required()
def get_appointments():
    user_id = get_jwt_identity()
    user = User.query.get(user_id)
    if not user:
        return jsonify({"error": "User not found"}), 404

    now = datetime.utcnow()

    appointments = [
        {
            "id": appt.id,
            "title": appt.title,
            "description": appt.description,
            "timestamp": appt.timestamp.isoformat(),
            "location": appt.location,
            "link": appt.link
        }
        for appt in user.appointments if appt.timestamp > now
    ]

    return jsonify({"appointments": appointments})


@api.route("/reminders", methods=["GET"])
@jwt_required()
def get_reminders():
    user_id = get_jwt_identity()
    reminders = Reminder.query.filter(
        Reminder.senior_id == user_id
    ).all()

    reminder_data = [
        {
            "id": r.id,
            "title": r.title,
            "message": r.message,
            "time": r.time.isoformat(),
            "frequency": r.frequency,
            "is_event": r.is_event,
            "is_appointment": r.is_appointment,
            "event_id": r.event_id,
            "appointment_id": r.appointment_id,
            "start_date": r.start_date.isoformat()
        }
        for r in reminders
    ]

    return jsonify({"reminders": reminder_data})


@api.route("/messages/user", methods=["GET"])
@jwt_required()
def get_user_messages():
    user_id = get_jwt_identity()
    other_user_id = request.args.get("other_user_id", type=int)

    if not other_user_id:
        return jsonify({"error": "Missing 'other_user_id' query parameter"}), 400

    messages = Message.query.filter(
        (
            ((Message.sender_id == user_id) & (Message.receiver_id == other_user_id)) |
            ((Message.sender_id == other_user_id) & (Message.receiver_id == user_id))
        ) &
        (Message.system == False)
    ).order_by(Message.timestamp.desc()).all()

    message_data = [
        {
            "id": msg.id,
            "sender_id": msg.sender_id,
            "receiver_id": msg.receiver_id,
            "content": msg.content,
            "timestamp": msg.timestamp.isoformat(),
            "is_read": msg.is_read
        }
        for msg in messages
    ]

    return jsonify({"messages": message_data})

@api.route("/messages/system", methods=["GET"])
@jwt_required()
def get_system_messages():
    user_id = get_jwt_identity()
    messages = Message.query.filter(
        (Message.receiver_id == user_id) &
        (Message.system == True)
    ).order_by(Message.timestamp.desc()).all()

    message_data = [
        {
            "id": msg.id,
            "content": msg.content,
            "timestamp": msg.timestamp.isoformat(),
            "is_read": msg.is_read
        }
        for msg in messages
    ]

    return jsonify({"messages": message_data})


@api.route("/senior-dashboard/<int:senior_id>", methods=["GET"])
@jwt_required()
def get_senior_dashboard(senior_id):
    senior = User.query.get(senior_id)
    if not senior:
        return jsonify({"message": "Senior not found"}), 404

    return jsonify({
        "username": senior.username,
        "email": senior.email,
        "profile_pic": senior.profile_pic,
        "joined_on": senior.created_at.strftime('%Y-%m-%d') if senior.created_at else None
    }), 200

@api.route("/caregiver-dashboard", methods=["GET"])
@jwt_required()
def caregiver_dashboard():
    caregiver_id = get_jwt_identity()
    caregiver = User.query.get(caregiver_id)

    if not caregiver or caregiver.role.name != "caregiver":
        return jsonify({"error": "Unauthorized or not a caregiver"}), 403

    # Get all seniors where this caregiver is listed as a related_id in the association
    assigned_seniors = db.session.query(User).join(
        senior_association,
        and_(
            senior_association.c.senior_id == User.id,
            senior_association.c.related_id == caregiver_id,
            senior_association.c.relation_type == 'caregiver'
        )
    ).all()

    senior_data = [
        {
            "id": s.id,
            "username": s.username,
            "email": s.email,
            "profile_pic": s.profile_pic
        } for s in assigned_seniors
    ]

    # Alerts (messages and emergency)
    message_alerts = Message.query.filter_by(receiver_id=caregiver_id, is_read=False, message_type='user').count()
    emergency_alerts = Message.query.filter_by(receiver_id=caregiver_id, is_read=False, message_type='system').count()

    return jsonify({
        "caregiver": {
            "id": caregiver.id,
            "username": caregiver.username,
            "email": caregiver.email,
            "profile_pic": caregiver.profile_pic
        },
        "seniors": senior_data,
        "alerts": {
            "message": message_alerts,
            "emergency": emergency_alerts
        }
    }), 200

@api.route("/user/update", methods=["POST"])
@jwt_required()
def update_user():
    user_id = get_jwt_identity()
    user = User.query.get(user_id)
    if not user:
        return jsonify({"error": "User not found"}), 404

    data = request.json
    username = data.get("username")
    email = data.get("email")
    old_password = data.get("old_password")
    new_password = data.get("new_password")

    if username:
        user.username = username
    if email:
        user.email = email
    if old_password and new_password:
        # Assuming password hashing is handled by Flask-Security or similar
        if user.verify_password(old_password):  # Add password verification logic
            user.password = hash_password(new_password)  # Replace with actual hashing
        else:
            return jsonify({"error": "Incorrect old password"}), 403

    db.session.commit()
    return jsonify({"message": "Profile updated successfully"}), 200