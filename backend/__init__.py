from flask import Flask
from flask_security import Security, SQLAlchemyUserDatastore
from flask_migrate import Migrate
from backend.config import Config
from backend.models import db, User, Role
from backend.routes.auth import init_jwt, main_bp
from backend.create_initial_data import create_initial_data
from backend.routes import register_all_blueprints
from backend.celery import make_celery
from flask_socketio import SocketIO
from backend.socket_io import socketio
def create_app(config_overrides=None):
    app = Flask(
        __name__,
        static_folder="../frontend/static",
        template_folder="../frontend/templates",
    )
    app.config.from_object(Config)
    if config_overrides:
        app.config.update(config_overrides)
    if app.config.get("SAATHI_PRODUCTION"):
        from backend.config import validate_production_config
        validate_production_config(app.config)
    from backend.security import init_security
    init_security(app)
    from backend.services.media import init_media
    init_media(app)
    make_celery(app)
    
    db.init_app(app)
    migrate = Migrate(app, db)
    user_datastore = SQLAlchemyUserDatastore(db, User, Role)
    Security(app, user_datastore)
    init_jwt(app)
    cors_origins = app.config.get("CORS_ORIGINS", "*")
    socketio.init_app(
        app,
        cors_allowed_origins="*" if cors_origins == "*" else [o.strip() for o in cors_origins.split(",")],
    )

    # Enable CORS for API endpoints
    from backend.cors import enable_cors
    enable_cors(app)

    register_all_blueprints(app)

    with app.app_context():
        db.create_all()
        if app.config.get('SAATHI_PRODUCTION'):
            from backend.schema import require_schema
            require_schema(db.engine)
        create_initial_data(app)

    return app
