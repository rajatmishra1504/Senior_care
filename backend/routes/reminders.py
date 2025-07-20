from flask import Blueprint, request, jsonify
import uuid
from datetime import datetime
from flask_jwt_extended import jwt_required, get_jwt_identity
from backend.models import Events, Reminder, User, db

reminders = Blueprint("reminders", __name__, url_prefix="/api/v1/reminders")
from datetime import datetime
from flask import Blueprint, jsonify
from flask_jwt_extended import jwt_required, get_jwt_identity
from backend.models import Reminder


@reminders.route("/", methods=["GET"])
@jwt_required()
def get_reminders():
    '''Function to get all reminders for a user'''
    user_id = get_jwt_identity()
    now = datetime.utcnow()
    reminders_q = Reminder.query.filter(
        Reminder.senior_id == user_id,
        Reminder.is_active == True,
        Reminder.time >= now.time(),
        Reminder.is_event == False,
        Reminder.is_appointment == False,
        Reminder.start_date <= now.date(),  
        Reminder.is_done == False
    ).order_by(Reminder.start_date, Reminder.time).all()
    results = []
    for r in reminders_q:
        results.append({
            "id": r.id,
            "title": r.title,
            "message": r.message,
            "time": r.time.strftime("%H:%M"),
            "date": r.start_date.strftime("%Y-%m-%d")
        })
    return jsonify({"upcoming_reminders": results})


@reminders.route("/add", methods=["POST"])
@jwt_required()
def add_reminder():
    '''Function to add a reminder for a user'''
    data = request.json
    event_id = data.get("id")
    event = Events.query.get(event_id)
    if not event:
        return jsonify({"error": "Event not found"}), 404

    senior_id = get_jwt_identity()
    if not senior_id:
        return jsonify({"error": "Missing senior ID"}), 400
    existing = Reminder.query.filter_by(senior_id=senior_id,event_id=event_id).first()
    if existing:
            return jsonify({"message": "Reminder already created"}),400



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


@reminders.route("/inactive/<int:reminder_id>", methods=["POST"])
@jwt_required()
def mark_reminder_inactive(reminder_id):
    '''Function to mark a reminder as inactive'''
    user_id = get_jwt_identity()
    reminder = Reminder.query.filter_by(id=reminder_id, senior_id=user_id).first()
    if not reminder:
        return jsonify({"error": "Reminder not found"}), 404
    reminder.is_active = False
    db.session.commit()
    return jsonify({"message": "Reminder set to inactive."})

@reminders.route("/done/<int:reminder_id>", methods=["POST"])
@jwt_required()
def mark_reminder_done(reminder_id):
    '''Function to mark a reminder as done'''
    user_id = get_jwt_identity()
    reminder = Reminder.query.filter_by(id=reminder_id, senior_id=user_id).first()
    if not reminder:
        return jsonify({"error": "Reminder not found"}), 404
    reminder.is_done = True
    db.session.commit()
    return jsonify({"message": "Reminder marked as done."})
