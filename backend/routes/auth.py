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


# jwt management
def init_jwt(app):
    app.config["JWT_SECRET_KEY"] = "your_jwt_secret_key"
    app.config["JWT_TOKEN_LOCATION"] = ["headers"]

    jwt = JWTManager(app)

    @jwt.token_in_blocklist_loader
    def check_if_token_revoked(jwt_header, jwt_payload):
        jti = jwt_payload["jti"]
        return RevokedToken.is_revoked(jti)

    return jwt


auth_bp = Blueprint("auth", __name__,url_prefix="/api/v1/auth")
main_bp = Blueprint("main", __name__)


@main_bp.route("/", defaults={"path": ""})
@main_bp.route("/<path:path>")
def catch_all(path):
    '''Function to render frontend'''
    return render_template("index.html")#Not an API end point


@auth_bp.route("/login", methods=["POST"])
def login():
    '''Function to login user'''
    data = request.json
    email = data.get("email")
    password = data.get("password")

    user = User.query.filter_by(email=email).first()
    if user and verify_password(password, user.password):
        if user.flagged:
            return jsonify({"error": "Your account has been flagged"}), 403
        access_token = create_access_token(identity=str(user.id))
        return (
            jsonify(access_token=access_token, role=user.role.name),
            200,
        )
    return jsonify({"error": "Invalid credentials"}), 401


@auth_bp.route("/logout", methods=["POST"])
@jwt_required()
def logout():
    '''Function to logour user'''
    try:
        jti = get_jwt().get("jti")  # Extract token identifier safely
        subject = get_jwt().get("sub")  # Extract subject (user ID)

        if not jti or not subject:
            return jsonify({"error": "Invalid token"}), 400

        if not RevokedToken.is_revoked(jti):
            revoked_token = RevokedToken(jti=jti)
            db.session.add(revoked_token)
            db.session.commit()
        return jsonify({"message": "Logged out successfully"}), 200

    except Exception as e:
        return jsonify({"error": "Logout failed", "details": str(e)}), 500


@auth_bp.route("/register", methods=["POST"])
def register():
    '''Function to add a new user'''
    username = request.form.get("username")
    email = request.form.get("email")
    password = request.form.get("password")
    role_name = request.form.get("role")
    contact_number = request.form.get("contact_number")

    if User.query.filter_by(email=email).first():
        return jsonify({"error": "User already exists"}), 400

    role = Role.query.filter_by(name=role_name).first()
    if not role:
        return jsonify({"error": "Invalid role selected"}), 400

    new_user = User(
        username=username,
        email=email,
        password=hash_password(password),
        contact_number=contact_number,
        flagged=False,
        role_id=role.id,
    )
    db.session.add(new_user)
    db.session.commit()

    # invalid cache after registering new user
    return jsonify({"message": "User registered successfully"}), 201


# @auth_bp.route("/user-profile", methods=["GET"])
# @jwt_required()
# def user_profile():
    
#     user_id = get_jwt_identity()
#     user = User.query.get(user_id)
#     if not user:
#         return jsonify({"error": "User not found"}), 404
#     return jsonify(
#         {
#             "username": user.username,
#             "email": user.email,
#             "profile_pic": user.profile_pic,
#         }
#     )
