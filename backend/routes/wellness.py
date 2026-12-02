"""Explicit, voluntary wellness check-ins sent to the senior's accepted care team."""
from datetime import datetime, timezone

from flask import Blueprint, jsonify, request
from flask_jwt_extended import get_jwt_identity, jwt_required

from backend.models import Message, User, db
from backend.security import rate_limit
from backend.socket_io import emit_new_message

wellness_bp = Blueprint("wellness", __name__, url_prefix="/api/v1/wellness")

TEXT = {
    "well": "Wellness check-in: I am doing well.",
    "call": "Wellness check-in: Please call me when you can.",
}


@wellness_bp.route("/check-in", methods=["POST"])
@jwt_required()
@rate_limit(10, 60)
def check_in():
    senior = db.session.get(User, int(get_jwt_identity()))
    if not senior or senior.flagged or senior.role.name != "senior":
        return jsonify({"error": "Senior accounts only"}), 403
    data = request.get_json(silent=True)
    if not isinstance(data, dict) or not isinstance(data.get("status"), str) or data["status"] not in TEXT:
        return jsonify({"error": "Choose a check-in status"}), 400
    if data.get("share") is not True:
        return jsonify({"error": "Confirm sharing with your connected care team"}), 400
    recipients = [u for u in senior.related_users if not u.flagged]
    if not recipients:
        return jsonify({"error": "No connected care team members. Connect with someone first."}), 409
    messages = []
    for recipient in recipients:
        row = Message(sender_id=senior.id, receiver_id=recipient.id,
                      content=TEXT[data["status"]], message_type="user",
                      priority="Low", timestamp=datetime.now(timezone.utc))
        db.session.add(row)
        messages.append(row)
    db.session.commit()
    for row in messages:
        emit_new_message(senior.id, row.receiver_id, {
            "id": row.id, "sender_id": senior.id, "receiver_id": row.receiver_id,
            "content": row.content, "timestamp": row.timestamp.isoformat(),
            "sender_name": senior.username, "is_read": False,
        })
    return jsonify({"alerts_saved": len(messages), "delivery_confirmed": False}), 201
