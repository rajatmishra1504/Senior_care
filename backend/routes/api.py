# Senior Alerts API
from flask import Blueprint, request, jsonify
from flask_jwt_extended import jwt_required, get_jwt_identity
from backend.models import db, User, Reminder, Message
from datetime import datetime, date, timezone

alerts_api = Blueprint('alerts_api', __name__)


@alerts_api.route('/api/v1/user/senior-alerts', methods=['GET'])
@jwt_required()
def get_senior_alerts():
    try:
        import traceback
        user_id = get_jwt_identity()
        user = User.query.get(user_id)
        if not user or user.role != 'senior':
            return jsonify({'error': 'Unauthorized'}), 403

        alerts = []

        # 1. Missed activities set by senior (self) - always show (unless ignored)
        missed_own = Reminder.query.filter(
            Reminder.senior_id == user_id,
            Reminder.created_by == user_id,
            Reminder.is_done == False,
            Reminder.missed_count > 0,
            Reminder.ignored == False  # Don't show dismissed alerts
        ).all()
        for rem in missed_own:
            alerts.append({
                'id': f'self-{rem.id}',
                'type': 'missed',
                'message': f"You missed your own activity: {rem.title}",
                'from': user.username,
                'date': str(rem.date) if hasattr(rem, 'date') and rem.date else None,
                'time': str(rem.time) if hasattr(rem, 'time') and rem.time else None
            })

        # 2. Caregiver alert messages (messages with type 'caregiver_alert' sent to this senior)
        caregiver_alerts = Message.query.filter_by(
            receiver_id=user_id, 
            message_type='caregiver_alert',
            is_read=False  # Only show unread alerts
        ).order_by(Message.timestamp.desc()).all()
        
        for msg in caregiver_alerts:
            sender = User.query.get(msg.sender_id) if msg.sender_id else None
            
            # Properly format date and time
            formatted_date = None
            formatted_time = None
            iso_timestamp = None
            
            if msg.timestamp:
                try:
                    # Ensure we have a proper datetime object
                    if isinstance(msg.timestamp, str):
                        dt = datetime.fromisoformat(msg.timestamp.replace('Z', '+00:00'))
                    else:
                        dt = msg.timestamp
                    
                    formatted_date = dt.date().isoformat()
                    formatted_time = dt.time().strftime('%H:%M')
                    iso_timestamp = dt.isoformat()
                except Exception as e:
                    print(f"Date formatting error for message {msg.id}: {e}")
                    # Fallback to current time
                    now = datetime.now(timezone.utc)
                    formatted_date = now.date().isoformat()
                    formatted_time = now.time().strftime('%H:%M')
                    iso_timestamp = now.isoformat()
            
            alerts.append({
                'id': f'caregiver-msg-{msg.id}',
                'type': 'caregiver',
                'message': msg.content,
                'from': sender.username if sender else 'Caregiver',
                'date': formatted_date,
                'time': formatted_time,
                'priority': msg.priority,
                'timestamp': iso_timestamp
            })

        # 2b. Missed activities set by caregiver - only show if a related message from caregiver exists (and not ignored)
        missed_caregiver = Reminder.query.filter(
            Reminder.senior_id == user_id,
            Reminder.created_by != user_id,
            Reminder.is_done == False,
            Reminder.missed_count > 0,
            Reminder.ignored == False  # Don't show dismissed alerts
        ).all()
        # Get all messages from caregivers to this senior about missed reminders
        caregiver_msgs = Message.query.filter(
            Message.receiver_id == user_id,
            Message.sender_id != user_id,
            Message.message_type == 'caregiver_alert',
            Message.content.ilike('%reminder%')
        ).all()
        # Try to match messages to reminders by title (in content)
        for rem in missed_caregiver:
            found_msg = False
            for msg in caregiver_msgs:
                if rem.title.lower() in msg.content.lower():
                    found_msg = True
                    break
            if found_msg:
                creator = User.query.get(rem.created_by)
                alerts.append({
                    'id': f'caregiver-{rem.id}',
                    'type': 'caregiver',
                    'message': f"You missed an activity set by caregiver: {rem.title}",
                    'from': creator.username if creator else 'Caregiver',
                    'date': str(rem.date) if hasattr(rem, 'date') and rem.date else None,
                    'time': str(rem.time) if hasattr(rem, 'time') and rem.time else None
                })

        # 3. Family alerts (messages with type 'family_alert' sent to this senior)
        family_alerts = Message.query.filter_by(
            receiver_id=user_id, 
            message_type='family_alert',
            is_read=False  # Only show unread alerts
        ).order_by(Message.timestamp.desc()).all()
        for msg in family_alerts:
            sender = User.query.get(msg.sender_id) if msg.sender_id else None
            
            # Properly format date and time
            formatted_date = None
            formatted_time = None
            iso_timestamp = None
            
            if msg.timestamp:
                try:
                    # Ensure we have a proper datetime object
                    if isinstance(msg.timestamp, str):
                        dt = datetime.fromisoformat(msg.timestamp.replace('Z', '+00:00'))
                    else:
                        dt = msg.timestamp
                    
                    formatted_date = dt.date().isoformat()
                    formatted_time = dt.time().strftime('%H:%M')
                    iso_timestamp = dt.isoformat()
                except Exception as e:
                    print(f"Date formatting error for family message {msg.id}: {e}")
                    # Fallback to current time
                    now = datetime.now(timezone.utc)
                    formatted_date = now.date().isoformat()
                    formatted_time = now.time().strftime('%H:%M')
                    iso_timestamp = now.isoformat()
            
            alerts.append({
                'id': f'family-{msg.id}',
                'type': 'family',
                'message': msg.content,
                'from': sender.username if sender else 'Family',
                'date': formatted_date,
                'time': formatted_time,
                'timestamp': iso_timestamp
            })

        # 4. System messages (alerts about missed activities set by senior themselves)
        system_messages = Message.query.filter_by(
            receiver_id=user_id, 
            message_type='system',
            is_read=False  # Only show unread alerts
        ).order_by(Message.timestamp.desc()).all()
        
        # Filter out system messages related to dismissed reminders
        valid_system_messages = []
        for msg in system_messages:
            # Check if this is a missed activity alert
            if 'MISSED ACTIVITY ALERT' in msg.content:
                # Extract activity name from the message content to check if reminder is dismissed
                import re
                activity_match = re.search(r"Activity: '([^']+)'", msg.content)
                if activity_match:
                    activity_name = activity_match.group(1)
                    # Check if this reminder is dismissed
                    dismissed_reminder = Reminder.query.filter(
                        Reminder.senior_id == user_id,
                        Reminder.title == activity_name,
                        Reminder.ignored == True
                    ).first()
                    if not dismissed_reminder:
                        valid_system_messages.append(msg)
                else:
                    # If we can't extract activity name, include it (safety)
                    valid_system_messages.append(msg)
            else:
                # Non-missed activity system messages, include them
                valid_system_messages.append(msg)
        
        for msg in valid_system_messages:
            # Properly format date and time
            formatted_date = None
            formatted_time = None
            iso_timestamp = None
            
            if msg.timestamp:
                try:
                    # Ensure we have a proper datetime object
                    if isinstance(msg.timestamp, str):
                        dt = datetime.fromisoformat(msg.timestamp.replace('Z', '+00:00'))
                    else:
                        dt = msg.timestamp
                    
                    formatted_date = dt.date().isoformat()
                    formatted_time = dt.time().strftime('%H:%M')
                    iso_timestamp = dt.isoformat()
                except Exception as e:
                    print(f"Date formatting error for system message {msg.id}: {e}")
                    # Fallback to current time
                    now = datetime.now(timezone.utc)
                    formatted_date = now.date().isoformat()
                    formatted_time = now.time().strftime('%H:%M')
                    iso_timestamp = now.isoformat()
            
            alerts.append({
                'id': f'system-{msg.id}',
                'type': 'missed',  # Use 'missed' type for missed activity system messages
                'message': msg.content,
                'from': 'System',
                'date': formatted_date,
                'time': formatted_time,
                'priority': msg.priority,
                'timestamp': iso_timestamp,
                'subject': msg.subject if hasattr(msg, 'subject') and msg.subject else None
            })

        # 5. Other reminders/alerts (future extensibility)
        # ...

        # Sort alerts by timestamp descending (most recent first)
        def alert_sort_key(alert):
            """Sort alerts by timestamp, with proper fallback handling"""
            try:
                if alert.get('timestamp'):
                    # Parse ISO timestamp
                    return datetime.fromisoformat(alert['timestamp'].replace('Z', '+00:00'))
                elif alert.get('date') and alert.get('time'):
                    # Fallback to date + time
                    return datetime.strptime(f"{alert['date']} {alert['time']}", "%Y-%m-%d %H:%M")
                elif alert.get('date'):
                    # Fallback to date only
                    return datetime.strptime(alert['date'], "%Y-%m-%d")
                else:
                    # No valid date/time, put at end
                    return datetime.min
            except Exception as e:
                print(f"Error sorting alert {alert.get('id', 'unknown')}: {e}")
                return datetime.min
                
        alerts.sort(key=alert_sort_key, reverse=True)

        return jsonify({'alerts': alerts})
    except Exception as e:
        import traceback
        print("Error in get_senior_alerts:", e)
        traceback.print_exc()
        return jsonify({'error': 'Internal server error', 'details': str(e)}), 500

@alerts_api.route('/api/v1/user/dismiss-alert', methods=['POST'])
@jwt_required()
def dismiss_alert():
    try:
        user_id = get_jwt_identity()
        user = User.query.get(user_id)
        if not user or user.role != 'senior':
            return jsonify({'error': 'Unauthorized'}), 403
            
        data = request.get_json()
        alert_id = data.get('alert_id')
        
        if not alert_id:
            return jsonify({'error': 'Alert ID is required'}), 400
            
        # Parse the alert ID to determine the type and actual ID
        if alert_id.startswith('system-'):
            # System message
            message_id = alert_id.replace('system-', '')
            message = Message.query.filter_by(
                id=message_id, 
                receiver_id=user_id, 
                message_type='system'
            ).first()
            if message:
                message.is_read = True
                
                # If this is a missed activity alert, also mark the reminder as ignored
                if 'MISSED ACTIVITY ALERT' in message.content:
                    import re
                    activity_match = re.search(r"Activity: '([^']+)'", message.content)
                    if activity_match:
                        activity_name = activity_match.group(1)
                        # Find and ignore the related reminder
                        reminder = Reminder.query.filter(
                            Reminder.senior_id == user_id,
                            Reminder.title == activity_name
                        ).first()
                        if reminder:
                            reminder.ignored = True
                            reminder.ignored_by = user_id
                            reminder.ignored_at = datetime.now(timezone.utc)
                            
                            # Also mark other related system messages as read
                            related_messages = Message.query.filter(
                                Message.receiver_id == user_id,
                                Message.message_type == 'system',
                                Message.content.like(f"%Activity: '{activity_name}'%"),
                                Message.is_read == False,
                                Message.id != message.id  # Don't update the current message again
                            ).all()
                            
                            for msg in related_messages:
                                msg.is_read = True
                
                db.session.commit()
                return jsonify({'success': True, 'message': 'System alert dismissed'})
                
        elif alert_id.startswith('caregiver-msg-'):
            # Caregiver message
            message_id = alert_id.replace('caregiver-msg-', '')
            message = Message.query.filter_by(
                id=message_id, 
                receiver_id=user_id, 
                message_type='caregiver_alert'
            ).first()
            if message:
                message.is_read = True
                db.session.commit()
                return jsonify({'success': True, 'message': 'Caregiver alert dismissed'})
                
        elif alert_id.startswith('family-'):
            # Family message  
            message_id = alert_id.replace('family-', '')
            message = Message.query.filter_by(
                id=message_id, 
                receiver_id=user_id, 
                message_type='family_alert'
            ).first()
            if message:
                message.is_read = True
                db.session.commit()
                return jsonify({'success': True, 'message': 'Family alert dismissed'})
                
        elif alert_id.startswith('self-') or alert_id.startswith('caregiver-'):
            # Missed activity alerts (from reminders)
            # For these, we'll create a dismissed flag or mark them as acknowledged
            # For now, we can mark the reminder as "acknowledged" by creating a system message
            reminder_id = alert_id.replace('self-', '').replace('caregiver-', '')
            reminder = Reminder.query.filter_by(id=reminder_id, senior_id=user_id).first()
            if reminder:
                # Mark the reminder as acknowledged by setting a flag
                # We could add an "acknowledged" field to Reminder model or use existing fields
                # For now, let's use a simple approach - we'll add this to ignored field
                reminder.ignored = True
                reminder.ignored_by = user_id
                reminder.ignored_at = datetime.now(timezone.utc)
                
                # Also mark all related system messages about this reminder as read
                related_messages = Message.query.filter(
                    Message.receiver_id == user_id,
                    Message.message_type == 'system',
                    Message.content.like(f"%Activity: '{reminder.title}'%"),
                    Message.is_read == False
                ).all()
                
                for msg in related_messages:
                    msg.is_read = True
                
                db.session.commit()
                return jsonify({'success': True, 'message': 'Missed activity alert dismissed'})
                
        return jsonify({'error': 'Alert not found'}), 404
        
    except Exception as e:
        import traceback
        print("Error in dismiss_alert:", e)
        traceback.print_exc()
        return jsonify({'error': 'Internal server error', 'details': str(e)}), 500
from flask import Blueprint, jsonify,request
from flask_jwt_extended import jwt_required, get_jwt_identity
from datetime import datetime
from backend.models import Appointments, Reminder, User, Message, db, senior_association, RelationshipInvitation
from backend.services.access import can_contact
from sqlalchemy import and_
from flask_security.utils import verify_password, hash_password

api = Blueprint("api", __name__, url_prefix="/api/v1/user")

@api.route("/me", methods=["GET"])
@jwt_required()
def get_current_user():
    '''Function to get current user'''
    user_id = get_jwt_identity()
    user = User.query.get(user_id)
    print(f"Fetching profile for user {user.username} - profile_pic: {user.profile_pic}")
    
    # Include the new personal information fields
    user_data = {
        "id": user.id,
        "username": user.username,
        "email": user.email,
        "profile_pic": user.profile_pic,
        "contact_number": user.contact_number,
        "role": user.role.name if user.role else None,
        "date_of_birth": user.date_of_birth.isoformat() if user.date_of_birth else None,
        "city": user.city,
        "state": user.state,
        "country": user.country
    }
    
    return jsonify(user_data)

@api.route("/search-caregivers", methods=["GET"])
@jwt_required()
def search_caregivers():
    '''Function to get available caregivers for invitation'''
    current_user_id = int(get_jwt_identity())  # Convert to int to match database field
    
    # Debug: Check all users and their roles
    all_users = User.query.all()
    print(f"Total users in database: {len(all_users)}")
    for user in all_users:
        print(f"User {user.id}: {user.username}, role: {user.role.name if user.role else 'No role'}")
    
    # Get all users with caregiver role
    caregivers = User.query.join(User.role).filter(
        User.role.has(name='caregiver'),
        User.id != current_user_id  # Exclude current user
    ).all()
    
    print(f"Found {len(caregivers)} caregivers")
    
    # Get existing relationships to filter out already connected caregivers
    existing_relationships = db.session.query(senior_association).filter_by(
        senior_id=current_user_id
    ).all()
    
    existing_caregiver_ids = [rel.related_id for rel in existing_relationships]
    print(f"Existing relationships: {existing_caregiver_ids}")
    
    # Also filter out users with pending invitations (sent or received)
    pending_invitations = RelationshipInvitation.query.filter(
        ((RelationshipInvitation.from_user_id == current_user_id) | 
         (RelationshipInvitation.to_user_id == current_user_id)) &
        (RelationshipInvitation.status == 'pending')
    ).all()
    
    pending_user_ids = []
    for inv in pending_invitations:
        if inv.from_user_id == current_user_id:
            pending_user_ids.append(inv.to_user_id)
        else:
            pending_user_ids.append(inv.from_user_id)
    
    print(f"Users with pending invitations: {pending_user_ids}")
    
    # Filter out already connected caregivers and those with pending invitations
    excluded_ids = existing_caregiver_ids + pending_user_ids
    available_caregivers = [
        {
            "id": caregiver.id,
            "username": caregiver.username,
            "email": caregiver.email,
            "profile_pic": caregiver.profile_pic or "/static/profile-placeholder.png"
        }
        for caregiver in caregivers 
        if caregiver.id not in excluded_ids
    ]
    
    print(f"Available caregivers: {len(available_caregivers)}")
    return jsonify(available_caregivers)



# @api.route("/appointments", methods=["GET"])
# @jwt_required()
# def get_appointments():
#     user_id = get_jwt_identity()
#     user = User.query.get(user_id)
#     if not user:
#         return jsonify({"error": "User not found"}), 404

#     now = datetime.utcnow()

#     appointments = [
#         {
#             "id": appt.id,
#             "title": appt.title,
#             "description": appt.description,
#             "timestamp": appt.timestamp.isoformat(),
#             "location": appt.location,
#             "link": appt.link
#         }
#         for appt in user.appointments if appt.timestamp > now
#     ]

#     return jsonify({"appointments": appointments})


# @api.route("/reminders", methods=["GET"])
# @jwt_required()
# def get_reminders():
#     user_id = get_jwt_identity()
#     reminders = Reminder.query.filter(
#         Reminder.senior_id == user_id
#     ).all()

#     reminder_data = [
#         {
#             "id": r.id,
#             "title": r.title,
#             "message": r.message,
#             "time": r.time.isoformat(),
#             "frequency": r.frequency,
#             "is_event": r.is_event,
#             "is_appointment": r.is_appointment,
#             "event_id": r.event_id,
#             "appointment_id": r.appointment_id,
#             "start_date": r.start_date.isoformat()
#         }
#         for r in reminders
#     ]

#     return jsonify({"reminders": reminder_data})


# @api.route("/messages/user", methods=["GET"])
# @jwt_required()
# def get_user_messages():
#     '''Function to get '''
#     user_id = get_jwt_identity()
#     other_user_id = request.args.get("other_user_id", type=int)

#     if not other_user_id:
#         return jsonify({"error": "Missing 'other_user_id' query parameter"}), 400

#     messages = Message.query.filter(
#         (
#             ((Message.sender_id == user_id) & (Message.receiver_id == other_user_id)) |
#             ((Message.sender_id == other_user_id) & (Message.receiver_id == user_id))
#         ) &
#         (Message.message_type == "user")
#     ).order_by(Message.timestamp.desc()).all()

#     message_data = [
#         {
#             "id": msg.id,
#             "sender_id": msg.sender_id,
#             "receiver_id": msg.receiver_id,
#             "content": msg.content,
#             "timestamp": msg.timestamp.isoformat(),
#             "is_read": msg.is_read
#         }
#         for msg in messages
#     ]

#     return jsonify({"messages": message_data})

@api.route("/messages/system", methods=["GET"])
@jwt_required()
def get_system_messages():
    '''Function to get all alerts'''
    user_id = get_jwt_identity()
    messages = Message.query.filter(
        (Message.receiver_id == user_id) &
        (Message.message_type == "system")
    ).order_by(Message.timestamp.desc()).all()

    filtered_messages = []
    for message in messages:
        # Check if this is a system message about a dismissed reminder
        if message.content and "MISSED ACTIVITY ALERT for" in message.content:
            # Extract activity name from the message
            import re
            activity_match = re.search(r'MISSED ACTIVITY ALERT for (.+?) at', message.content)
            if activity_match:
                activity_name = activity_match.group(1)
                # Check if the corresponding reminder is dismissed
                dismissed_reminder = Reminder.query.filter_by(
                    user_id=user_id,
                    activity_name=activity_name,
                    ignored=True
                ).first()
                if dismissed_reminder:
                    continue  # Skip this message as its reminder is dismissed
        
        filtered_messages.append(message)

    message_data = [
        {
            "id": msg.id,
            "content": msg.content,
            "timestamp": msg.timestamp.isoformat(),
            "is_read": msg.is_read
        }
        for msg in filtered_messages
    ]

    return jsonify({"messages": message_data})


@api.route("/messages/counts", methods=["GET"])
@jwt_required()
def get_message_counts():
    '''Function to get message and emergency alert counts'''
    user_id = get_jwt_identity()
    
    # Count unread system messages
    system_messages_count = Message.query.filter(
        (Message.receiver_id == user_id) &
        (Message.message_type == "system") &
        (Message.is_read == False)
    ).count()
    
    # Count emergency messages (if they exist)
    emergency_count = Message.query.filter(
        (Message.receiver_id == user_id) &
        (Message.message_type == "emergency") &
        (Message.is_read == False)
    ).count()
    
    return jsonify({
        "message": system_messages_count,
        "emergency": emergency_count
    })


@api.route("/messages/<int:message_id>/read", methods=["PUT"])
@jwt_required()
def mark_message_as_read(message_id):
    '''Function to mark a message as read'''
    user_id = get_jwt_identity()
    
    message = Message.query.filter(
        (Message.id == message_id) &
        (Message.receiver_id == user_id)
    ).first()
    
    if not message:
        return jsonify({"error": "Message not found"}), 404
    
    message.is_read = True
    db.session.commit()
    
    return jsonify({"success": True, "message": "Message marked as read"})


@api.route("/messages/create-test", methods=["POST"])
@jwt_required()
def create_test_system_message():
    '''Function to create a test system message for testing purposes'''
    user_id = get_jwt_identity()
    
    from flask import current_app
    if not current_app.config.get("TESTING"):
        return jsonify({"error": "Not found"}), 404
    # Create a sample system message
    test_message = Message(
        sender_id=None,  # System messages don't have a sender
        receiver_id=user_id,
        content="Test system alert: This is a sample notification for testing the message system.",
        message_type="system",
        is_read=False
    )
    
    db.session.add(test_message)
    db.session.commit()
    
    return jsonify({"success": True, "message": "Test system message created", "id": test_message.id})


@api.route("/senior-dashboard", defaults={"senior_id": None}, methods=["GET"])
@api.route("/senior-dashboard/<int:senior_id>", methods=["GET"])
@jwt_required()
def get_senior_dashboard(senior_id):
    '''Function to display user's dashboard'''
    current_user_id = int(get_jwt_identity())

    if senior_id is None or senior_id == current_user_id:
        #User dashboard for current logged in user
        user = User.query.get(current_user_id)
        if not user or user.role.name != "senior":
            return jsonify({"error": "Unauthorized or not a senior"}), 403

        caregivers = [
            {
                "id": c.id,
                "username": c.username,
                "email": c.email,
                "profile_pic": c.profile_pic
            }
            for c in user.get_caregivers()
        ]
        family_members = [
            {
                "id": f.id,
                "username": f.username,
                "email": f.email,
                "profile_pic": f.profile_pic
            }
            for f in user.get_family_members()
        ]

        return jsonify({
            "id": user.id,
            "username": user.username,
            "email": user.email,
            "profile_pic": user.profile_pic,
            "joined_on": None,  # User model doesn't have created_at field
            "caregivers": caregivers,
            "family_members": family_members
        }), 200

    senior = User.query.get(senior_id)
    if not senior or senior.role.name != "senior":
        return jsonify({"error": "Senior not found"}), 404

    public_profile = {
        #public profiile for other people to view
        "id": senior.id,
        "username": senior.username,
        "profile_pic": senior.profile_pic,
        "joined_on": None,  # the user table has no created_at column
        # No sensitive ifo like email or related caregivers/family
    }

    return jsonify(public_profile), 200

@api.route("/caregiver-dashboard", defaults={"caregiver_id": None}, methods=["GET"])
@api.route("/caregiver-dashboard/<int:caregiver_id>", methods=["GET"])
@jwt_required()
def get_caregiver_dashboard(caregiver_id):
    '''Function to return caregivver's dashboard '''
    current_user_id = int(get_jwt_identity())

    if caregiver_id is None or caregiver_id == current_user_id:
        #for currently logged in user
        caregiver = User.query.get(current_user_id)
        if not caregiver or caregiver.role.name != "caregiver":
            return jsonify({"error": "Unauthorized or not a caregiver"}), 403

        assigned_seniors = [
            {
                "id": s.id,
                "username": s.username,
                "email": s.email,
                "profile_pic": s.profile_pic
            }
            for s in caregiver.related_seniors
        ]

        return jsonify({
            "id": caregiver.id,
            "username": caregiver.username,
            "email": caregiver.email,
            "profile_pic": caregiver.profile_pic,
            "assigned_seniors": assigned_seniors
        }), 200

    caregiver = User.query.get(caregiver_id)
    if not caregiver or caregiver.role.name != "caregiver":
        return jsonify({"error": "Caregiver not found"}), 404

    public_profile = {
        #for public viewers
        "id": caregiver.id,
        "username": caregiver.username,
        "profile_pic": caregiver.profile_pic,
        "assigned_senior_count": len(caregiver.related_seniors) if hasattr(caregiver, "related_seniors") else 0
    }

    return jsonify(public_profile), 200

@api.route("/family-dashboard", methods=["GET"])
@jwt_required()
def family_dashboard():
    '''Function to return family dashboard'''
    #There is no public version of this because there is no use case where dashboard of family members is  needed for a third person
    family_id = get_jwt_identity()
    family_member = User.query.get(family_id)

    if not family_member or family_member.role.name != "family":
        return jsonify({"error": "Unauthorized or not a family member"}), 403

    # Get all seniors where this caregiver is listed as a related_id in the association
    assigned_seniors = db.session.query(User).join(
        senior_association,
        and_(
            senior_association.c.senior_id == User.id,
            senior_association.c.related_id == family_id,
            senior_association.c.relation_type == 'family'
        )
    ).all()

    senior_data = [
        {
            "id": s.id,
            "username": s.username,
            "email": s.email,
            "profile_pic": s.profile_pic
        } for s in assigned_seniors
    ]

    # Alerts (messages and emergency)
    message_alerts = Message.query.filter_by(receiver_id=family_id, is_read=False, message_type='user').count()
    emergency_alerts = Message.query.filter_by(receiver_id=family_id, is_read=False, message_type='system').count()

    return jsonify({
        "caregiver": {
            "id": family_member.id,
            "username": family_member.username,
            "email": family_member.email,
            "profile_pic": family_member.profile_pic
        },
        "seniors": senior_data,
        "alerts": {
            "message": message_alerts,
            "emergency": emergency_alerts
        }
    }), 200

@api.route("/update", methods=["POST"])
@jwt_required()
def update_user():
    '''Function to update user's details'''
    user_id = get_jwt_identity()
    user = User.query.get(user_id)
    if not user:
        return jsonify({"error": "User not found"}), 404

    # Handle both JSON and form data
    if request.content_type and 'multipart/form-data' in request.content_type:
        # Handle form data with file upload
        username = request.form.get("username")
        email = request.form.get("email")
        old_password = request.form.get("old_password")
        new_password = request.form.get("new_password")
        
        # Handle profile picture upload
        if 'profile_picture' in request.files:
            file = request.files['profile_picture']
            print(f"Profile picture upload attempt - File: {file.filename}")
            if file and file.filename != '':
                # Validate file type
                allowed_extensions = {'png', 'jpg', 'jpeg', 'gif'}
                if file.filename.lower().split('.')[-1] in allowed_extensions:
                    import os
                    import uuid
                    
                    # Generate unique filename
                    file_extension = file.filename.lower().split('.')[-1]
                    unique_filename = f"{uuid.uuid4()}.{file_extension}"
                    
                    # Create upload directory if it doesn't exist
                    upload_dir = os.path.join('frontend', 'static', 'uploads')
                    os.makedirs(upload_dir, exist_ok=True)
                    
                    # Save file
                    file_path = os.path.join(upload_dir, unique_filename)
                    file.save(file_path)
                    print(f"Profile picture saved to: {file_path}")
                    
                    # Update user profile picture path
                    user.profile_pic = f'/static/uploads/{unique_filename}'
                    print(f"Updated user profile_pic to: {user.profile_pic}")
                else:
                    return jsonify({"error": "Invalid file type. Please upload PNG, JPG, JPEG, or GIF files."}), 400
            else:
                print("Profile picture file is empty or None")
    else:
        # Handle JSON data
        data = request.json
        username = data.get("username")
        email = data.get("email")
        old_password = data.get("old_password")
        new_password = data.get("new_password")

    if username:
        user.username = username
    if email:
        user.email = email
    if old_password and new_password:
        if verify_password(old_password, user.password): 
            user.password = hash_password(new_password) 
        else:
            return jsonify({"error": "Incorrect old password"}), 403

    db.session.commit()
    return jsonify({
        "message": "Profile updated successfully",
        "profile_pic": user.profile_pic
    }), 200

# Added endpoint to return real senior data for frontend
@api.route("/seniors/<int:senior_id>", methods=["GET"])
@jwt_required()
def get_senior_profile(senior_id):
    actor_id = int(get_jwt_identity())
    senior = db.session.get(User, senior_id)
    if (not senior or senior.flagged or senior.role.name != "senior"
            or (actor_id != senior_id and not can_contact(actor_id, senior_id))):
        return jsonify({"error": "Senior not found"}), 404

    # Get today's date
    from datetime import datetime, date
    today = date.today()
    
    # Count medication reminders for today
    medication_reminders = Reminder.query.filter(
        Reminder.senior_id == senior_id,
        Reminder.is_active == True,
        Reminder.start_date <= today,
        Reminder.title.ilike('%medication%') | Reminder.title.ilike('%medicine%') | Reminder.title.ilike('%pill%') | Reminder.title.ilike('%med%'),
        Reminder.frequency == 'daily'
    ).all()
    
    completed_meds = sum(1 for r in medication_reminders if r.is_done)
    total_meds = len(medication_reminders)
    
    # Get today's appointments
    appointments_today = Reminder.query.filter(
        Reminder.senior_id == senior_id,
        Reminder.is_active == True,
        Reminder.start_date == today,
        Reminder.is_appointment == True
    ).all()
    
    # Compose daily_summary with actual data
    daily_summary = {}
    
    # Add medications if any exist
    if total_meds > 0:
        if completed_meds == total_meds:
            daily_summary["medications"] = f"✅ All {total_meds} completed"
        else:
            daily_summary["medications"] = f"💊 {completed_meds} of {total_meds} completed"
    
    # Add appointments if any exist
    if appointments_today:
        if len(appointments_today) == 1:
            appt_time = appointments_today[0].time.strftime('%I:%M %p')
            daily_summary["appointments"] = f"📅 1 appointment at {appt_time}"
        else:
            daily_summary["appointments"] = f"📅 {len(appointments_today)} appointments today"
    
    # If no trackable activities, show a positive message
    if not daily_summary:
        daily_summary["status"] = "📋 No scheduled activities today"

    # If you have real summary data, fill it here
    # Example: if hasattr(senior, 'daily_summary') and senior.daily_summary:
    #     daily_summary.update(senior.daily_summary)

    return jsonify({
        "id": senior.id,
        "name": senior.username,
        "email": senior.email,
        "profile_pic": senior.profile_pic,
        "health": None,  # No clinical assessment is performed here.
        "daily_summary": daily_summary
    }), 200

