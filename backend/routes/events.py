from flask import Blueprint, request, jsonify
import uuid
from datetime import datetime
from flask_jwt_extended import jwt_required, get_jwt_identity
from backend.models import Events, Reminder, Appointments, User, db

events = Blueprint("events", __name__, url_prefix="/events")

@events.route("/events/add", methods=["POST"])
@jwt_required()
def add_event():
    data = request.json
    title = data["title"]
    description = data.get("description")
    timestamp = datetime.fromisoformat(data["timestamp"])
    location = data.get("location")

    jitsi_link = None
    if location == "virtual":
        room_name = f"{title}-{uuid.uuid4().hex[:8]}"
        jitsi_link = f"https://meet.jit.si/{room_name}"

    event = Events(
        timestamp=timestamp,
        location=location,
        description=description,
        title=title,
        link=jitsi_link
    )
    db.session.add(event)
    db.session.commit()

    return jsonify({"message": "Event created", "event_id": event.id})

@events.route("/events/accept/<int:event_id>", methods=["POST"])
@jwt_required()
def accept_event(event_id):
    user_id = get_jwt_identity()
    event = Events.query.get(event_id)
    if not event:
        return jsonify({"error": "Event not found"}), 404
    existing = Reminder.query.filter_by(event_id=event_id, senior_id=user_id).first()
    if existing:
        return jsonify({"message": "You have already accepted this event."}), 200

    reminder = Reminder(
        senior_id=user_id,
        title=f"Event: {event.title}",
        message=event.description,
        time=event.timestamp.time(),
        is_event=True,
        event_id=event.id,
        frequency="once",
        start_date=event.timestamp.date()
    )
    db.session.add(reminder)
    db.session.commit()
    return jsonify({"message": "Event accepted and reminder set."}), 201

@events.route("/appointments/add", methods=["POST"])
@jwt_required()
def add_appointment():
    data = request.json
    title = data["title"]
    description = data.get("description")
    timestamp = datetime.fromisoformat(data["timestamp"])
    location = data.get("location")

    jitsi_link = None
    if location == "virtual":
        room_name = f"{title}-{uuid.uuid4().hex[:8]}"
        jitsi_link = f"https://meet.jit.si/{room_name}"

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

@events.route("/reminders/add", methods=["POST"])
@jwt_required()
def add_reminder():
    data = request.json
    event_id = data.get("id")
    event = Events.query.get(event_id)
    if not event:
        return jsonify({"error": "Event not found"}), 404

    senior_id = get_jwt_identity()
    if not senior_id:
        return jsonify({"error": "Missing senior ID"}), 400

    reminder = Reminder(
        senior_id=senior_id,
        title=f"Event: {event.title}",
        message=event.description,
        time=event.timestamp.time(),
        is_event=True,
        event_id=event.id,
        frequency="once",
        start_date=event.timestamp.date()
    )

    db.session.add(reminder)
    db.session.commit()

    return jsonify({"message": "Reminder for event created", "reminder_id": reminder.id})


@events.route("/reminders/inactive/<int:reminder_id>", methods=["POST"])
@jwt_required()
def mark_reminder_inactive(reminder_id):
    user_id = get_jwt_identity()
    reminder = Reminder.query.filter_by(id=reminder_id, senior_id=user_id).first()
    if not reminder:
        return jsonify({"error": "Reminder not found"}), 404
    reminder.is_active = False
    db.session.commit()
    return jsonify({"message": "Reminder set to inactive."})

# Mark a reminder as done
@events.route("/reminders/done/<int:reminder_id>", methods=["POST"])
@jwt_required()
def mark_reminder_done(reminder_id):
    user_id = get_jwt_identity()
    reminder = Reminder.query.filter_by(id=reminder_id, senior_id=user_id).first()
    if not reminder:
        return jsonify({"error": "Reminder not found"}), 404
    reminder.is_done = True
    db.session.commit()
    return jsonify({"message": "Reminder marked as done."})

# Cancel an appointment and its associated reminders
@events.route("/appointments/cancel/<int:appointment_id>", methods=["POST"])
@jwt_required()
def cancel_appointment(appointment_id):
    user_id = get_jwt_identity()
    appointment = Appointments.query.get(appointment_id)
    if not appointment:
        return jsonify({"error": "Appointment not found"}), 404

    # Only allow if the requester is a participant or admin (customize as needed)
    if user_id not in [u.id for u in appointment.participants]:
        return jsonify({"error": "Not authorized to cancel this appointment."}), 403

    # Delete all linked reminders
    reminders = Reminder.query.filter_by(appointment_id=appointment_id).all()
    for r in reminders:
        db.session.delete(r)
    db.session.delete(appointment)
    db.session.commit()
    return jsonify({"message": "Appointment and associated reminders deleted."})

# Cancel an event and its associated reminders
@events.route("/events/cancel/<int:event_id>", methods=["POST"])
@jwt_required()
def cancel_event(event_id):
    user_id = get_jwt_identity()
    event = Events.query.get(event_id)
    if not event:
        return jsonify({"error": "Event not found"}), 404
    # Authorize: you can add creator/admin checks here if desired
    reminders = Reminder.query.filter_by(event_id=event_id,senior_id=user_id).all()
    for r in reminders:
        db.session.delete(r)
    db.session.commit()
    return jsonify({"message": "Associated reminders deleted."})

@events.route("/", methods=["GET"])
@jwt_required()
def get_events():
    user_id = get_jwt_identity()
    user = User.query.get(user_id)
    if not user:
        return jsonify({"error": "User not found"}), 404

    now = datetime.utcnow()
    events = Events.query.filter(Events.timestamp > now).all()
    events_data = [
        {
            "id": event.id,
            "title": event.title,
            "description": event.description,
            "timestamp": event.timestamp.isoformat(),
            "location": event.location,
            "city": event.city,
            "link": event.link
        } for event in events
    ]
    return jsonify({"events": events_data}), 200