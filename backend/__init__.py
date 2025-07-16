from flask import Flask
from flask_security import Security, SQLAlchemyUserDatastore
from flask_migrate import Migrate
from backend.config import Config
from backend.models import db, User, Role
from backend.routes import auth_bp
from backend.routes.auth import init_jwt, main_bp
from backend.create_initial_data import create_initial_data
from backend.routes import register_all_blueprints
from backend.celery import make_celery
from flask_socketio import SocketIO

socketio = SocketIO(cors_allowed_origins="*")  # Global object here

def create_app():
    app = Flask(
        __name__,
        static_folder="../frontend/static",
        template_folder="../frontend/templates",
    )
    app.config.from_object(Config)
    make_celery(app)  

    db.init_app(app)
    migrate = Migrate(app, db)
    user_datastore = SQLAlchemyUserDatastore(db, User, Role)
    Security(app, user_datastore)
    init_jwt(app)
    socketio.init_app(app, cors_allowed_origins="*")

    
    register_all_blueprints(app)


    with app.app_context():
        db.create_all()
        create_initial_data(app)

    return app
