from flask import Blueprint, request, jsonify
import uuid
from datetime import datetime
from flask_jwt_extended import jwt_required, get_jwt_identity
from backend.models import Events, Reminder, User, db

events = Blueprint("events", __name__, url_prefix="/api/v1/events")

@events.route("/", methods=["GET"])
@jwt_required()
def get_events():
    '''Function to get all future events'''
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

@events.route("/accepted", methods=["GET"])
@jwt_required()
def get_accepted_events():
    '''Function to get all events accepted by the senior'''
    user_id = get_jwt_identity()
    print("userid   ",user_id)
    user = User.query.get(user_id)
    if not user:
        return jsonify({"error": "User not found"}), 404
    now = datetime.utcnow()
    reminders_q = Reminder.query.filter(
        Reminder.senior_id == user_id,
        Reminder.is_active == True,
        Reminder.is_event == True,
        Reminder.is_appointment == False, 
        Reminder.is_done == False
    ).order_by(Reminder.start_date, Reminder.time).all()
    results = []
    for r in reminders_q:
        event = Events.query.get(r.event_id)
        results.append({
        "id": r.event_id,                 
        "title": r.title.split("Event: ")[1],
        "message": r.message,
        "time": r.time.strftime("%H:%M"),
        "date": r.start_date.strftime("%Y-%m-%d"),
        "location": event.location if event else None,
        "link": event.link if event and event.location == "virtual" else None,
        "city": event.city if event else None,
        "description": event.description if event else None
        })

    
    print(results)
    return jsonify({"accepted events": results}), 200


@events.route("/add", methods=["POST"])
@jwt_required()
def add_event():
    '''Function to add a new event'''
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

@events.route("/accept/<int:event_id>", methods=["POST"])
@jwt_required()
def accept_event(event_id):
    '''Function to accept an event'''
    user_id = get_jwt_identity()
    event = Events.query.get(event_id)
    if not event:
        return jsonify({"error": "Event not found"}), 404
    existing = Reminder.query.filter_by(event_id=event_id, senior_id=user_id).first()
    if existing:
        return jsonify({"message": "You have already accepted this event."}), 200
    #create a reminder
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

@events.route("/cancel/<int:event_id>", methods=["POST"])
@jwt_required()
def cancel_event(event_id):
    '''Function to cancel an accepted event'''
    user_id = get_jwt_identity()
    event = Events.query.get(event_id)
    if not event:
        return jsonify({"error": "Event not found"}), 404
    reminders = Reminder.query.filter_by(event_id=event_id,senior_id=user_id).all()
    for r in reminders:
        db.session.delete(r)
    db.session.commit()
    return jsonify({"message": "Associated reminders deleted."})

@events.route("/done/<int:event_id>", methods=["POST"])
@jwt_required()
def mark_event_reminder_done(event_id):
    '''Function to mark an event done'''
    user_id = get_jwt_identity()
    reminder = Reminder.query.filter_by(event_id=event_id, senior_id=user_id).first()
    if not reminder:
        return jsonify({"error": "Event reminder not found"}), 404
    reminder.is_done = True
    try:
        from backend.ai.health_risk import log_reminder_done
        log_reminder_done(reminder)
    except Exception as exc:  # history logging must never block marking done
        print(f"[health-risk] could not log reminder done: {exc}")
    db.session.commit()
    return jsonify({"message": "Event reminder marked as done."})
