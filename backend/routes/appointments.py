from flask import Blueprint, request, jsonify
import uuid
from datetime import datetime
from flask_jwt_extended import jwt_required, get_jwt_identity
from backend.models import Appointments, Reminder, User, db

appointments = Blueprint("appointments", __name__, url_prefix="/api/v1/appointments")

@appointments.route("/", methods=["GET"])
@jwt_required()
def get_appointments():
    '''Function to get list of appointments'''
    user_id = get_jwt_identity()
    now = datetime.utcnow()
    appointments_q = Appointments.query.filter(
        Appointments.timestamp >= now,
        Appointments.participants.any(User.id == user_id)
    ).order_by(Appointments.timestamp).all()
    results = []
    for a in appointments_q:
        results.append({
            "id": a.id,
            "title": a.title,
            "description": a.description,
            "timestamp": a.timestamp.isoformat(),
            "location": a.location,
            "link": a.link
        })
    return jsonify({"upcoming_appointments": results})

@appointments.route("/add", methods=["POST"])
@jwt_required()
def add_appointment():
    '''Function to add new appointment'''
    data = request.json
    title = data["title"]
    description = data.get("description")
    timestamp = datetime.fromisoformat(data["timestamp"])
    location = data.get("location")
    # We are using jitsi, a free video call platform to implement appointments and emergency calls 
    jitsi_link = None
    if location == "virtual":
        room_name = f"{title}-{uuid.uuid4().hex[:8]}"
        jitsi_link = f"https://meet.jit.si/{room_name}"#Create a new jitsi room 

    appointment = Appointments(
        timestamp=timestamp,
        location=location,
        description=description,
        title=title,
        link=jitsi_link
    )

    participant_ids = data.get("participants", [])
    users = User.query.filter(User.id.in_(participant_ids)).all()
    appointment.participants.extend(users)

    db.session.add(appointment)
    db.session.commit()

    for user in users:
        reminder = Reminder(
            senior_id=user.id,
            title=f"Appointment: {appointment.title}",
            message=appointment.description,
            time=appointment.timestamp.time(),
            is_appointment=True,
            appointment_id=appointment.id,
            frequency="once",
            start_date=appointment.timestamp.date()
        )
        db.session.add(reminder)

    db.session.commit()

    return jsonify({"message": "Appointment and reminders created", "appointment_id": appointment.id})

@appointments.route("/cancel/<int:appointment_id>", methods=["POST"])
@jwt_required()
def cancel_appointment(appointment_id):
    '''Function to cancel an appointment'''
    user_id = get_jwt_identity()
    appointment = Appointments.query.get(appointment_id)
    if not appointment:
        return jsonify({"error": "Appointment not found"}), 404

    if user_id not in [u.id for u in appointment.participants]:
        return jsonify({"error": "Not authorized to cancel this appointment."}), 403

    # Delete all linked reminders
    reminders = Reminder.query.filter_by(appointment_id=appointment_id).all()
    for r in reminders:
        db.session.delete(r)
    db.session.delete(appointment)
    db.session.commit()
    return jsonify({"message": "Appointment and associated reminders deleted."})

@appointments.route("/done/<int:appointment_id>", methods=["POST"])
@jwt_required()
def mark_appointment_reminder_done(appointment_id):
    '''Function to mark an appointment as done'''
    user_id = get_jwt_identity()
    reminder = Reminder.query.filter_by(appointment_id=appointment_id, senior_id=user_id).first()
    if not reminder:
        return jsonify({"error": "Appointment reminder not found"}), 404
    reminder.is_done = True
    db.session.commit()
    return jsonify({"message": "Appointment reminder marked as done."})

