from flask import Blueprint, request, jsonify
import uuid
from datetime import datetime
from flask_jwt_extended import jwt_required, get_jwt_identity
from backend.models import Appointments, Reminder, User, db, senior_association

appointments = Blueprint("appointments", __name__, url_prefix="/api/v1/appointments")


def get_related_seniors(caregiver_id):
    from sqlalchemy import and_
    return User.query.join(
        senior_association,
        and_(
            senior_association.c.senior_id == User.id,
            senior_association.c.related_id == caregiver_id,
            senior_association.c.relation_type == 'caregiver'
        )
    ).all()


@appointments.route("/", methods=["GET"])
@jwt_required()
def get_appointments():
    '''Function to get list of upcoming appointments for the logged-in user'''
    user_id = int(get_jwt_identity())  # JWT identity is text; ids are numbers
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
            "link": a.link,
            "participants": [{"id": u.id, "username": u.username} for u in a.participants]
        })

    return jsonify({"upcoming_appointments": results}), 200


@appointments.route("/participants", methods=["GET"])
@jwt_required()
def get_participants():
    '''Return list of caregivers related to the logged-in senior user for participant selection'''
    user_id = int(get_jwt_identity())  # JWT identity is text; ids are numbers
    user = User.query.get(user_id)
    if not user:
        return jsonify({"error": "User not found"}), 404

    # Assume user is senior; get caregivers only
    caregivers = user.get_caregivers()
    caregivers_data = [
        {
            "id": caregiver.id,
            "username": caregiver.username,
            "email": caregiver.email,
            "profile_pic": caregiver.profile_pic,
            "contact_number": caregiver.contact_number
        } for caregiver in caregivers
    ]

    return jsonify({"caregivers": caregivers_data}), 200


@appointments.route("/add", methods=["POST"])
@jwt_required()
def add_appointment():
    '''Function to add new appointment; caregivers can schedule for their seniors'''
    user_id = int(get_jwt_identity())  # JWT identity is text; ids are numbers
    current_user = User.query.get(user_id)
    if not current_user:
        return jsonify({"error": "User not found"}), 404

    data = request.get_json()
    title = data.get("title")
    timestamp_str = data.get("timestamp") or data.get("datetime")
    description = data.get("description")
    location = data.get("location")
    participant_ids = data.get("participants", [])

    if not title or not timestamp_str:
        return jsonify({"error": "Title and datetime are required"}), 400

    try:
        timestamp = datetime.fromisoformat(timestamp_str)
    except ValueError:
        return jsonify({"error": "Invalid datetime format"}), 400

    if location not in ("virtual", "physical"):
        return jsonify({"error": "Invalid location"}), 400

    # If caregiver, restrict participants to their seniors
    if current_user.role.name == "caregiver":
        seniors = get_related_seniors(user_id)
        seniors_ids = {s.id for s in seniors}
        # Include self if caregiver schedules for self (optional)
        # Ensure all participant IDs are seniors the caregiver cares for
        if any(pid not in seniors_ids for pid in participant_ids):
            return jsonify({"error": "You can only schedule appointments for your assigned seniors."}), 403

    # Automatically include current user if not in participants (optional)
    if user_id not in participant_ids:
        participant_ids.append(user_id)

    jitsi_link = None
    if location == "virtual":
        room_name = f"{title}-{uuid.uuid4().hex[:8]}"
        jitsi_link = f"https://meet.jit.si/{room_name}"

    appointment = Appointments(
        title=title,
        timestamp=timestamp,
        location=location,
        description=description,
        link=jitsi_link
    )

    users = User.query.filter(User.id.in_(participant_ids)).all()
    appointment.participants.extend(users)

    db.session.add(appointment)
    db.session.commit()

    # Create reminders for each participant (senior)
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

    return jsonify({"message": "Appointment and reminders created", "appointment_id": appointment.id}), 201


@appointments.route("/cancel/<int:appointment_id>", methods=["POST"])
@jwt_required()
def cancel_appointment(appointment_id):
    '''Function to cancel an appointment'''
    user_id = int(get_jwt_identity())  # JWT identity is text; ids are numbers
    appointment = Appointments.query.get(appointment_id)
    if not appointment:
        return jsonify({"error": "Appointment not found"}), 404

    if user_id not in [u.id for u in appointment.participants]:
        return jsonify({"error": "Not authorized to cancel this appointment."}), 403

    reminders = Reminder.query.filter_by(appointment_id=appointment_id).all()
    for r in reminders:
        db.session.delete(r)
    db.session.delete(appointment)
    db.session.commit()
    return jsonify({"message": "Appointment and associated reminders deleted."}), 200


@appointments.route("/done/<int:appointment_id>", methods=["POST"])
@jwt_required()
def mark_appointment_reminder_done(appointment_id):
    '''Function to mark an appointment reminder as done'''
    user_id = int(get_jwt_identity())  # JWT identity is text; ids are numbers
    reminder = Reminder.query.filter_by(appointment_id=appointment_id, senior_id=user_id).first()
    if not reminder:
        return jsonify({"error": "Appointment reminder not found"}), 404
    reminder.is_done = True
    try:
        from backend.ai.health_risk import log_reminder_done
        log_reminder_done(reminder)
    except Exception as exc:  # history logging must never block marking done
        print(f"[health-risk] could not log reminder done: {exc}")
    db.session.commit()
    return jsonify({"message": "Appointment reminder marked as done."}), 200
