from datetime import datetime, timedelta, timezone
from backend.celery import celery
from backend.models import Reminder, Message, User, db
from backend.utils import should_trigger
from backend.socket_io import socketio

def send_due_notification(reminder, now):
    senior = reminder.senior
    notification = {
        "type": "reminder_due",
        "reminder_id": reminder.id,
        "title": reminder.title,
        "message": reminder.message,
        "time": reminder.time.strftime('%H:%M')
    }
    socketio.emit(
        "reminder_notification",
        notification,
        room=f"user_{senior.id}",
        namespace="/alerts"
    )
    msg_to_senior = Message(
        receiver_id=senior.id,
        content=f"Reminder Due: {reminder.title} at {reminder.time.strftime('%H:%M')}",
        priority="High",
        timestamp=now,
        message_type="system"
    )
    db.session.add(msg_to_senior)

def send_missed_notification(reminder, now):
    senior = reminder.senior
    creator = User.query.get(reminder.created_by) if reminder.created_by else None
    
    notification = {
        "type": "reminder_missed",
        "reminder_id": reminder.id,
        "title": reminder.title,
        "message": f"Missed Reminder: {reminder.title} at {reminder.time.strftime('%H:%M')}",
        "time": reminder.time.strftime('%H:%M')
    }
    
    # Send notification to senior
    socketio.emit(
        "reminder_notification",
        notification,
        room=f"user_{senior.id}",
        namespace="/alerts"
    )
    
    # Only notify the caregiver who created the reminder (not all caregivers)
    if creator and creator.role.name == 'caregiver':
        socketio.emit(
            "reminder_notification",
            {
                **notification,
                "message": f"{senior.username} missed a reminder: {reminder.title}"
            },
            room=f"user_{creator.id}",
            namespace="/alerts"
        )
    
    # Create message for senior
    msg_to_senior = Message(
        receiver_id=senior.id,
        content=f"Missed Reminder: {reminder.title} at {reminder.time.strftime('%H:%M')}",
        priority="High",
        timestamp=now,
        message_type="system"
    )
    db.session.add(msg_to_senior)
    
    # Only create message for the caregiver who created the reminder
    if creator and creator.role.name == 'caregiver':
        msg_to_contact = Message(
            receiver_id=creator.id,
            content=f"{senior.username} missed a reminder: {reminder.title}",
            priority="High",
            timestamp=now,
            message_type="system"
        )
        db.session.add(msg_to_contact)

@celery.task
def check_and_notify_reminders():
    now = datetime.now(timezone.utc)
    grace_period = timedelta(minutes=5)
    reminders = Reminder.query.filter_by(is_active=True).all()
    for reminder in reminders:
        if should_trigger(reminder, now):
            scheduled_dt = datetime.combine(now.date(), reminder.time, tzinfo=timezone.utc)
            due_window_start = scheduled_dt
            due_window_end = scheduled_dt + timedelta(minutes=5)
            if due_window_start <= now <= due_window_end:
                send_due_notification(reminder, now)
                reminder.last_triggered = now
                db.session.commit()
                continue  # Don't send missed if just sent due
            missed_window = scheduled_dt + grace_period
            if now > missed_window:
                send_missed_notification(reminder, now)
                reminder.last_triggered = now
                db.session.commit()
    db.session.commit()
