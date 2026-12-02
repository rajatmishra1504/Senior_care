from flask import Blueprint, request, jsonify, render_template
from backend.security import json_email_key, rate_limit
from flask_security.utils import verify_password, hash_password
from backend.models import db, User, Role, RevokedToken
from flask_jwt_extended import (
    create_access_token,
    create_refresh_token,
    jwt_required,
    JWTManager,
    get_jwt,
    get_jwt_identity,
)
from datetime import timedelta
import hashlib
import hmac
from flask import current_app


def session_stamp(user):
    """Opaque signature tied to the current password and account identity."""
    return hmac.new(current_app.config["JWT_SECRET_KEY"].encode(),
                    (user.fs_uniquifier + ":" + user.password).encode(),
                    hashlib.sha256).hexdigest()


def valid_session_claim(user, claims):
    stamp = claims.get("session_stamp")
    return bool(user and not user.flagged and isinstance(stamp, str)
                and hmac.compare_digest(stamp, session_stamp(user)))


# jwt management
def init_jwt(app):
    app.config.setdefault("JWT_SECRET_KEY", app.config.get("SECRET_KEY"))
    app.config["JWT_TOKEN_LOCATION"] = ["headers"]
    # Extend token expiration to 4 hours for better user experience
    app.config["JWT_ACCESS_TOKEN_EXPIRES"] = timedelta(hours=4)
    # Refresh token expires in 30 days
    app.config["JWT_REFRESH_TOKEN_EXPIRES"] = timedelta(days=30)

    jwt = JWTManager(app)

    @jwt.additional_claims_loader
    def add_session_claim(identity):
        try:
            user = db.session.get(User, int(identity))
        except (TypeError, ValueError):
            user = None
        return {"session_stamp": session_stamp(user)} if user else {}

    @jwt.token_in_blocklist_loader
    def check_if_token_revoked(jwt_header, jwt_payload):
        jti = jwt_payload["jti"]
        try:
            user = db.session.get(User, int(jwt_payload["sub"]))
        except (KeyError, TypeError, ValueError):
            return True
        return not valid_session_claim(user, jwt_payload) or RevokedToken.is_revoked(jti)

    return jwt


auth_bp = Blueprint("auth", __name__,url_prefix="/api/v1/auth")
main_bp = Blueprint("main", __name__)


@main_bp.route("/", defaults={"path": ""})
@main_bp.route("/<path:path>")
def catch_all(path):
    '''Function to render frontend'''
    if path.startswith("api/"):
        from flask import abort
        abort(404)  # unknown API address: JSON 404, not the web page
    return render_template("index.html")#Not an API end point


@auth_bp.route("/login", methods=["POST"])
@rate_limit(10, 300)  # 10 attempts per 5 minutes per IP
@rate_limit(5, 300, key=json_email_key)  # and 5 per account
def login():
    '''Function to login user'''
    from sqlalchemy import func as _func

    data = request.get_json(silent=True) or {}
    if not isinstance(data, dict) or not isinstance(data.get("email"), str) or not isinstance(data.get("password"), str):
        return jsonify({"error": "Invalid credentials"}), 401
    email = data["email"].strip().lower()
    password = data["password"]

    user = User.query.filter(_func.lower(User.email) == email).first() if email else None
    if user and verify_password(password, user.password):
        if user.flagged:
            return jsonify({"error": "Your account has been flagged"}), 403
        
        # Create both access and refresh tokens
        access_token = create_access_token(identity=str(user.id))
        refresh_token = create_refresh_token(identity=str(user.id))
        
        return jsonify(
            access_token=access_token,
            refresh_token=refresh_token,
            role=user.role.name,
            expires_in=14400  # 4 hours in seconds
        ), 200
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

    except Exception:
        db.session.rollback()
        return jsonify({"error": "Logout failed"}), 500


@auth_bp.route("/logout-refresh", methods=["POST"])
@jwt_required(refresh=True)
def logout_refresh():
    jti = get_jwt()["jti"]
    if not RevokedToken.is_revoked(jti):
        db.session.add(RevokedToken(jti=jti))
        db.session.commit()
    return jsonify({"message": "Refresh token revoked"}), 200


@auth_bp.route("/refresh", methods=["POST"])
@jwt_required(refresh=True)
def refresh():
    '''Function to refresh access token using refresh token'''
    try:
        current_user_id = get_jwt_identity()
        
        # Verify user still exists and is not flagged
        user = User.query.get(current_user_id)
        if not user:
            return jsonify({"error": "User not found"}), 404
        if user.flagged:
            return jsonify({"error": "Account flagged"}), 403
            
        # Create new access token
        new_access_token = create_access_token(identity=str(user.id))
        
        return jsonify(
            access_token=new_access_token,
            role=user.role.name,
            expires_in=14400  # 4 hours in seconds
        ), 200
        
    except Exception as e:
        return jsonify({"error": "Token refresh failed", "details": str(e)}), 500


@auth_bp.route("/register", methods=["POST"])
@rate_limit(10, 3600)  # 10 sign-ups per hour per IP
def register():
    '''Function to add a new user'''
    import re as _re
    from sqlalchemy import func as _func

    username = (request.form.get("username") or "").strip()
    email = (request.form.get("email") or "").strip().lower()
    password = request.form.get("password") or ""
    role_name = request.form.get("role")
    contact_number = (request.form.get("contact_number") or "").strip()

    # New fields for personal information
    date_of_birth = request.form.get("date_of_birth")
    city = (request.form.get("city") or "").strip() or None
    state = (request.form.get("state") or "").strip() or None
    country = (request.form.get("country") or "").strip() or None

    if len(username) < 2 or len(username) > 100:
        return jsonify({"error": "Please enter your name (2 to 100 characters)."}), 400
    if not _re.match(r"^[^@\s]+@[^@\s]+\.[^@\s]+$", email) or len(email) > 120:
        return jsonify({"error": "Please enter a valid email address."}), 400
    if len(password) < 6:
        return jsonify({"error": "Please use a password of at least 6 characters."}), 400
    if contact_number and not _re.match(r"^\+?[\d\s\-()]{6,15}$", contact_number):
        return jsonify({"error": "Please enter a valid phone number."}), 400

    if User.query.filter(_func.lower(User.email) == email).first():
        return jsonify({"error": "An account with this email already exists. Try logging in, or use 'Forgot password'."}), 400
    if User.query.filter(_func.lower(User.username) == username.lower()).first():
        return jsonify({"error": f"Someone already uses the name '{username}'. Please add your surname or an initial, for example '{username} S.'"}), 409

    role = Role.query.filter_by(name=role_name).first()
    if not role or role.name not in {"senior", "caregiver", "family"}:
        return jsonify({"error": "Invalid role selected"}), 400

    # Handle profile picture upload during registration
    profile_pic_path = '/static/profile-placeholder.png'  # Default
    if 'profile_picture' in request.files:
        file = request.files['profile_picture']
        if file and file.filename != '':
            # Validate file type
            allowed_extensions = {'png', 'jpg', 'jpeg', 'gif'}
            if file.filename.lower().split('.')[-1] in allowed_extensions:
                import os
                import uuid
                
                # Generate unique filename
                file_extension = file.filename.lower().split('.')[-1]
                unique_filename = f"{uuid.uuid4()}.{file_extension}"
                
                # Create upload directory if it doesn't exist
                upload_dir = os.path.join('frontend', 'static', 'uploads')
                os.makedirs(upload_dir, exist_ok=True)
                
                # Save file
                file_path = os.path.join(upload_dir, unique_filename)
                file.save(file_path)
                
                # Update profile picture path
                profile_pic_path = f'/static/uploads/{unique_filename}'
            else:
                return jsonify({"error": "Invalid file type. Please upload PNG, JPG, JPEG, or GIF files."}), 400

    # Parse date of birth if provided
    parsed_date_of_birth = None
    if date_of_birth:
        try:
            from datetime import datetime
            parsed_date_of_birth = datetime.strptime(date_of_birth, '%Y-%m-%d').date()
        except ValueError:
            return jsonify({"error": "Invalid date format. Please use YYYY-MM-DD format."}), 400

    new_user = User(
        username=username,
        email=email,
        password=hash_password(password),
        contact_number=contact_number or None,
        flagged=False,
        role_id=role.id,
        profile_pic=profile_pic_path,  # Set the profile picture path
        date_of_birth=parsed_date_of_birth,
        city=city,
        state=state,
        country=country,
    )
    db.session.add(new_user)
    db.session.commit()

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
