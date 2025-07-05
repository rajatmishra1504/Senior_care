from your_app import celery, db
from your_app.models import User, Message
from datetime import datetime, timezone

@celery.task
def notify_users_of_call(initiator_id, receiver_ids, jitsi_room_url):
    initiator = db.session.get(User, initiator_id)
    if not initiator:
        return

    for rid in receiver_ids:
        receiver = db.session.get(User, rid)
        if receiver:
            # Save a message in DB (this is optional; adjust as needed)
            message = Message(
                sender_id=initiator.id,
                receiver_id=receiver.id,
                content=f"You have an incoming call: {jitsi_room_url}",
                timestamp=datetime.now(timezone.utc),
                is_read=False
            )
            db.session.add(message)

    db.session.commit()
