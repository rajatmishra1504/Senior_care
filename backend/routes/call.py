from flask import Blueprint, request, jsonify
from flask_jwt_extended import jwt_required, get_jwt_identity
from backend.models import db, User
from datetime import datetime, timedelta
from backend.services.access import can_contact
import uuid

call_bp = Blueprint('call', __name__, url_prefix="/api/call")

# In-memory store for active calls (use DB in production)
# Structure: { room_id: { "created_by": user_id, "participants": set(), "created_at": datetime } }
active_calls = {}

@call_bp.route('/create', methods=['POST'])
@jwt_required()
def create_call():
    """Create a new call room."""
    user_id = get_jwt_identity()
    room_id = str(uuid.uuid4())
    # Expire abandoned rooms and their identifiers after six hours.
    now = datetime.utcnow()
    for stale in list(active_calls):
        if now - active_calls[stale]["created_at"] > timedelta(hours=6):
            active_calls.pop(stale, None)

    active_calls[room_id] = {
        "created_by": user_id,
        "participants": {user_id},
        "created_at": datetime.utcnow()
    }

    return jsonify({
        "room_id": room_id,
        "created_by": user_id,
        "message": "Call room created successfully."
    }), 201


@call_bp.route('/join/<room_id>', methods=['POST'])
@jwt_required()
def join_call(room_id):
    """Join an existing call room."""
    user_id = get_jwt_identity()

    if room_id not in active_calls:
        return jsonify({"error": "Call room not found"}), 404

    creator = active_calls[room_id]["created_by"]
    if str(user_id) != str(creator) and not can_contact(creator, user_id):
        return jsonify({"error": "Call room not found"}), 404
    if datetime.utcnow() - active_calls[room_id]["created_at"] > timedelta(hours=6):
        active_calls.pop(room_id, None)
        return jsonify({"error": "Call room not found"}), 404
    active_calls[room_id]["participants"].add(user_id)

    return jsonify({
        "room_id": room_id,
        "participants": list(active_calls[room_id]["participants"]),
        "message": "Joined the call successfully."
    }), 200


@call_bp.route('/leave/<room_id>', methods=['POST'])
@jwt_required()
def leave_call(room_id):
    """Leave a call room."""
    user_id = get_jwt_identity()

    if room_id not in active_calls:
        return jsonify({"error": "Call room not found"}), 404

    if user_id not in active_calls[room_id]["participants"]:
        return jsonify({"error": "Call room not found"}), 404
    active_calls[room_id]["participants"].discard(user_id)

    # If room becomes empty, delete it
    if not active_calls[room_id]["participants"]:
        del active_calls[room_id]
        return jsonify({"message": "Left the call. Room closed."}), 200

    return jsonify({"message": "Left the call successfully."}), 200


@call_bp.route('/active', methods=['GET'])
@jwt_required()
def get_active_calls():
    """Get a list of active calls."""
    user_id = get_jwt_identity()
    calls_list = [
        {
            "room_id": room_id,
            "created_by": data["created_by"],
            "participants": list(data["participants"]),
            "created_at": data["created_at"].isoformat()
        }
        for room_id, data in active_calls.items()
        if (user_id in data["participants"] or can_contact(data["created_by"], user_id))
        and datetime.utcnow() - data["created_at"] <= timedelta(hours=6)
    ]
    return jsonify(calls_list), 200
