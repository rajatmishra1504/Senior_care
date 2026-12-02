from flask import Blueprint, request, jsonify, render_template
from flask_security.utils import verify_password, hash_password
from backend.models import db, User, Role, RevokedToken
from flask_jwt_extended import (
    create_access_token,
    jwt_required,
    JWTManager,
    get_jwt,
    get_jwt_identity,
)
from backend.routes.auth import auth_bp
from backend.routes.auth import main_bp
from backend.routes.AI_Voice_Assistant import voiceassistant
from backend.routes.events import events
from backend.routes.api import api
from backend.routes.api import alerts_api
from backend.routes.emergency import emergency_bp
from backend.routes.medicines import medicine_bp
from backend.routes.relationship import relationship_bp
from backend.routes.reminders import reminders
from backend.routes.settings import settings_bp
from backend.routes.appointments import appointments
from backend.routes.messages import chat_bp
from backend.routes.message_alerts import message_alerts_bp
from backend.routes.alerts import caregiver_alerts
from backend.routes.call import call_bp
from backend.routes.account import account_bp
from backend.routes.health_risk import health_risk_bp
from backend.routes.nearby import nearby_bp
from backend.routes.saved_contacts import saved_contacts_bp
from backend.routes.public import public_bp
from backend.routes.password_reset import password_reset_bp
from backend.routes.health_journal import health_journal_bp
from backend.routes.wellness import wellness_bp
from backend.routes.prescriptions import prescriptions_bp
from backend.routes.push import push_bp

def register_all_blueprints(app):
    '''Function to register all blueprints'''
    app.register_blueprint(auth_bp)
    app.register_blueprint(account_bp)
    app.register_blueprint(health_risk_bp)
    app.register_blueprint(health_journal_bp)
    app.register_blueprint(wellness_bp)
    app.register_blueprint(prescriptions_bp)
    app.register_blueprint(push_bp)
    app.register_blueprint(nearby_bp)
    app.register_blueprint(saved_contacts_bp)
    app.register_blueprint(public_bp)
    app.register_blueprint(password_reset_bp)
    app.register_blueprint(voiceassistant)
    app.register_blueprint(main_bp)
    app.register_blueprint(events)
    app.register_blueprint(api)
    app.register_blueprint(alerts_api)  # Register senior alerts API
    app.register_blueprint(relationship_bp)
    app.register_blueprint(medicine_bp)
    app.register_blueprint(emergency_bp)
    app.register_blueprint(appointments)
    app.register_blueprint(reminders)
    app.register_blueprint(settings_bp)
    app.register_blueprint(chat_bp)
    app.register_blueprint(message_alerts_bp)
    app.register_blueprint(caregiver_alerts)
    app.register_blueprint(call_bp)


