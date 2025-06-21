from app.routes.auth import auth_bp
from app.routes.api import reminder_bp

def register_blueprints(app):
    app.register_blueprint(auth_bp)

def reminder_blueprint(app):
    app.register_blueprint(reminder_bp)    
