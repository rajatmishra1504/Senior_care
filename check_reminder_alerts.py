# Usage: flask shell < check_reminder_alerts.py
from backend.models import db, User, Reminder, Message, senior_association
from sqlalchemy import and_

# ---- CONFIGURE THESE ----
CAREGIVER_USERNAME = 'c'  # change as needed
SENIOR_USERNAME = 'ss'    # change as needed

# 1. Get caregiver and senior
caregiver = User.query.filter_by(username=CAREGIVER_USERNAME).first()
senior = User.query.filter_by(username=SENIOR_USERNAME).first()

print(f"Caregiver: {caregiver}")
print(f"Senior: {senior}")

# 2. Check association
a = db.session.query(senior_association).filter(
    and_(
        senior_association.c.related_id == caregiver.id,
        senior_association.c.senior_id == senior.id,
        senior_association.c.relation_type == 'caregiver'
    )
).first()
print(f"Caregiver assigned to senior? {'Yes' if a else 'No'}")

# 3. List reminders for this senior created by this caregiver
reminders = Reminder.query.filter_by(senior_id=senior.id, created_by=caregiver.id).all()
print(f"Reminders for {senior.username} created by {caregiver.username}:")
for r in reminders:
    print(f"  - {r.id}: {r.title} | active={r.is_active} done={r.is_done} grace_notified={r.grace_period_notified}")

# 4. List missed reminder system messages for this caregiver about this senior
msgs = Message.query.filter(
    and_(
        Message.receiver_id == caregiver.id,
        Message.message_type == 'system',
        Message.content.like(f"%{senior.username} missed a reminder%")
    )
).order_by(Message.timestamp.desc()).all()
print(f"System messages for caregiver {caregiver.username} about {senior.username}:")
for m in msgs:
    print(f"  - {m.id}: {m.content} | {m.timestamp} | read={m.is_read}")
