from flask import Blueprint, jsonify
from flask_socketio import join_room
from flask_jwt_extended import jwt_required, get_jwt_identity
import time
from backend.socket_io import socketio
from backend.models import db,User,Message
from datetime import datetime, timezone

emergency_bp = Blueprint("emergency", __name__,url_prefix=  "/api/v1/emergency")

@emergency_bp.route("/", methods=["POST"])
@jwt_required()
def emergency_call():
    '''API endpoint to create a new emergency call'''
    #Creating the emergency call
    user_id = get_jwt_identity()
    senior = User.query.get(user_id)
    timestamp = int(time.time())
    room_name = f"senior-{user_id}-emergency-{timestamp}"
    related_users = senior.related_users
    user_ids = [user.id for user in related_users]
    print(user_ids)
    for uid in user_ids:
        socketio.emit(
            "emergency_alert",
            {
                "room": room_name,
                "jitsi_url": f"https://meet.jit.si/{room_name}",
                "senior_id": senior.id,
                "senior_name": senior.username,
            },
            room=f"user_{uid}",
            namespace="/alerts"
        )#emit a emergency alert to be received by the frontend
        msg_to_related_users = Message(
        receiver_id=uid,
        content=f"Emergency Call from {senior.username}! Join at https://meet.jit.si/{room_name}",
        priority="High",
        timestamp=datetime.now(timezone.utc),
        message_type="system"
    )
    db.session.add(msg_to_related_users)
    db.session.commit() 


    return jsonify({
        "room": room_name,
        "jitsi_url": f"https://meet.jit.si/{room_name}"
    }), 200

@socketio.on("join", namespace="/alerts")
def on_join(data):
    room = data.get("room")
    if room:
        join_room(room)
