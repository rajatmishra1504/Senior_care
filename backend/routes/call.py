from flask_socketio import SocketIO, emit, join_room, leave_room, disconnect
from flask_jwt_extended import decode_token, get_jwt_identity
from backend.models import User, Message, db
from datetime import datetime, timezone
from flask import request
import logging

socketio = SocketIO(cors_allowed_origins="*")

# Store user sessions
user_sessions = {}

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
        user_id = int(decoded_token['sub'])  # Ensure it's an integer
        
        # Store user session
        user_sessions[request.sid] = {
            'user_id': user_id,
            'connected_at': datetime.now()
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
        if request.sid not in user_sessions:
            return
        
        user_id = user_sessions[request.sid]['user_id']
        other_user_id = data.get('other_user_id')
        
        if not other_user_id:
            return
        
        # Ensure both IDs are integers for comparison
        other_user_id = int(other_user_id)
        
        # Create room name (consistent ordering)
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
        if request.sid not in user_sessions:
            return
        
        user_id = user_sessions[request.sid]['user_id']
        other_user_id = data.get('other_user_id')
        
        if not other_user_id:
            return
        
        # Ensure both IDs are integers for comparison
        other_user_id = int(other_user_id)
        
        # Create room name (consistent ordering)
        room_name = f"chat_{min(user_id, other_user_id)}_{max(user_id, other_user_id)}"
        leave_room(room_name)
        
        print(f"User {user_id} left chat room {room_name}")
        
    except Exception as e:
        print(f"Error leaving chat: {e}")

@socketio.on('send_message')
def on_send_message(data):
    """Handle real-time message sending"""
    try:
        if request.sid not in user_sessions:
            return
        
        sender_id = user_sessions[request.sid]['user_id']
        receiver_id = data.get('receiver_id')
        content = data.get('content')
        
        if not receiver_id or not content:
            emit('error', {'message': 'Missing required fields'})
            return
        
        # Ensure receiver_id is integer for comparison
        receiver_id = int(receiver_id)
        
        # Save message to database
        message = Message(
            sender_id=sender_id,
            receiver_id=receiver_id,
            content=content,
            priority=data.get('priority', 'Low'),
            message_type=data.get('message_type', 'user'),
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
            'sender_name': f"{sender.first_name} {sender.last_name}"
        }, room=f"user_{receiver_id}")
        
        print(f"Message sent from {sender_id} to {receiver_id}: {content}")
        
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
# ---------------------------------------------------

@socketio.on('call_offer')
def handle_call_offer(data):
    """
    Forward WebRTC SDP offer to the other user.
    data = { 'to_user_id': int, 'offer': sdp }
    """
    try:
        if request.sid not in user_sessions:
            return

        sender_id = user_sessions[request.sid]['user_id']
        to_user_id = data.get('to_user_id')
        offer = data.get('offer')

        if not to_user_id or not offer:
            emit('error', {'message': 'offer or to_user_id missing'})
            return

        print(f"[SIGNAL] Offer from {sender_id} to {to_user_id}")
        
        # Send offer to the recipient's personal socket room
        socketio.emit('receive_call_offer', {
            'from_user_id': sender_id,
            'offer': offer
        }, room=f"user_{to_user_id}")

    except Exception as e:
        print(f"Error in handle_call_offer: {e}")


@socketio.on('call_answer')
def handle_call_answer(data):
    """
    Forward WebRTC SDP answer to the caller.
    data = { 'to_user_id': int, 'answer': sdp }
    """
    try:
        if request.sid not in user_sessions:
            return

        sender_id = user_sessions[request.sid]['user_id']
        to_user_id = data.get('to_user_id')
        answer = data.get('answer')

        if not to_user_id or not answer:
            emit('error', {'message': 'answer or to_user_id missing'})
            return
        
        print(f"[SIGNAL] Answer from {sender_id} to {to_user_id}")
        
        socketio.emit('receive_call_answer', {
            'from_user_id': sender_id,
            'answer': answer
        }, room=f"user_{to_user_id}")

    except Exception as e:
        print(f"Error in handle_call_answer: {e}")


@socketio.on('ice_candidate')
def handle_ice_candidate(data):
    """
    Forward ICE candidate to the other user.
    data = { 'to_user_id': int, 'candidate': candidateDict }
    """
    try:
        if request.sid not in user_sessions:
            return
        
        sender_id = user_sessions[request.sid]['user_id']
        to_user_id = data.get('to_user_id')
        candidate = data.get('candidate')
        
        if not to_user_id or not candidate:
            emit('error', {'message': 'candidate or to_user_id missing'})
            return
        
        print(f"[SIGNAL] ICE candidate from {sender_id} to {to_user_id}")
        
        socketio.emit('receive_ice_candidate', {
            'from_user_id': sender_id,
            'candidate': candidate
        }, room=f"user_{to_user_id}")

    except Exception as e:
        print(f"Error in handle_ice_candidate: {e}")


@socketio.on('end_call')
def handle_end_call(data):
    """
    Notify other user that call has ended.
    data = { 'to_user_id': int }
    """
    try:
        sender_id = user_sessions[request.sid]['user_id']
        to_user_id = data.get('to_user_id')
        
        print(f"[SIGNAL] End call from {sender_id} to {to_user_id}")
        
        socketio.emit('call_ended', {
            'from_user_id': sender_id
        }, room=f"user_{to_user_id}")

    except Exception as e:
        print(f"Error in handle_end_call: {e}")

