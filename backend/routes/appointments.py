from flask import Blueprint, request, jsonify
import uuid
from datetime import datetime
from flask_jwt_extended import jwt_required, get_jwt_identity
from backend.models import Appointments, Reminder, User, db, senior_association
from backend.services.access import can_contact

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

    data = request.get_json(silent=True)
    if not isinstance(data, dict):
        return jsonify({"error": "Invalid appointment details"}), 400
    title = data.get("title")
    timestamp_str = data.get("timestamp") or data.get("datetime")
    description = data.get("description")
    location = data.get("location")
    participant_ids = data.get("participants", [])

    if not isinstance(title, str) or not title.strip() or not isinstance(timestamp_str, str) or not timestamp_str:
        return jsonify({"error": "Title and datetime are required"}), 400

    if len(title.strip()) > 240 or (description is not None and (not isinstance(description, str) or len(description) > 255)):
        return jsonify({"error": "Appointment title or description too long"}), 400
    if not isinstance(participant_ids, list) or len(participant_ids) > 20 or any(type(pid) is not int or pid <= 0 for pid in participant_ids):
        return jsonify({"error": "Invalid appointment participants"}), 400
    participant_ids = list(dict.fromkeys(participant_ids))
    try:
        timestamp = datetime.fromisoformat(timestamp_str)
    except ValueError:
        return jsonify({"error": "Invalid datetime format"}), 400

    if location not in ("virtual", "physical"):
        return jsonify({"error": "Invalid location"}), 400

    # A group appointment belongs to exactly one senior's care team.
    # A senior may invite their accepted connections; a caregiver or family
    # member may schedule for one connected senior and that senior's team.
    users = User.query.filter(User.id.in_(participant_ids)).all()
    if len(users) != len(participant_ids) or any(u.flagged for u in users):
        return jsonify({"error": "Appointment participant not available"}), 404
    if current_user.role.name == "senior":
        scope_id = user_id
    else:
        seniors = [u for u in users if u.role.name == "senior" and can_contact(user_id, u.id)]
        if participant_ids and len(seniors) != 1:
            return jsonify({"error": "Select exactly one assigned senior."}), 403
        scope_id = seniors[0].id if seniors else None
    if any(u.id != user_id and u.id != scope_id and
           (scope_id is None or not can_contact(scope_id, u.id)) for u in users):
        return jsonify({"error": "Participants must be in the senior's accepted care team."}), 403

    # Automatically include current user if not in participants (optional)
    if user_id not in participant_ids:
        participant_ids.append(user_id)

    jitsi_link = None
    if location == "virtual":
        room_name = f"saathi-{uuid.uuid4().hex}"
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
    db.session.flush()

    # Create reminders for each participant (senior)
    for user in users:
        reminder = Reminder(
            senior_id=user.id,
            title=f"Appointment: {appointment.title}"[:255],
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
