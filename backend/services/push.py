"""Optional FCM notification transport. No medical or personal text leaves Saathi.

A device cursor advances only after FCM accepts the generic notification.
The in-app inbox is the source of truth; FCM acceptance is not delivery.
Single worker only, matching the current deployment architecture.
"""
import logging
from datetime import datetime, timedelta

from flask import current_app
from sqlalchemy import func
from backend.models import db, PushDevice, Message, User

log = logging.getLogger(__name__)
SCOPE = "https://www.googleapis.com/auth/firebase.messaging"


def _utc():
    return datetime.utcnow()


def newest_message_id(user_id):
    return db.session.query(func.max(Message.id)).filter(Message.receiver_id == user_id).scalar() or 0


def send_generic(session, project, token):
    response = session.post(
        f"https://fcm.googleapis.com/v1/projects/{project}/messages:send",
        json={"message": {
            "token": token,
            "notification": {"title": "Saathi", "body": "You have a new update. Open Saathi to view it."},
            "android": {"priority": "HIGH", "ttl": "300s", "collapse_key": "saathi_update"},
        }},
        timeout=10,
    )
    if response.ok:
        return "accepted"
    if response.status_code == 404:
        try:
            details = response.json().get("error", {}).get("details", [])
            if any(d.get("errorCode") == "UNREGISTERED" for d in details):
                return "unregistered"
        except (ValueError, AttributeError):
            pass
    return "retry"


def process_devices(session, project, limit=20):
    """Check inbox changes for opted-in devices, with bounded per-cycle work."""
    now = _utc()
    cutoff = now - timedelta(days=30)
    PushDevice.query.filter(PushDevice.updated_at < cutoff).delete(synchronize_session=False)
    db.session.commit()
    devices = PushDevice.query.order_by(PushDevice.checked_at, PushDevice.id).limit(limit).all()
    for device in devices:
        device.checked_at = now
        user = db.session.get(User, device.user_id)
        if not user or user.flagged:
            db.session.delete(device)
            db.session.commit()
            continue
        latest = newest_message_id(user.id)
        if latest > device.last_message_id:
            unseen = Message.query.filter(Message.receiver_id == user.id,
                                          Message.id > device.last_message_id,
                                          Message.is_read == False).first()
            if unseen is None:
                device.last_message_id = latest
            else:
                try:
                    result = send_generic(session, project, device.token)
                except Exception:
                    result = "retry"
                if result == "accepted":
                    device.last_message_id = latest
                elif result == "unregistered":
                    db.session.delete(device)
        db.session.commit()


def push_background(app, socketio):
    project = app.config.get("FCM_PROJECT_ID")
    if not project:
        return
    session = None
    while True:
        try:
            if session is None:
                import google.auth
                from google.auth.transport.requests import AuthorizedSession
                credentials, _ = google.auth.default(scopes=[SCOPE])
                session = AuthorizedSession(credentials)
            with app.app_context():
                process_devices(session, project)
        except Exception:
            log.warning("Push processing unavailable; will retry without exposing device data.")
            session = None
        socketio.sleep(30)
