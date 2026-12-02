"""Relationship-based authorization for communication channels."""
from backend.models import User, db, senior_association


def can_contact(sender_id, receiver_id):
    """Only active users with an accepted senior-care relationship can initiate contact."""
    try:
        sender_id, receiver_id = int(sender_id), int(receiver_id)
    except (ValueError, TypeError, OverflowError):
        return False
    if sender_id == receiver_id:
        return False
    sender, receiver = db.session.get(User, sender_id), db.session.get(User, receiver_id)
    if not sender or not receiver or sender.flagged or receiver.flagged:
        return False
    rel = senior_association
    return db.session.execute(rel.select().where(
        ((rel.c.senior_id == sender_id) & (rel.c.related_id == receiver_id)) |
        ((rel.c.senior_id == receiver_id) & (rel.c.related_id == sender_id))
    )).first() is not None
