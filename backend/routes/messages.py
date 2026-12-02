from flask import Blueprint, request, jsonify
from flask_jwt_extended import jwt_required, get_jwt_identity
from backend.models import db, User, Message  
from backend.socket_io import emit_new_message, emit_read_receipt
from datetime import datetime, timezone
from backend.services.access import can_contact

chat_bp = Blueprint('chat', __name__,  url_prefix="/api/v1/messages")

# Get current user from JWT
def get_current_user():
    user_id = get_jwt_identity()
    return db.session.get(User, user_id)

#Send a message
@chat_bp.route('/chat/send', methods=['POST'])
@jwt_required()
def send_message():
    '''Function to send a message'''
    data = request.get_json(silent=True)
    if not isinstance(data, dict):
        return jsonify({"msg": "Missing required fields"}), 400
    receiver_id = data.get('receiver_id')
    content = data.get('content')
    priority = data.get('priority', 'Low')
    message_type = 'user'  # privileged alert types cannot be supplied by chat clients

    sender = get_current_user()
    if not sender or not receiver_id or not content:
        return jsonify({"msg": "Missing required fields"}), 400

    if not isinstance(content, str) or not content.strip() or len(content) > 4000 or priority not in ("Low", "Medium", "High"):
        return jsonify({"msg": "Invalid message"}), 400
    if not can_contact(sender.id, receiver_id):
        return jsonify({"msg": "Recipient not found or not connected"}), 404
    receiver_id = int(receiver_id)

    message = Message(
        sender_id=sender.id,
        receiver_id=receiver_id,
        content=content,
        priority=priority,
        message_type=message_type,
        timestamp=datetime.now(timezone.utc)
    )
    db.session.add(message)
    db.session.commit()
    
    # Emit real-time message
    message_data = {
        'id': message.id,
        'sender_id': sender.id,
        'receiver_id': receiver_id,
        'content': content,
        'timestamp': message.timestamp.isoformat(),
        'sender_name': sender.username,
        'is_read': False
    }
    emit_new_message(sender.id, receiver_id, message_data)
    
    return jsonify({"msg": "Message sent successfully", "message": message_data}), 201


#Get messages between current user and another user
@chat_bp.route('/chat/<int:with_user_id>', methods=['GET'])
@jwt_required()
def get_messages(with_user_id):
    '''Function to get all messages with another user'''
    current_user = get_current_user()

    messages = Message.query.filter(
        ((Message.sender_id == current_user.id) & (Message.receiver_id == with_user_id)) |
        ((Message.sender_id == with_user_id) & (Message.receiver_id == current_user.id)),
        Message.message_type == 'user'  # Only show regular user messages, not caregiver_alert messages
    ).order_by(Message.timestamp.asc()).all()

    result = [{
        "id": m.id,
        "sender_id": m.sender_id,
        "receiver_id": m.receiver_id,
        "content": m.content,
        "timestamp": m.timestamp.isoformat(),
        "is_read": m.is_read,
        "priority": m.priority,
        "message_type": m.message_type
    } for m in messages]

    return jsonify(result), 200


# Mark message as read
@chat_bp.route('/chat/read/<int:message_id>', methods=['POST'])
@jwt_required()
def mark_as_read(message_id):
    '''Function to mark a message as read'''
    current_user = get_current_user()
    message = Message.query.get(message_id)
    
    if not message or message.receiver_id != current_user.id:
        return jsonify({"msg": "Message not found or unauthorized"}), 404

    # Only emit read receipt if message wasn't already read
    was_unread = not message.is_read
    
    message.is_read = True
    db.session.commit()
    
    # Emit read receipt to sender if message was previously unread
    if was_unread:
        emit_read_receipt(message.sender_id, current_user.id, message_id)
    
    return jsonify({"msg": "Message marked as read"}), 200

@chat_bp.route('/conversations', methods=['GET'])
@jwt_required()
def get_conversations():
    '''Function to get all conversations for a user'''
    current_user = get_current_user()
    if not current_user:
        return jsonify({"msg": "User not found"}), 404

    current_user_id = current_user.id

    all_related_messages = Message.query.filter(
        (Message.sender_id == current_user_id) | (Message.receiver_id == current_user_id)
    ).order_by(Message.timestamp.desc()).all()

    conversations_map = {}

    for message in all_related_messages:
        other_user_id = message.receiver_id if message.sender_id == current_user_id else message.sender_id

        if other_user_id not in conversations_map:
            other_user = db.session.get(User, other_user_id)
            if not other_user:
                continue

            conversations_map[other_user_id] = {
                "other_user_id": other_user_id,
                "other_username": other_user.username,
                "last_message": {
                    "id": message.id,
                    "content": message.content,
                    "timestamp": message.timestamp.isoformat(),
                    "sender_id": message.sender_id,
                    "receiver_id": message.receiver_id,
                    "is_read": message.is_read
                },
                "unread_count": 0
            }

        if message.receiver_id == current_user_id and not message.is_read:
            conversations_map[other_user_id]["unread_count"] += 1

    result_list = list(conversations_map.values())
    result_list.sort(key=lambda x: x['last_message']['timestamp'], reverse=True)

    return jsonify(result_list), 200
