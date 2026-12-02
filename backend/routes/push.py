"""Opt-in, per-device generic Android notifications."""
from datetime import datetime
from flask import Blueprint, current_app, jsonify, request
from flask_jwt_extended import jwt_required, get_jwt_identity
from backend.models import PushDevice, db
from backend.security import rate_limit
from backend.services.push import newest_message_id

push_bp = Blueprint("push", __name__, url_prefix="/api/v1/push")


def _token():
    data = request.get_json(silent=True)
    token = data.get("token") if isinstance(data, dict) else None
    return token if isinstance(token, str) and 20 <= len(token) <= 1024 and not any(c.isspace() for c in token) else None


@push_bp.route("/device", methods=["POST"])
@jwt_required()
@rate_limit(15, 300)
def register():
    if not current_app.config.get("FCM_PROJECT_ID"):
        return jsonify({"error": "Push notifications are not configured on this server"}), 503
    data = request.get_json(silent=True)
    token = _token()
    if not token or data.get("consent") is not True:
        return jsonify({"error": "Device token and explicit opt-in required"}), 400
    user_id = int(get_jwt_identity())
    device = PushDevice.query.filter_by(token=token).first()
    if not device:
        if PushDevice.query.filter_by(user_id=user_id).count() >= 10:
            return jsonify({"error": "Too many registered devices. Disable notifications on another device."}), 409
        device = PushDevice(token=token, user_id=user_id, last_message_id=newest_message_id(user_id))
        db.session.add(device)
    elif device.user_id != user_id:
        if PushDevice.query.filter_by(user_id=user_id).count() >= 10:
            return jsonify({"error": "Too many registered devices"}), 409
        device.user_id = user_id
        device.last_message_id = newest_message_id(user_id)
    device.updated_at = datetime.utcnow()
    db.session.commit()
    return jsonify({"registered": True}), 200


@push_bp.route("/device", methods=["DELETE"])
@jwt_required()
def unregister():
    token = _token()
    if not token:
        return jsonify({"error": "Device token required"}), 400
    PushDevice.query.filter_by(user_id=int(get_jwt_identity()), token=token).delete(synchronize_session=False)
    db.session.commit()
    return "", 204
