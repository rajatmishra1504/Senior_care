from flask import Blueprint, jsonify, request
from flask_socketio import join_room
from backend.socket_io import current_socket_session
from backend.services.email import send_email
import re
import secrets
import math
from flask_jwt_extended import jwt_required, get_jwt_identity
from backend.socket_io import socketio
from backend.models import db, User, Message, EmergencyReceipt
from backend.services.access import can_contact
from backend.security import rate_limit
from datetime import datetime, timezone

emergency_bp = Blueprint("emergency", __name__,url_prefix=  "/api/v1/emergency")

def _location_from(data):
    """Optional {"location": {"lat": .., "lon": .., "accuracy": ..}} sent by the app."""
    loc = data.get("location") if isinstance(data, dict) else None
    if not isinstance(loc, dict):
        return None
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
        "accuracy": round(float(accuracy)) if isinstance(accuracy, (int, float)) and math.isfinite(accuracy) and accuracy >= 0 else None,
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


def _authorized_senior(actor, senior_id=None):
    """Resolve a senior only through an accepted connection or self."""
    if not actor:
        return None
    if senior_id is None:
        return actor if actor.role.name.lower() == "senior" else None
    try:
        if isinstance(senior_id, bool):
            return None
        senior = db.session.get(User, int(senior_id))
    except (ValueError, TypeError, OverflowError):
        return None
    if not senior or senior.flagged or senior.role.name.lower() != "senior":
        return None
    if senior.id == actor.id or actor in senior.related_users:
        return senior
    return None


@emergency_bp.route("/", methods=["POST"])
@jwt_required()
def emergency_call():
    '''API endpoint to create a new emergency call'''
    user_id = get_jwt_identity()
    senior = _authorized_senior(db.session.get(User, int(user_id)))
    data = request.get_json(silent=True) or {}
    if not senior:
        return jsonify({"error": "Account unavailable"}), 404
    if not isinstance(data, dict):
        return jsonify({"error": "Invalid request"}), 400
    location = _location_from(data)

    room_name = f"senior-{user_id}-emergency-{secrets.token_urlsafe(24)}"
    jitsi_url = f"https://meet.jit.si/{room_name}"
    related_users = [user for user in (senior.related_users or []) if not user.flagged]
    contacts = saved_contacts_text(senior.id)

    # Persist before emitting; a socket outage must not lose an alert.
    for person in related_users:
        db.session.add(EmergencyReceipt(incident_id=room_name, senior_id=senior.id, sender_id=senior.id, recipient_id=person.id))
        db.session.add(Message(
            receiver_id=person.id,
            content=f"Emergency Call from {senior.username}! Join at {jitsi_url}.{_location_text(location)}{contacts}",
            priority="High",
            timestamp=datetime.now(timezone.utc),
            message_type="system",
        ))
    db.session.commit()

    for person in related_users:
        try:
            socketio.emit(
                "emergency_alert",
                {"room": room_name, "jitsi_url": jitsi_url, "senior_id": senior.id,
                 "senior_name": senior.username, "location": location},
                room=f"user_{person.id}", namespace="/alerts",
            )
        except Exception:
            pass

    return jsonify({
        "room": room_name,
        "jitsi_url": jitsi_url,
        "related_users_notified": len(related_users),
        "location_shared": bool(location),
    }), 200

@emergency_bp.route("/invite", methods=["POST"])
@jwt_required()
@rate_limit(5, 60)
def emergency_call_with_email():
    '''API endpoint to create emergency call and send email invitations'''
    user_id = get_jwt_identity()
    actor = db.session.get(User, int(user_id))
    data = request.get_json(silent=True) or {}
    if not isinstance(data, dict):
        return jsonify({"error": "Invalid request"}), 400
    senior = _authorized_senior(actor, data.get("senior_id"))
    
    if not senior:
        return jsonify({"error": "Account unavailable"}), 404
    if not isinstance(data, dict):
        return jsonify({"error": "Invalid request"}), 400
    # Get email addresses from request
    additional_emails = data.get('emails', [])
    custom_message = data.get('message', '')
    if not isinstance(additional_emails, list) or len(additional_emails) > 5 or any(
        not isinstance(email, str) or len(email) > 120 or not re.fullmatch(r"[^@\s]+@[^@\s]+\.[^@\s]+", email)
        for email in additional_emails
    ):
        return jsonify({"error": "Provide up to five valid email addresses"}), 400
    if not isinstance(custom_message, str) or len(custom_message) > 1000:
        return jsonify({"error": "Message must be text of at most 1000 characters"}), 400
    additional_emails = list(dict.fromkeys(email.lower() for email in additional_emails))
    allowed_emails = {u.email.lower() for u in senior.related_users if not u.flagged}
    if any(email not in allowed_emails for email in additional_emails):
        return jsonify({"error": "Email invitations are limited to connected care team members."}), 400
    # Only the senior can share their own device location.
    location = _location_from(data) if actor.id == senior.id else None
    
    timestamp = secrets.token_urlsafe(24)
    room_name = f"senior-{senior.id}-emergency-{timestamp}"
    jitsi_url = f"https://meet.jit.si/{room_name}"
    
    # Get related users
    related_users = [user for user in senior.related_users if not user.flagged]
    user_ids = [user.id for user in related_users if user.id != actor.id]
    if actor.id != senior.id:
        user_ids.append(senior.id)
    alert_origin = senior.username if actor.id == senior.id else f"{actor.username} regarding {senior.username}"
    
    # Persist alerts before attempting external delivery.
    for uid in user_ids:
        db.session.add(EmergencyReceipt(incident_id=room_name, senior_id=senior.id, sender_id=actor.id, recipient_id=uid))
        db.session.add(Message(
            receiver_id=uid,
            content=f"Emergency Call from {alert_origin}! Join at {jitsi_url}. Message: {custom_message}{_location_text(location)}{saved_contacts_text(senior.id)}",
            priority="High",
            timestamp=datetime.now(timezone.utc),
            message_type="system",
        ))
    db.session.commit()

    for uid in user_ids:
        try:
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
                namespace="/alerts",
            )
        except Exception:
            # Recipients can still retrieve the persisted in-app alert.
            pass

    # Send email invitations to additional emails
    email_results = []
    for email in additional_emails:
        try:
            result = send_emergency_email(email, alert_origin, jitsi_url, custom_message + _location_text(location))
            email_results.append({"email": email, "sent": result})
        except Exception as e:
            email_results.append({"email": email, "sent": False, "error": "Email submission failed"})
    
    db.session.commit()
    
    return jsonify({
        "room": room_name,
        "jitsi_url": jitsi_url,
        "related_users_notified": len(user_ids),
        "email_results": email_results
    }), 200

def send_emergency_email(to_email, senior_name, jitsi_url, custom_message):
    """Return actual SMTP submission status, never simulated success."""
    subject = "Saathi emergency call invitation"
    body = f"{senior_name} requested an emergency call.\n{custom_message}\nJoin: {jitsi_url}\nIf urgent, contact local emergency services directly."
    return send_email(to_email, subject, body)


@emergency_bp.route("/contacts", methods=["GET"])
@jwt_required()
def get_emergency_contacts():
    '''Get all connected caregivers and family members for emergency calls'''
    user_id = get_jwt_identity()
    actor = db.session.get(User, int(user_id))
    user = _authorized_senior(actor, request.args.get("senior_id"))
    
    if not user:
        return jsonify({"error": "Account unavailable"}), 404
    contacts = []
    
    # Get caregivers
    caregivers = user.get_caregivers()
    for caregiver in caregivers:
        if caregiver.flagged:
            continue
        contacts.append({
            "id": caregiver.id,
            "name": caregiver.username,
            "email": caregiver.email,
            "phone": caregiver.contact_number or "",
            "role": "Caregiver",
            "relation_type": "caregiver",
            "profile_pic": caregiver.profile_pic or "/static/profile-placeholder.svg",
            "online": None,
            "last_seen": None
        })
    
    # Get family members
    family_members = user.get_family_members()
    for family in family_members:
        if family.flagged:
            continue
        contacts.append({
            "id": family.id,
            "name": family.username,
            "email": family.email,
            "phone": family.contact_number or "",
            "role": "Family Member",
            "relation_type": "family",
            "profile_pic": family.profile_pic or "/static/profile-placeholder.svg",
            "online": None,
            "last_seen": None
        })
    
    return jsonify({
        "senior": {"id": user.id, "name": user.username, "profile_pic": user.profile_pic},
        "contacts": contacts,
        "total": len(contacts)
    }), 200

@socketio.on("join", namespace="/alerts")
def on_join(data):
    session = current_socket_session()
    if not session or not isinstance(data, dict):
        return
    room = data.get("room")
    if room == f"user_{session['user_id']}":
        join_room(room)


def _receipt_allowed(row, actor):
    if actor not in (row.sender_id, row.recipient_id):
        return False
    return all(uid == row.senior_id or can_contact(uid, row.senior_id)
               for uid in (row.sender_id, row.recipient_id))


@emergency_bp.route("/receipts", methods=["GET"])
@jwt_required()
def list_receipts():
    actor = int(get_jwt_identity())
    try:
        before = int(request.args.get("before", 0))
    except ValueError:
        return jsonify({"error": "Invalid history cursor"}), 400
    if before < 0:
        return jsonify({"error": "Invalid history cursor"}), 400
    query = EmergencyReceipt.query.filter(
        (EmergencyReceipt.sender_id == actor) | (EmergencyReceipt.recipient_id == actor))
    if before:
        query = query.filter(EmergencyReceipt.id < before)
    rows = query.order_by(EmergencyReceipt.id.desc()).limit(51).all()
    results = []
    for row in rows[:50]:
        if not _receipt_allowed(row, actor):
            continue
        other = db.session.get(User, row.recipient_id if actor == row.sender_id else row.sender_id)
        results.append({"id": row.id, "direction": "sent" if actor == row.sender_id else "received",
                        "contact": other.username if other else "Unavailable account",
                        "created_at": row.created_at.replace(tzinfo=timezone.utc).isoformat(),
                        "acknowledged_at": row.acknowledged_at.replace(tzinfo=timezone.utc).isoformat() if row.acknowledged_at else None})
    return jsonify({"receipts": results, "next_before": rows[49].id if len(rows) > 50 else None})


@emergency_bp.route("/receipts/<int:receipt_id>/acknowledge", methods=["POST"])
@jwt_required()
def acknowledge_receipt(receipt_id):
    actor = int(get_jwt_identity())
    row = EmergencyReceipt.query.filter_by(id=receipt_id, recipient_id=actor).first()
    if not row or not _receipt_allowed(row, actor):
        return jsonify({"error": "Alert not found"}), 404
    EmergencyReceipt.query.filter_by(id=row.id, acknowledged_at=None).update(
        {"acknowledged_at": datetime.now(timezone.utc)}, synchronize_session=False)
    db.session.commit()
    return jsonify({"acknowledged": True}), 200
