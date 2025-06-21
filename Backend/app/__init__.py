from flask import Flask
from config import Config
from app.extensions import db, login_manager
from app.models import User
from app.routes import register_blueprints, reminder_blueprint  # Import blueprints
from app.routes.api import check_and_ring  #  Import reminder scheduler
from apscheduler.schedulers.background import BackgroundScheduler  
import os  #  For folder creation


# def create_app():
#     app = Flask(__name__)
#     app.config.from_object(Config)

#     # Create TTS upload folder if it doesn't exist 
#     if not os.path.exists(Config.UPLOAD_FOLDER):
#         os.makedirs(Config.UPLOAD_FOLDER)


#     # Init extensions
#     db.init_app(app)
#     login_manager.init_app(app)

#     # User loader for Flask-Login
#     @login_manager.user_loader
#     def load_user(user_id):
#         return User.query.get(int(user_id))

#     login_manager.login_view = "auth.login"

#     from app.routes import register_blueprints
#     register_blueprints(app)

#     # Start reminder scheduler 
#     scheduler = BackgroundScheduler()
#     scheduler.add_job(func=lambda: check_and_ring(app), trigger="interval", seconds=60)
#     scheduler.start()

#     return app

def create_app():
    app = Flask(__name__)
    app.config.from_object(Config)

    if not os.path.exists(Config.UPLOAD_FOLDER):
        os.makedirs(Config.UPLOAD_FOLDER)

    db.init_app(app)
    login_manager.init_app(app)

    @login_manager.user_loader
    def load_user(user_id):
        return User.query.get(int(user_id))

    login_manager.login_view = "auth.login"

    from app.routes import register_blueprints, reminder_blueprint
    register_blueprints(app)
    reminder_blueprint(app)
    # Ensure tables are created before scheduler starts
    with app.app_context():
        db.create_all()

    # Start the reminder scheduler AFTER db.create_all()
    from app.routes.api import check_and_ring
    scheduler = BackgroundScheduler()
    scheduler.add_job(func=lambda: check_and_ring(app), trigger="interval", seconds=60)
    scheduler.start()

    return app
