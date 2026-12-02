from flask import Blueprint, jsonify, request
from flask_socketio import join_room
from flask_jwt_extended import jwt_required, get_jwt_identity
import time
import smtplib
from email.mime.text import MIMEText
from email.mime.multipart import MIMEMultipart
from backend.socket_io import socketio
from backend.models import db,User,Message
from datetime import datetime, timezone

emergency_bp = Blueprint("emergency", __name__,url_prefix=  "/api/v1/emergency")

def _location_from(data):
    """Optional {"location": {"lat": .., "lon": .., "accuracy": ..}} sent by the app."""
    loc = (data or {}).get("location") or {}
    try:
        lat, lon = float(loc.get("lat")), float(loc.get("lon"))
    except (TypeError, ValueError):
        return None
    if not (-90 <= lat <= 90 and -180 <= lon <= 180):
        return None
    accuracy = loc.get("accuracy")
    return {
        "lat": lat,
        "lon": lon,
        "accuracy": round(float(accuracy)) if isinstance(accuracy, (int, float)) else None,
        "maps_url": f"https://www.google.com/maps/search/?api=1&query={lat:.6f},{lon:.6f}",
    }


def _location_text(location):
    return f" Location: {location['maps_url']}" if location else ""


def saved_contacts_text(senior_id):
    """' Doctor: Dr Rao 98xxxx. Hospital: City Hospital 0326...' for alert messages."""
    from backend.models import SavedContact

    parts = []
    for kind, label in (("doctor", "Doctor"), ("hospital", "Hospital"), ("ambulance", "Ambulance")):
        contact = (
            SavedContact.query.filter_by(senior_id=senior_id, kind=kind)
            .order_by(SavedContact.is_primary.desc(), SavedContact.id)
            .first()
        )
        if contact:
            parts.append(f"{label}: {contact.name} {contact.phone}")
    return (" " + ". ".join(parts) + ".") if parts else ""


@emergency_bp.route("/", methods=["POST"])
@jwt_required()
def emergency_call():
    '''API endpoint to create a new emergency call'''
    user_id = get_jwt_identity()
    senior = db.session.get(User, int(user_id))
    data = request.get_json(silent=True) or {}
    location = _location_from(data)

    room_name = f"senior-{user_id}-emergency-{int(time.time())}"
    jitsi_url = f"https://meet.jit.si/{room_name}"
    related_users = list(senior.related_users or [])
    contacts = saved_contacts_text(senior.id)

    for person in related_users:
        try:
            socketio.emit(
                "emergency_alert",
                {
                    "room": room_name,
                    "jitsi_url": jitsi_url,
                    "senior_id": senior.id,
                    "senior_name": senior.username,
                    "location": location,
                },
                room=f"user_{person.id}",
                namespace="/alerts",
            )
        except Exception as exc:  # the saved message below still reaches them
            print(f"[emergency] socket alert failed for user {person.id}: {exc}")
        db.session.add(
            Message(
                receiver_id=person.id,
                content=f"Emergency Call from {senior.username}! Join at {jitsi_url}.{_location_text(location)}{contacts}",
                priority="High",
                timestamp=datetime.now(timezone.utc),
                message_type="system",
            )
        )
    db.session.commit()

    return jsonify({
        "room": room_name,
        "jitsi_url": jitsi_url,
        "related_users_notified": len(related_users),
        "location_shared": bool(location),
    }), 200

@emergency_bp.route("/invite", methods=["POST"])
@jwt_required()
def emergency_call_with_email():
    '''API endpoint to create emergency call and send email invitations'''
    user_id = get_jwt_identity()
    senior = User.query.get(user_id)
    data = request.get_json(silent=True) or {}
    
    # Get email addresses from request
    additional_emails = data.get('emails', [])
    custom_message = data.get('message', '')
    location = _location_from(data)
    
    timestamp = int(time.time())
    room_name = f"senior-{user_id}-emergency-{timestamp}"
    jitsi_url = f"https://meet.jit.si/{room_name}"
    
    # Get related users
    related_users = senior.related_users
    user_ids = [user.id for user in related_users]
    
    # Send socket alerts to related users
    for uid in user_ids:
        socketio.emit(
            "emergency_alert",
            {
                "room": room_name,
                "jitsi_url": jitsi_url,
                "senior_id": senior.id,
                "senior_name": senior.username,
                "message": custom_message,
                "location": location,
            },
            room=f"user_{uid}",
            namespace="/alerts"
        )
        
        # Create message in database
        msg_to_related_users = Message(
            receiver_id=uid,
            content=f"Emergency Call from {senior.username}! Join at {jitsi_url}. Message: {custom_message}{_location_text(location)}{saved_contacts_text(senior.id)}",
            priority="High",
            timestamp=datetime.now(timezone.utc),
            message_type="system"
        )
        db.session.add(msg_to_related_users)
    
    # Send email invitations to additional emails
    email_results = []
    for email in additional_emails:
        try:
            result = send_emergency_email(email, senior.username, jitsi_url, custom_message + _location_text(location))
            email_results.append({"email": email, "sent": result})
        except Exception as e:
            email_results.append({"email": email, "sent": False, "error": str(e)})
    
    db.session.commit()
    
    return jsonify({
        "room": room_name,
        "jitsi_url": jitsi_url,
        "related_users_notified": len(user_ids),
        "email_results": email_results
    }), 200

def send_emergency_email(to_email, senior_name, jitsi_url, custom_message):
    '''Send emergency email invitation'''
    try:
        # Email configuration comes from environment variables (see .env.example)
        from backend.config import Config
        smtp_server = Config.SMTP_SERVER
        smtp_port = Config.SMTP_PORT
        sender_email = Config.SMTP_USERNAME
        sender_password = Config.SMTP_PASSWORD
        if not sender_email or not sender_password:
            print("Emergency email skipped: SMTP_USERNAME/SMTP_PASSWORD not set")
            return False
        
        subject = f"🚨 Emergency Call from {senior_name}"
        
        body = f"""
        <html>
        <body style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
            <div style="background: linear-gradient(135deg, #ff6b6b, #ee5a52); color: white; padding: 20px; text-align: center;">
                <h1 style="margin: 0;">🚨 Emergency Call Alert</h1>
            </div>
            
            <div style="padding: 30px; background: #f8f9fa;">
                <h2 style="color: #dc3545;">Emergency Call from {senior_name}</h2>
                
                <p style="font-size: 16px; line-height: 1.6;">
                    You have been invited to join an emergency call. Please join immediately using the link below:
                </p>
                
                {f'<div style="background: #fff3cd; border: 1px solid #ffeaa7; padding: 15px; margin: 20px 0; border-radius: 5px;"><strong>Message:</strong> {custom_message}</div>' if custom_message else ''}
                
                <div style="text-align: center; margin: 30px 0;">
                    <a href="{jitsi_url}" 
                       style="background: #28a745; color: white; padding: 15px 30px; text-decoration: none; border-radius: 5px; font-weight: bold; display: inline-block;">
                        🎥 Join Emergency Call Now
                    </a>
                </div>
                
                <div style="background: #e9ecef; padding: 15px; border-radius: 5px; margin-top: 20px;">
                    <p style="margin: 0; font-size: 14px; color: #6c757d;">
                        <strong>Call Link:</strong> <a href="{jitsi_url}">{jitsi_url}</a><br>
                        <strong>Time:</strong> {datetime.now().strftime('%Y-%m-%d %H:%M:%S')} UTC
                    </p>
                </div>
                
                <p style="font-size: 12px; color: #6c757d; margin-top: 20px;">
                    This is an automated emergency notification from Senior Care Network. 
                    If you cannot join via the link, please contact {senior_name} directly.
                </p>
            </div>
        </body>
        </html>
        """
        
        # Create message
        message = MIMEMultipart("alternative")
        message["Subject"] = subject
        message["From"] = sender_email
        message["To"] = to_email
        
        html_part = MIMEText(body, "html")
        message.attach(html_part)
        
        # Send email (Note: This is disabled for demo - enable with real SMTP config)
        # with smtplib.SMTP(smtp_server, smtp_port) as server:
        #     server.starttls()
        #     server.login(sender_email, sender_password)
        #     server.sendmail(sender_email, to_email, message.as_string())
        
        # For demo purposes, we'll just log that email would be sent
        print(f"Emergency email would be sent to {to_email}")
        return True
        
    except Exception as e:
        print(f"Error sending emergency email to {to_email}: {e}")
        return False

@emergency_bp.route("/contacts", methods=["GET"])
@jwt_required()
def get_emergency_contacts():
    '''Get all connected caregivers and family members for emergency calls'''
    user_id = get_jwt_identity()
    user = User.query.get(user_id)
    
    contacts = []
    
    # Get caregivers
    caregivers = user.get_caregivers()
    for caregiver in caregivers:
        contacts.append({
            "id": caregiver.id,
            "name": caregiver.username,
            "email": caregiver.email,
            "phone": caregiver.contact_number or "",
            "role": "Caregiver",
            "relation_type": "caregiver",
            "profile_pic": caregiver.profile_pic or "/static/profile-placeholder.svg",
            "online": True,  # You can implement real online status later
            "last_seen": "Just now"  # You can implement real last seen later
        })
    
    # Get family members
    family_members = user.get_family_members()
    for family in family_members:
        contacts.append({
            "id": family.id,
            "name": family.username,
            "email": family.email,
            "phone": family.contact_number or "",
            "role": "Family Member",
            "relation_type": "family",
            "profile_pic": family.profile_pic or "/static/profile-placeholder.svg",
            "online": True,  # You can implement real online status later
            "last_seen": "Just now"  # You can implement real last seen later
        })
    
    return jsonify({
        "contacts": contacts,
        "total": len(contacts)
    }), 200

@socketio.on("join", namespace="/alerts")
def on_join(data):
    room = data.get("room")
    if room:
        join_room(room)
