from flask import Flask, send_from_directory
from flask_security import Security, SQLAlchemyUserDatastore
from flask_migrate import Migrate
from backend.config import Config
from backend.models import db, User, Role
from backend.create_initial_data import create_initial_data
from backend.routes import auth_bp
from backend.routes.auth import init_jwt, main_bp

app = Flask(
    __name__, static_folder="frontend/static", template_folder="frontend/templates"
)
app.config.from_object(Config)

# Initialize extensions
db.init_app(app)
migrate = Migrate(app, db)
user_datastore = SQLAlchemyUserDatastore(db, User, Role)
security = Security(app, user_datastore)

# Initialize JWT
jwt = init_jwt(app)

# Register Blueprints
app.register_blueprint(auth_bp, url_prefix="/auth")
app.register_blueprint(main_bp)


# Serve static files
@app.route("/static/<path:filename>")
def serve_static(filename):
    return send_from_directory("frontend/static", filename)


# Serve vue files
@app.route("/", defaults={"path": ""})
@app.route("/<path:path>")
def serve_vue(path):
    if path and ("static/" in path or "js/" in path or "css/" in path):
        return send_from_directory("frontend/static", path)
    return send_from_directory("frontend/templates", "index.html")


# main app
if __name__ == "__main__":
    with app.app_context():
        db.create_all()
        create_initial_data(app)
    app.run(debug=True)
