from flask import Blueprint, request, jsonify
from flask_jwt_extended import jwt_required, get_jwt_identity
from backend.models import db, UserSettings

settings_bp = Blueprint("settings", __name__, url_prefix="/api/v1/settings")

DEFAULT_SETTINGS = {
    "font_size": "medium",
    "color_scheme": "light",
    "brightness": 100,
    "font_family": "Arial",
    "button_size": "normal"
}#default settings

def as_dict(settings):
    #dictionary representation of settings model
    return {
        "font_size": settings.font_size,
        "color_scheme": settings.color_scheme,
        "brightness": settings.brightness,
        "font_family": settings.font_family,
        "button_size": settings.button_size
    }

@settings_bp.route("/", methods=["GET"])
@jwt_required()
def get_settings():
    '''Function to get current settings for a user'''
    user_id = get_jwt_identity()
    settings = UserSettings.query.filter_by(user_id=user_id).first()
    if not settings:
        return jsonify(DEFAULT_SETTINGS)
    return jsonify(as_dict(settings))

@settings_bp.route("/", methods=["POST"])
@jwt_required()
def update_settings():
    '''Function to update settings'''
    user_id = get_jwt_identity()
    data = request.json or {}

    settings = UserSettings.query.filter_by(user_id=user_id).first()
    if not settings:
        settings = UserSettings(user_id=user_id)
    for key in DEFAULT_SETTINGS.keys():
        if key in data:
            setattr(settings, key, data[key])

    db.session.add(settings)
    db.session.commit()
    return jsonify({"message": "Settings updated", "settings": as_dict(settings)})

@settings_bp.route("/reset", methods=["POST"])
@jwt_required()
def reset_settings():
    '''Function to reset all setting to their defaults'''
    user_id = get_jwt_identity()
    settings = UserSettings.query.filter_by(user_id=user_id).first()
    if not settings:
        settings = UserSettings(user_id=user_id)
        db.session.add(settings)

    # reset to defaults
    for key, val in DEFAULT_SETTINGS.items():
        setattr(settings, key, val)
    db.session.commit()
    return jsonify({"message": "Settings reset to default", "settings": as_dict(settings)})
