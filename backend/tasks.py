from datetime import datetime, timedelta, timezone
from backend.celery import celery
from backend.models import Reminder, Message, User, db
from backend.utils import should_trigger

def send_missed_reminder(reminder, now):
    senior = reminder.senior
    contacts = senior.get_caregivers() + senior.get_family_members()

    msg_content = f"Missed Reminder: {reminder.title} at {reminder.time.strftime('%H:%M')}"

    msg_to_senior = Message(
        sender_id=senior.id,
        receiver_id=senior.id,
        content=msg_content,
        timestamp=now
    )
    db.session.add(msg_to_senior)

    for user in contacts:
        msg_to_contact = Message(
            sender_id=senior.id,
            receiver_id=user.id,
            content=f"{senior.username} missed a reminder: {reminder.title}",
            timestamp=now
        )
        db.session.add(msg_to_contact)

@celery.task
def check_and_send_reminders():
    now = datetime.now(timezone.utc)
    grace_period = timedelta(minutes=5)

    reminders = Reminder.query.filter_by(is_active=True).all()

    for reminder in reminders:
        scheduled_time = datetime.combine(now.date(), reminder.time, tzinfo=timezone.utc)

        if should_trigger(reminder, now):
            if now >= scheduled_time + grace_period:
                send_missed_reminder(reminder, now)
                reminder.last_triggered = now
                db.session.commit()
