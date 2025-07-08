from flask import Blueprint, request, jsonify
import uuid
from datetime import datetime
from flask_jwt_extended import get_jwt_identity
from backend.models import Events, Reminder, Appointments, User, db

events = Blueprint("events", __name__, url_prefix="/events")

@events.route("/events", methods=["POST"])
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


@events.route("/appointments", methods=["POST"])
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


@events.route("/reminders", methods=["POST"])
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
