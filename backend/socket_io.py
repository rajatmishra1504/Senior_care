from datetime import datetime, timezone, timedelta
import threading
import time
from backend.models import Reminder, User, db, Message
from backend.services.access import can_contact
from sqlalchemy import and_

def reset_all_daily_reminders(now):
    '''Reset all daily reminders for new day across all seniors'''
    today = now.date()
    
    # Get all daily reminders
    daily_reminders = Reminder.query.filter(
        Reminder.is_active == True,
        Reminder.frequency == 'daily'
    ).all()
    
    for reminder in daily_reminders:
        # Check if we need to reset for a new day
        if reminder.last_triggered:
            last_trigger_date = reminder.last_triggered.date()
            # If it's a new day, reset the daily reminder status
            if today > last_trigger_date:
                reminder.is_done = False
                reminder.status = None
                reminder.grace_period_notified = False
                # Don't reset missed_count - keep it for historical tracking
                
        # For reminders that haven't been triggered yet, set up for today
        elif reminder.start_date <= today:
            # TIMING FIX: Use local time instead of UTC
            today_reminder_time = datetime.combine(today, reminder.time)
            if now <= today_reminder_time:  # Only reset if the time hasn't passed yet
                reminder.is_done = False
                reminder.status = None
                reminder.grace_period_notified = False
    
    # Commit all changes at once for efficiency
    db.session.commit()

def missed_reminder_background_thread(app):
    import sys
    print("[MissedReminderThread] Background thread started", file=sys.stderr)
    last_risk_check = None
    with app.app_context():
        while True:
            # TIMING FIX: Use local time instead of UTC to match user's timezone
            now = datetime.now()  # Local time instead of UTC
            
            # First, reset daily reminders for all seniors
            reset_all_daily_reminders(now)

            # Health-risk history and hourly risk checks (never stop the reminder loop)
            try:
                from backend.ai.health_risk import record_missed_occurrences, run_risk_checks
                record_missed_occurrences(now)
                if last_risk_check is None or now - last_risk_check >= timedelta(hours=1):
                    last_risk_check = now
                    run_risk_checks(now, socketio)
            except Exception as exc:
                db.session.rollback()
                print(f"[MissedReminderThread] health-risk check failed: {exc}", file=sys.stderr)
            
            reminders = Reminder.query.filter_by(is_active=True).all()
            print(f"[MissedReminderThread] Checking {len(reminders)} reminders at {now}", file=sys.stderr)
            for reminder in reminders:
                # Only check reminders that are not done and not already notified
                if not reminder.is_done and not reminder.grace_period_notified:
                    # For daily reminders, use the reminder's start_date or today's date
                    if reminder.frequency == 'daily':
                        # A daily reminder is due at its time *today* (using the start
                        # date marked it missed every morning before it was due).
                        scheduled_dt = datetime.combine(now.date(), reminder.time)
                    else:
                        scheduled_dt = datetime.combine(reminder.start_date, reminder.time)
                        
                    grace_deadline = scheduled_dt + timedelta(minutes=reminder.grace_period_minutes or 30)
                    
                    # Debug logging for timing issues
                    print(f"[MissedReminderThread] Checking {reminder.title}: now={now}, scheduled={scheduled_dt}, grace_deadline={grace_deadline}", file=sys.stderr)
                    
                    # For daily reminders, only mark as missed if it's today's reminder
                    should_check = True
                    if reminder.frequency == 'daily':
                        should_check = reminder.start_date <= now.date()
                    
                    if should_check and now > grace_deadline:
                        print(f"[MissedReminderThread] Missed detected: {reminder.title} (ID: {reminder.id}) for senior {reminder.senior_id}", file=sys.stderr)
                        # Mark as missed and notified
                        reminder.grace_period_notified = True
                        reminder.missed_count = (reminder.missed_count or 0) + 1
                        reminder.status = "missed"
                        db.session.commit()
                        # Send real-time alert only to the caregiver who created the reminder
                        senior = reminder.senior
                        creator = User.query.get(reminder.created_by) if reminder.created_by else None
                        
                        notification = {
                            "type": "reminder_missed",
                            "reminder_id": reminder.id,
                            "title": reminder.title,
                            "message": f"{senior.username} missed a reminder: {reminder.title}",
                            "time": reminder.time.strftime('%H:%M'),
                            "senior_name": senior.username,
                            "senior_id": senior.id
                        }
                        
                        # Only notify the caregiver who created the reminder
                        if creator and creator.role.name == 'caregiver':
                            # Create a caregiver alert message for the missed reminder
                            missed_msg = Message(
                                sender_id=senior.id,
                                receiver_id=creator.id,
                                content=notification["message"],
                                priority="High",
                                message_type="caregiver_alert"
                            )
                            db.session.add(missed_msg)
                            db.session.commit()
                            print(f"[MissedReminderThread] Created missed alert Message for caregiver {creator.id} (creator)", file=sys.stderr)
                            socketio.emit(
                                "reminder_notification",
                                notification,
                                room=f"user_{creator.id}",
                                namespace="/alerts"
                            )
            time.sleep(30)  # Check every 30 seconds



# --- Imports (move to very top) ---
from flask_socketio import SocketIO, emit, join_room, leave_room, disconnect
from flask_jwt_extended import decode_token, get_jwt_identity
from backend.models import User, Message, db
from datetime import datetime, timezone, timedelta
from flask import request
import logging

socketio = SocketIO(cors_allowed_origins="*", logger=False, engineio_logger=False)

@socketio.on('connect', namespace='/alerts')
def on_connect_alerts(auth):
    try:
        token = auth.get('token') if auth else None
        if not token:
            print("No token provided (/alerts)")
            disconnect()
            return False
        decoded_token = decode_token(token)
        from backend.models import RevokedToken
        from backend.routes.auth import valid_session_claim
        user_id = int(decoded_token['sub'])
        user = db.session.get(User, user_id)
        if decoded_token.get("type") != "access" or not valid_session_claim(user, decoded_token) or RevokedToken.is_revoked(decoded_token["jti"]):
            return False
        user_sessions[request.sid] = {
            'user_id': user_id,
            'connected_at': datetime.now(),
            'claims': decoded_token
        }
        join_room(f"user_{user_id}")
        print(f"[ALERTS] User {user_id} connected with session {request.sid}")
        emit('connected', {'status': 'Connected successfully (/alerts)'})
    except Exception as e:
        print(f"[ALERTS] Connection error: {e}")
        disconnect()
        return False

@socketio.on('disconnect', namespace='/alerts')
def on_disconnect_alerts():
    if request.sid in user_sessions:
        user_id = user_sessions[request.sid]['user_id']
        leave_room(f"user_{user_id}")
        del user_sessions[request.sid]
        print(f"[ALERTS] User {user_id} disconnected (/alerts)")
user_sessions = {}


def current_socket_session():
    from backend.routes.auth import valid_session_claim
    from backend.models import RevokedToken
    session = user_sessions.get(request.sid)
    if not session:
        return None
    claims = session.get('claims', {})
    user = db.session.get(User, session['user_id'])
    if (claims.get('exp', 0) <= time.time() or not valid_session_claim(user, claims)
            or RevokedToken.is_revoked(claims.get('jti'))):
        disconnect()
        return None
    return session

@socketio.on('connect')
def on_connect(auth):
    """Handle client connection"""
    try:
        # Get token from auth data
        token = auth.get('token') if auth else None
        if not token:
            print("No token provided")
            disconnect()
            return False
        
        # Decode token to get user ID
        decoded_token = decode_token(token)
        from backend.models import RevokedToken
        from backend.routes.auth import valid_session_claim
        user_id = int(decoded_token['sub'])
        user = db.session.get(User, user_id)
        if decoded_token.get("type") != "access" or not valid_session_claim(user, decoded_token) or RevokedToken.is_revoked(decoded_token["jti"]):
            return False  # Ensure it's an integer
        
        # Store user session
        user_sessions[request.sid] = {
            'user_id': user_id,
            'connected_at': datetime.now(),
            'claims': decoded_token
        }
        
        # Join user to their personal room
        join_room(f"user_{user_id}")
        
        print(f"User {user_id} connected with session {request.sid}")
        emit('connected', {'status': 'Connected successfully'})
        
    except Exception as e:
        print(f"Connection error: {e}")
        disconnect()
        return False

@socketio.on('disconnect')
def on_disconnect():
    """Handle client disconnection"""
    if request.sid in user_sessions:
        user_id = user_sessions[request.sid]['user_id']
        leave_room(f"user_{user_id}")
        del user_sessions[request.sid]
        print(f"User {user_id} disconnected")

@socketio.on('join_chat')
def on_join_chat(data):
    """Join a specific chat room"""
    try:
        if not current_socket_session():
            return
        
        user_id = user_sessions[request.sid]['user_id']
        other_user_id = data.get('other_user_id')
        
        if not other_user_id:
            return
        
        other_user_id = int(other_user_id)
        if not can_contact(user_id, other_user_id):
            return
        
        room_name = f"chat_{min(user_id, other_user_id)}_{max(user_id, other_user_id)}"
        join_room(room_name)
        
        emit('joined_chat', {'room': room_name, 'other_user_id': other_user_id})
        print(f"User {user_id} joined chat room {room_name}")
        
    except Exception as e:
        print(f"Error joining chat: {e}")

@socketio.on('leave_chat')
def on_leave_chat(data):
    """Leave a specific chat room"""
    try:
        if not current_socket_session():
            return
        
        user_id = user_sessions[request.sid]['user_id']
        other_user_id = data.get('other_user_id')
        
        if not other_user_id:
            return
        
        other_user_id = int(other_user_id)
        
        room_name = f"chat_{min(user_id, other_user_id)}_{max(user_id, other_user_id)}"
        leave_room(room_name)
        
        print(f"User {user_id} left chat room {room_name}")
        
    except Exception as e:
        print(f"Error leaving chat: {e}")

@socketio.on('send_message')
def on_send_message(data):
    """Handle real-time message sending"""
    try:
        if not current_socket_session():
            return
        
        sender_id = user_sessions[request.sid]['user_id']
        receiver_id = data.get('receiver_id')
        content = data.get('content')
        
        if not receiver_id or not content:
            emit('error', {'message': 'Missing required fields'})
            return
        
        # Ensure receiver_id is integer for comparison
        receiver_id = int(receiver_id)
        if not can_contact(sender_id, receiver_id) or not isinstance(content, str) or not content.strip() or len(content) > 4000:
            emit('error', {'message': 'Invalid message or recipient not connected'})
            return
        
        # Save message to database
        message = Message(
            sender_id=sender_id,
            receiver_id=receiver_id,
            content=content,
            priority=data.get('priority', 'Low'),
            message_type='user',
            timestamp=datetime.now(timezone.utc)
        )
        db.session.add(message)
        db.session.commit()
        
        # Get sender info
        sender = db.session.get(User, sender_id)
        
        # Prepare message data
        message_data = {
            'id': message.id,
            'sender_id': sender_id,
            'receiver_id': receiver_id,
            'content': content,
            'timestamp': message.timestamp.isoformat(),
            'sender_name': sender.username,
            'is_read': False
        }
        
        # Send to chat room
        room_name = f"chat_{min(sender_id, receiver_id)}_{max(sender_id, receiver_id)}"
        socketio.emit('new_message', message_data, room=room_name)
        
        # Send notification to receiver's personal room
        socketio.emit('message_notification', {
            'message': message_data,
            'sender_name': sender.username
        }, room=f"user_{receiver_id}")
        
        print("Message saved")
        
    except Exception as e:
        print(f"Error sending message: {e}")
        emit('error', {'message': 'Failed to send message'})

# Function to emit message from API routes
def emit_new_message(sender_id, receiver_id, message_data):
    """Emit new message to connected clients"""
    try:
        # Ensure IDs are integers
        sender_id = int(sender_id)
        receiver_id = int(receiver_id)
        
        # Send to chat room
        room_name = f"chat_{min(sender_id, receiver_id)}_{max(sender_id, receiver_id)}"
        socketio.emit('new_message', message_data, room=room_name)
        
        # Send notification to receiver
        socketio.emit('message_notification', {
            'message': message_data,
            'sender_name': message_data.get('sender_name', 'Unknown')
        }, room=f"user_{receiver_id}")
        
    except Exception as e:
        print(f"Error emitting message: {e}")

def emit_read_receipt(sender_id, receiver_id, message_id):
    """Emit read receipt to the sender when a message is marked as read"""
    try:
        # Ensure IDs are integers
        sender_id = int(sender_id)
        receiver_id = int(receiver_id)
        
        print(f"📖 Emitting read receipt for message {message_id} from {receiver_id} to {sender_id}")
        
        # Send read receipt to sender's personal room
        socketio.emit('message_read', {
            'message_id': message_id,
            'reader_id': receiver_id,
            'read_at': datetime.now(timezone.utc).isoformat()
        }, room=f"user_{sender_id}")
        
        # Also send to the chat room for real-time updates
        room_name = f"chat_{min(sender_id, receiver_id)}_{max(sender_id, receiver_id)}"
        socketio.emit('message_read', {
            'message_id': message_id,
            'reader_id': receiver_id,
            'read_at': datetime.now(timezone.utc).isoformat()
        }, room=room_name)
        
    except Exception as e:
        print(f"Error emitting read receipt: {e}")

# ---------------------------------------------------
# WebRTC Signaling Events for Real-time Calling 
# (Supports room_id AND to_user_id)
# ---------------------------------------------------

def _signal_target(data):
    """Direct calls are restricted to accepted care relationships.
    Room calls require authorized membership in the server-created room.
    """
    session = current_socket_session()
    if not session or not isinstance(data, dict):
        return None, None
    sender_id = session["user_id"]
    room_id = data.get("room_id")
    if room_id:
        from backend.routes.call import active_calls
        if not isinstance(room_id, str):
            return None, None
        room = active_calls.get(room_id)
        if room and str(sender_id) in {str(uid) for uid in room["participants"]}:
            return sender_id, "call_" + room_id
        return None, None
    target = data.get("to_user_id")
    if can_contact(sender_id, target):
        return sender_id, f"user_{int(target)}"
    return None, None


@socketio.on("join_call_room")
def join_call_room(data):
    if isinstance(data, dict) and data.get("room_id"):
        sender, target = _signal_target(data)
        if sender is not None:
            join_room(target)


def _relay_signal(data, event, field=None):
    sender, target = _signal_target(data)
    if sender is None:
        emit("error", {"message": "Call recipient or room not authorized"})
        return
    payload = {"from_user_id": sender}
    if field:
        payload[field] = data.get(field)
    if event == "receive_call_offer" and data.get("call_type") in ("audio", "video"):
        payload["call_type"] = data["call_type"]
    socketio.emit(event, payload, room=target, skip_sid=request.sid)


@socketio.on("call_offer")
def handle_call_offer(data):
    _relay_signal(data, "receive_call_offer", "offer")


@socketio.on("call_answer")
def handle_call_answer(data):
    _relay_signal(data, "receive_call_answer", "answer")


@socketio.on("ice_candidate")
def handle_ice_candidate(data):
    _relay_signal(data, "receive_ice_candidate", "candidate")


@socketio.on("end_call")
def handle_end_call(data):
    _relay_signal(data, "call_ended")


@socketio.on("call_rejected")
def handle_call_rejected(data):
    _relay_signal(data, "call_rejected")
