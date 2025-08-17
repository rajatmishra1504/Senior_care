from flask import Blueprint, request, jsonify
from flask_jwt_extended import jwt_required, get_jwt_identity
from backend.models import db, User, Message, Reminder, Role, senior_association
from datetime import datetime, timezone
from sqlalchemy import and_, or_

message_alerts_bp = Blueprint('message_alerts', __name__, url_prefix="/api/v1/message-alerts")

def get_current_user():
    user_id = get_jwt_identity()
    return db.session.get(User, user_id)

@message_alerts_bp.route('/missed-reminders', methods=['GET'])
@jwt_required()
def get_missed_reminder_alerts():
    """Get all missed reminder alerts for caregivers"""
    current_user = get_current_user()
    if not current_user or current_user.role.name != 'caregiver':
        return jsonify({"error": "Unauthorized"}), 403

    # Get all seniors assigned to this caregiver
    senior_ids = db.session.query(senior_association.c.senior_id).filter(
        and_(
            senior_association.c.related_id == current_user.id,
            senior_association.c.relation_type == 'caregiver'
        )
    ).all()
    senior_ids = [s[0] for s in senior_ids]

    # Get missed reminder alerts (caregiver alert messages about missed reminders)
    missed_alerts = Message.query.filter(
        and_(
            Message.receiver_id == current_user.id,
            Message.message_type == "caregiver_alert"
        )
    ).order_by(Message.timestamp.desc()).all()

    alerts_data = []
    # Build a map of assigned senior usernames for fallback
    assigned_seniors = {s.id: s.username for s in User.query.filter(User.id.in_(senior_ids)).all()}
    for alert in missed_alerts:
        # Extract senior name and reminder info from content
        content_parts = alert.content.split(" missed a reminder: ")
        senior_name = content_parts[0] if len(content_parts) > 1 else "Senior"
        reminder_title = content_parts[1] if len(content_parts) > 1 else alert.content

        # Try to find the reminder and check if it was set by the senior
        reminder = Reminder.query.filter_by(title=reminder_title.strip()).first()
        added_by_senior = False
        senior_id = None
        if reminder:
            senior_id = reminder.senior_id
            if reminder.created_by == reminder.senior_id:
                added_by_senior = True

        # Fallback: If reminder lookup fails, try to match senior by name from assigned_seniors
        if not senior_id:
            # Try to match by username (case-insensitive)
            for sid, uname in assigned_seniors.items():
                if uname.strip().lower() == senior_name.strip().lower():
                    senior_id = sid
                    break

        # Fallback: If still no senior_name, use assigned_seniors
        if not senior_name or senior_name == "Senior":
            if senior_id and senior_id in assigned_seniors:
                senior_name = assigned_seniors[senior_id]

        # Append extra info if added by senior
        display_content = alert.content
        if added_by_senior:
            display_content += " (This activity was added by the senior)"

        alerts_data.append({
            "id": alert.id,
            "senior_id": senior_id,
            "senior_name": senior_name,
            "reminder_title": reminder_title,
            "content": display_content,
            "timestamp": alert.timestamp.isoformat(),
            "is_read": alert.is_read,
            "priority": alert.priority
        })

    return jsonify({"alerts": alerts_data})

@message_alerts_bp.route('/mark-read/<int:alert_id>', methods=['POST'])
@jwt_required()
def mark_alert_read(alert_id):
    """Mark a message alert as read and prevent it from reappearing"""
    try:
        current_user = get_current_user()
        
        message = Message.query.get(alert_id)
        if not message or message.receiver_id != current_user.id:
            return jsonify({"error": "Alert not found or unauthorized"}), 404

        # ENHANCED IGNORE FUNCTIONALITY: If this is a missed activity alert, mark the reminder as ignored
        if message.message_type == 'caregiver_alert' and 'MISSED ACTIVITY ALERT' in message.content:
            # Extract reminder title from the message content
            import re
            title_match = re.search(r"activity: '([^']+)'", message.content)
            if title_match:
                reminder_title = title_match.group(1)
                
                # Find the reminder and mark it as ignored to prevent future alerts
                reminder = Reminder.query.filter(
                    Reminder.title == reminder_title,
                    Reminder.created_by == current_user.id,  # Only if caregiver created it
                    Reminder.missed_count > 0
                ).first()
                
                if reminder:
                    reminder.ignored = True
                    reminder.ignored_by = current_user.id
                    reminder.ignored_at = datetime.now(timezone.utc)
                    print(f"Marked reminder '{reminder_title}' as ignored to prevent future alerts")

        # Delete the alert from the database to prevent reappearing on refresh
        db.session.delete(message)
        db.session.commit()
        
        return jsonify({"success": True, "message": "Alert deleted successfully and won't reappear"}), 200
    
    except Exception as e:
        db.session.rollback()
        return jsonify({"error": f"Database error: {str(e)}"}), 500

@message_alerts_bp.route('/ignore-activity/<int:activity_id>', methods=['POST'])
@jwt_required()
def ignore_activity(activity_id):
    """Ignore a missed activity"""
    current_user = get_current_user()
    if not current_user or current_user.role.name != 'caregiver':
        return jsonify({"error": "Unauthorized"}), 403

    try:
        # Find the reminder or activity
        reminder = Reminder.query.get(activity_id)
        if not reminder:
            return jsonify({"error": "Activity not found"}), 404

        # Check if current user is a caregiver of the senior
        if not reminder.senior_id in [s[0] for s in db.session.query(senior_association.c.senior_id).filter(
            and_(
                senior_association.c.related_id == current_user.id,
                senior_association.c.relation_type == 'caregiver'
            )
        ).all()]:
            return jsonify({"error": "Unauthorized"}), 403

        # Mark the reminder as ignored
        reminder.ignored = True
        reminder.ignored_by = current_user.id
        reminder.ignored_at = datetime.now(timezone.utc)
        
        db.session.commit()
        
        return jsonify({"message": "Activity ignored successfully"}), 200
        
    except Exception as e:
        db.session.rollback()
        return jsonify({"error": str(e)}), 500

@message_alerts_bp.route('/send-alarm-message', methods=['POST'])
@jwt_required()
def send_alarm_message():
    """Send an alarm message to senior with special high-priority notification"""
    current_user = get_current_user()
    if not current_user or current_user.role.name != 'caregiver':
        return jsonify({"error": "Unauthorized"}), 403

    data = request.json
    senior_id = data.get('senior_id')
    subject = data.get('subject')
    message_content = data.get('content')
    alarm_type = data.get('alarm_type', 'urgent')  # urgent, critical, reminder

    if not senior_id or not subject or not message_content:
        return jsonify({"error": "Missing required fields"}), 400

    try:
        # Verify the senior exists and caregiver has permission
        senior = User.query.get(senior_id)
        if not senior:
            return jsonify({"error": "Senior not found"}), 404

        # Check caregiver-senior relationship
        relationship_exists = db.session.query(senior_association).filter(
            and_(
                senior_association.c.senior_id == senior_id,
                senior_association.c.related_id == current_user.id,
                senior_association.c.relation_type == 'caregiver'
            )
        ).first()

        if not relationship_exists:
            return jsonify({"error": "Not authorized for this senior"}), 403

        # Create high-priority alarm message
        alarm_message = Message(
            sender_id=current_user.id,
            receiver_id=senior_id,
            content=f"🚨 ALARM: {subject}\n\n{message_content}",
            priority='High',
            message_type='caregiver_alert',  # Changed from 'alarm' to 'caregiver_alert'
            timestamp=datetime.now(timezone.utc)
        )
        
        db.session.add(alarm_message)
        db.session.commit()

        # Emit real-time alarm notification via WebSocket
        alarm_data = {
            'id': alarm_message.id,
            'type': 'alarm',
            'alarm_type': alarm_type,
            'sender_id': current_user.id,
            'sender_name': current_user.username,
            'receiver_id': senior_id,
            'subject': subject,
            'content': message_content,
            'priority': 'High',
            'timestamp': alarm_message.timestamp.isoformat(),
            'sound_required': True,
            'escalation_enabled': True
        }

        # Emit to senior's active sessions
        from backend.socket_io import socketio
        socketio.emit('alarm_notification', alarm_data, room=f'user_{senior_id}')
        
        # Also emit to other caregivers of this senior
        caregiver_ids = db.session.query(senior_association.c.related_id).filter(
            and_(
                senior_association.c.senior_id == senior_id,
                senior_association.c.relation_type == 'caregiver',
                senior_association.c.related_id != current_user.id
            )
        ).all()
        
        for caregiver_id in caregiver_ids:
            socketio.emit('alarm_sent_notification', {
                'message': f'Alarm sent to {senior.username} by {current_user.username}',
                'alarm_data': alarm_data
            }, room=f'user_{caregiver_id[0]}')

        return jsonify({
            "success": True,
            "message": "Alarm message sent successfully",
            "alarm_id": alarm_message.id,
            "alarm_type": alarm_type
        }), 201

    except Exception as e:
        db.session.rollback()
        return jsonify({"error": str(e)}), 500

@message_alerts_bp.route('/acknowledge-alarm/<int:alarm_id>', methods=['POST'])
@jwt_required()
def acknowledge_alarm(alarm_id):
    """Acknowledge an alarm to stop escalation and notify caregivers"""
    current_user = get_current_user()
    if not current_user:
        return jsonify({"error": "Unauthorized"}), 403

    try:
        # Find the alarm message
        alarm_message = Message.query.get(alarm_id)
        if not alarm_message:
            return jsonify({"error": "Alarm not found"}), 404

        # Only receiver can acknowledge the alarm
        if alarm_message.receiver_id != current_user.id:
            return jsonify({"error": "Not authorized to acknowledge this alarm"}), 403

        # Mark alarm as acknowledged
        alarm_message.is_read = True
        alarm_message.acknowledged_at = datetime.now(timezone.utc)
        db.session.commit()

        # Emit acknowledgment notification to all caregivers
        from backend.socket_io import socketio
        caregiver_ids = db.session.query(senior_association.c.related_id).filter(
            and_(
                senior_association.c.senior_id == current_user.id,
                senior_association.c.relation_type == 'caregiver'
            )
        ).all()
        
        ack_data = {
            'alarm_id': alarm_id,
            'acknowledged_by': current_user.username,
            'acknowledged_at': alarm_message.acknowledged_at.isoformat(),
            'senior_id': current_user.id
        }

        for caregiver_id in caregiver_ids:
            socketio.emit('alarm_acknowledged', ack_data, room=f'user_{caregiver_id[0]}')

        return jsonify({
            "success": True,
            "message": "Alarm acknowledged successfully",
            "acknowledged_at": alarm_message.acknowledged_at.isoformat()
        }), 200

    except Exception as e:
        db.session.rollback()
        return jsonify({"error": str(e)}), 500

@message_alerts_bp.route('/send-reminder-message', methods=['POST'])
@jwt_required()
def send_reminder_message():
    """Send a message to senior about missed reminder with priority"""
    current_user = get_current_user()
    if not current_user or current_user.role.name != 'caregiver':
        return jsonify({"error": "Unauthorized"}), 403

    data = request.json
    senior_id = data.get('senior_id')
    message_content = data.get('content')
    priority = data.get('priority', 'Medium')  # Low, Medium, High
    reminder_title = data.get('reminder_title', '')

    if not senior_id or not message_content:
        return jsonify({"error": "Missing required fields"}), 400

    # Verify caregiver has access to this senior
    association = db.session.query(senior_association).filter(
        and_(
            senior_association.c.related_id == current_user.id,
            senior_association.c.relation_type == 'caregiver',
            senior_association.c.senior_id == senior_id
        )
    ).first()

    if not association:
        return jsonify({"error": "Unauthorized to message this senior"}), 403

    # Create structured message with priority
    priority_prefix = {
        'Low': '📝',
        'Medium': '⚠️', 
        'High': '🚨'
    }.get(priority, '📝')

    # Clean up the content to avoid duplication
    # Extract subject and message from the content if it's formatted as "Subject: X\n\nMessage"
    if message_content.startswith("Subject: "):
        parts = message_content.split("\n\n", 1)
        if len(parts) == 2:
            subject_line = parts[0].replace("Subject: ", "").strip()
            actual_message = parts[1].strip()
            
            # Use the extracted subject as reminder_title if not provided
            if not reminder_title:
                reminder_title = subject_line
            
            # Use the actual message content
            clean_content = actual_message
        else:
            clean_content = message_content
    else:
        clean_content = message_content

    # Format the final message content properly
    if reminder_title:
        formatted_content = f"{priority_prefix} Reminder Follow-up\nSubject: {reminder_title}\n\n{clean_content}"
    else:
        formatted_content = f"{priority_prefix} Reminder Follow-up\n\n{clean_content}"

    try:
        message = Message(
            sender_id=current_user.id,
            receiver_id=senior_id,
            content=formatted_content,
            priority=priority,
            message_type="caregiver_alert",
            timestamp=datetime.now(timezone.utc)
        )
        
        db.session.add(message)
        db.session.commit()
        
        return jsonify({
            "success": True,
            "message": "Reminder message sent successfully",
            "message_id": message.id
        }), 201
        
    except Exception as e:
        db.session.rollback()
        return jsonify({"error": f"Database error: {str(e)}"}), 500

@message_alerts_bp.route('/ping-senior', methods=['POST'])
@jwt_required()
def ping_senior():
    """Send a quick ping/notification to senior"""
    current_user = get_current_user()
    if not current_user or current_user.role.name != 'caregiver':
        return jsonify({"error": "Unauthorized"}), 403

    data = request.json
    senior_id = data.get('senior_id')
    ping_type = data.get('ping_type', 'general')  # general, reminder, urgent

    if not senior_id:
        return jsonify({"error": "Senior ID required"}), 400

    # Verify caregiver has access to this senior
    association = db.session.query(senior_association).filter(
        and_(
            senior_association.c.related_id == current_user.id,
            senior_association.c.relation_type == 'caregiver',
            senior_association.c.senior_id == senior_id
        )
    ).first()

    if not association:
        return jsonify({"error": "Unauthorized to ping this senior"}), 403

    # Create ping message based on type
    ping_messages = {
        'general': f"👋 {current_user.username} is checking in on you!",
        'reminder': f"🔔 {current_user.username} wants to remind you about your activities",
        'urgent': f"🚨 {current_user.username} needs your attention - please check your reminders"
    }

    ping_priorities = {
        'general': 'Low',
        'reminder': 'Medium', 
        'urgent': 'High'
    }

    message = Message(
        sender_id=current_user.id,
        receiver_id=senior_id,
        content=ping_messages.get(ping_type, ping_messages['general']),
        priority=ping_priorities.get(ping_type, 'Low'),
        message_type="system",
        timestamp=datetime.now(timezone.utc)
    )
    
    db.session.add(message)
    db.session.commit()
    
    return jsonify({
        "success": True,
        "message": f"Ping sent to senior ({ping_type})",
        "message_id": message.id
    })

@message_alerts_bp.route('/alert-statistics', methods=['GET'])
@jwt_required()
def get_alert_statistics():
    """Get statistics about missed reminders for caregiver dashboard"""
    current_user = get_current_user()
    if not current_user or current_user.role.name != 'caregiver':
        return jsonify({"error": "Unauthorized"}), 403

    # Get all seniors assigned to this caregiver
    senior_ids = db.session.query(senior_association.c.senior_id).filter(
        and_(
            senior_association.c.related_id == current_user.id,
            senior_association.c.relation_type == 'caregiver'
        )
    ).all()
    senior_ids = [s[0] for s in senior_ids]

    # Count unread missed reminder alerts
    unread_alerts = Message.query.filter(
        and_(
            Message.receiver_id == current_user.id,
            Message.message_type == "caregiver_alert",
            Message.is_read == False
        )
    ).count()

    # Count total missed reminder alerts today
    today = datetime.now(timezone.utc).date()
    today_alerts = Message.query.filter(
        and_(
            Message.receiver_id == current_user.id,
            Message.message_type == "caregiver_alert",
            Message.content.like("%missed a reminder%"),
            db.func.date(Message.timestamp) == today
        )
    ).count()

    return jsonify({
        "unread_alerts": unread_alerts,
        "today_alerts": today_alerts,
        "total_seniors": len(senior_ids)
    })

@message_alerts_bp.route('/create-test-alert', methods=['POST'])
@jwt_required()
def create_test_alert():
    """Create a test missed reminder alert for testing purposes"""
    current_user = get_current_user()
    if not current_user or current_user.role.name != 'caregiver':
        return jsonify({"error": "Unauthorized"}), 403

    # Get the first senior assigned to this caregiver for testing
    senior_ids = db.session.query(senior_association.c.senior_id).filter(
        and_(
            senior_association.c.related_id == current_user.id,
            senior_association.c.relation_type == 'caregiver'
        )
    ).all()
    
    if not senior_ids:
        return jsonify({"error": "No seniors assigned to this caregiver"}), 400
    
    senior_id = senior_ids[0][0]
    senior_user = User.query.get(senior_id)
    
    if not senior_user:
        return jsonify({"error": "Senior user not found"}), 404

    # Create a test missed reminder alert
    test_message = Message(
        receiver_id=current_user.id,
        content=f"{senior_user.username} missed a reminder: Take morning medication",
        priority="High",
        message_type="system",
        timestamp=datetime.now(timezone.utc),
        is_read=False
    )
    
    db.session.add(test_message)
    db.session.commit()
    
    return jsonify({
        "success": True,
        "message": "Test alert created successfully",
        "alert_id": test_message.id,
        "senior_name": senior_user.username
    })

@message_alerts_bp.route('/check-missed-reminders', methods=['POST'])
@jwt_required()
def check_missed_reminders():
    """Check for missed reminders and create notifications for the caregivers who created them"""
    current_time = datetime.now(timezone.utc)
    current_date = current_time.date()
    current_time_only = current_time.time()
    
    # Find all reminders that should have been completed by now but are still pending
    missed_reminders = Reminder.query.filter(
        and_(
            Reminder.is_active == True,
            Reminder.is_done == False,
            Reminder.start_date <= current_date,
            Reminder.time < current_time_only,
            Reminder.created_by.isnot(None)  # Only process reminders with a creator
        )
    ).all()
    
    notifications_created = 0
    
    for reminder in missed_reminders:
        # Check if we already sent a notification for this missed reminder
        existing_notification = Message.query.filter(
            and_(
                Message.message_type == "system",
                Message.content.like(f"%{reminder.title}%"),
                Message.content.like("%missed a reminder%"),
                db.func.date(Message.timestamp) == current_date
            )
        ).first()
        
        if existing_notification:
            continue  # Skip if already notified today
            
        # Get senior and creator information
        senior = User.query.get(reminder.senior_id)
        creator = User.query.get(reminder.created_by)
        
        if not senior or not creator:
            continue
            
        # Only notify if creator is a caregiver (not if senior created their own reminder)
        if creator.role.name == 'caregiver':
            notification_content = f"{senior.username} missed a reminder: {reminder.title}"
            if reminder.message:
                notification_content += f" - {reminder.message}"
                
            # Create notification for the caregiver who created the reminder
            notification = Message(
                receiver_id=creator.id,
                content=notification_content,
                priority="High",
                message_type="system",
                timestamp=current_time,
                is_read=False
            )
            
            db.session.add(notification)
            notifications_created += 1
            
        # Increment missed count for the reminder
        reminder.missed_count += 1
        
    db.session.commit()
    
    return jsonify({
        "success": True,
        "message": f"Checked missed reminders and created {notifications_created} notifications",
        "missed_reminders_found": len(missed_reminders),
        "notifications_created": notifications_created
    })

@message_alerts_bp.route('/test-functionality', methods=['GET'])
@jwt_required()
def test_functionality():
    """Test endpoint to debug missed reminder notifications"""
    current_user = get_current_user()
    
    # Get current time info for debugging
    current_time = datetime.now(timezone.utc)
    current_date = current_time.date()
    current_time_only = current_time.time()
    
    # Get all reminders with their creators
    reminders_info = []
    reminders = Reminder.query.filter(Reminder.created_by.isnot(None)).all()
    
    for reminder in reminders:
        creator = User.query.get(reminder.created_by)
        senior = User.query.get(reminder.senior_id)
        
        # Check if this reminder should be considered missed
        is_past_due = (reminder.start_date <= current_date and 
                      reminder.time < current_time_only and 
                      not reminder.is_done and 
                      reminder.is_active)
        
        reminders_info.append({
            "reminder_id": reminder.id,
            "title": reminder.title,
            "time": reminder.time.isoformat(),
            "start_date": reminder.start_date.isoformat(),
            "is_active": reminder.is_active,
            "is_done": reminder.is_done,
            "missed_count": reminder.missed_count,
            "senior_name": senior.username if senior else "Unknown",
            "creator_name": creator.username if creator else "Unknown",
            "creator_role": creator.role.name if creator and creator.role else "Unknown",
            "created_by_senior": reminder.created_by == reminder.senior_id,
            "created_by_caregiver": creator.role.name == 'caregiver' if creator and creator.role else False,
            "is_past_due": is_past_due,
            "should_notify": is_past_due and creator.role.name == 'caregiver' if creator and creator.role else False
        })
    
    # Check existing notifications for current user
    missed_notifications = Message.query.filter(
        and_(
            Message.receiver_id == current_user.id,
            Message.message_type == "system",
            Message.content.like("%missed a reminder%"),
            db.func.date(Message.timestamp) == current_date
        )
    ).all()
    
    # Run the check function and count results
    notifications_before = len(missed_notifications)
    check_result = check_missed_reminders()
    
    # Check notifications again after running the function
    missed_notifications_after = Message.query.filter(
        and_(
            Message.receiver_id == current_user.id,
            Message.message_type == "system",
            Message.content.like("%missed a reminder%"),
            db.func.date(Message.timestamp) == current_date
        )
    ).all()
    
    return jsonify({
        "success": True,
        "current_time": current_time.isoformat(),
        "current_date": current_date.isoformat(),
        "current_time_only": current_time_only.isoformat(),
        "total_reminders": len(reminders_info),
        "current_user": {
            "id": current_user.id,
            "username": current_user.username,
            "role": current_user.role.name
        },
        "reminders": reminders_info,
        "notifications_before_check": notifications_before,
        "notifications_after_check": len(missed_notifications_after),
        "notifications_created": len(missed_notifications_after) - notifications_before,
        "check_function_result": check_result,
        "existing_notifications": [
            {
                "id": msg.id,
                "content": msg.content,
                "timestamp": msg.timestamp.isoformat(),
                "is_read": msg.is_read
            } for msg in missed_notifications_after
        ]
    })
