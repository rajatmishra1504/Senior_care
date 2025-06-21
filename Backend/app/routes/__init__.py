from app.routes.auth import auth_bp
from app.routes.api import reminder_bp
from app.routes.AI_Voice_Assistant import VoiceAssistant
def register_blueprints(app):
    app.register_blueprint(auth_bp)
    app.register_blueprint(VoiceAssistant)
    app.register_blueprint(reminder_bp)