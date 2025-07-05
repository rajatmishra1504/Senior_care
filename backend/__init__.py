from flask import Flask
from flask_security import Security, SQLAlchemyUserDatastore
from flask_migrate import Migrate
from backend.config import Config
from backend.models import db, User, Role
from backend.routes import auth_bp
from backend.routes.auth import init_jwt, main_bp
from backend.create_initial_data import create_initial_data

def create_app():
    app = Flask(
        __name__,
        static_folder="../frontend/static",
        template_folder="../frontend/templates",
    )
    app.config.from_object(Config)

    # Init extensions
    db.init_app(app)
    migrate = Migrate(app, db)
    user_datastore = SQLAlchemyUserDatastore(db, User, Role)
    Security(app, user_datastore)
    init_jwt(app)

    # Register blueprints
    app.register_blueprint(auth_bp, url_prefix="/auth")
    app.register_blueprint(main_bp)

    with app.app_context():
        db.create_all()
        create_initial_data(app)

    return app
