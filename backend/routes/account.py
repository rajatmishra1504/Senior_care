"""Account deletion.

Google Play requires apps that let people create accounts to also let them
delete their account and its data, both inside the app and from a web page.

- DELETE /api/v1/account            (logged in; body: {"password": "..."})
- POST   /api/v1/account/delete     (web page; body: {"email": "...", "password": "..."})
"""
import os
from backend.security import json_email_key, rate_limit

from flask import Blueprint, jsonify, request
from flask_jwt_extended import get_jwt, get_jwt_identity, jwt_required
from flask_security.utils import verify_password

from backend.models import (
    MedicineManager,
    HealthReading,
    PrescriptionNote,
    PushDevice,
    EmergencyReceipt,
    Message,
    RelationshipInvitation,
    Reminder,
    ReminderLog,
    RevokedToken,
    RiskAssessment,
    SavedContact,
    User,
    UserSettings,
    VoiceAssistantChat,
    appointment_participants,
    db,
    senior_association,
)

account_bp = Blueprint("account", __name__, url_prefix="/api/v1/account")

UPLOAD_DIR = os.path.join("frontend", "static", "uploads")
VOICE_AUDIO_DIR = os.path.join("backend", "static", "voice_assistant_files")


def _remove_file(directory, filename):
    """Delete a stored file, ignoring anything outside `directory`."""
    if not filename:
        return
    name = os.path.basename(filename)
    if not name:
        return
    path = os.path.join(directory, name)
    try:
        if os.path.isfile(path):
            os.remove(path)
    except OSError as exc:  # never block deletion on a file error
        print(f"[account] could not remove {path}: {exc}")


def delete_user_and_data(user):
    """Permanently delete a user and the personal data linked to them."""
    user_id = user.id

    from backend.services.media import delete_profile_image
    old_profile = user.profile_pic
    files_to_remove = []
    if user.profile_pic and user.profile_pic.startswith("/static/uploads/"):
        files_to_remove.append((UPLOAD_DIR, user.profile_pic))

    for chat in VoiceAssistantChat.query.filter_by(user_id=user_id).all():
        files_to_remove.append((VOICE_AUDIO_DIR, chat.audio_filename))
        db.session.delete(chat)

    HealthReading.query.filter_by(senior_id=user_id).delete(synchronize_session=False)
    PrescriptionNote.query.filter_by(senior_id=user_id).delete(synchronize_session=False)
    PushDevice.query.filter_by(user_id=user_id).delete(synchronize_session=False)
    EmergencyReceipt.query.filter((EmergencyReceipt.sender_id == user_id) | (EmergencyReceipt.recipient_id == user_id) | (EmergencyReceipt.senior_id == user_id)).delete(synchronize_session=False)
    UserSettings.query.filter_by(user_id=user_id).delete(synchronize_session=False)
    ReminderLog.query.filter_by(senior_id=user_id).delete(synchronize_session=False)
    RiskAssessment.query.filter_by(senior_id=user_id).delete(synchronize_session=False)
    SavedContact.query.filter_by(senior_id=user_id).delete(synchronize_session=False)
    SavedContact.query.filter_by(added_by=user_id).update({"added_by": None}, synchronize_session=False)

    Message.query.filter(
        (Message.sender_id == user_id) | (Message.receiver_id == user_id)
    ).delete(synchronize_session=False)

    RelationshipInvitation.query.filter(
        (RelationshipInvitation.from_user_id == user_id)
        | (RelationshipInvitation.to_user_id == user_id)
    ).delete(synchronize_session=False)

    # The senior's own reminders and medicines are their personal data.
    Reminder.query.filter_by(senior_id=user_id).delete(synchronize_session=False)
    private_medicine_images = []
    for medicine in MedicineManager.query.filter_by(senior_id=user_id).all():
        private_medicine_images.append(medicine.image)
        files_to_remove.append((UPLOAD_DIR, medicine.image))
        db.session.delete(medicine)

    # Keep other seniors' reminders and medicines that this user created,
    # just remove the link to the deleted account.
    Reminder.query.filter_by(created_by=user_id).update(
        {"created_by": None}, synchronize_session=False
    )
    Reminder.query.filter_by(ignored_by=user_id).update(
        {"ignored_by": None}, synchronize_session=False
    )
    # caregiver_id can't be empty, so medicines a deleted caregiver added
    # are kept and attributed to the senior they belong to.
    MedicineManager.query.filter_by(caregiver_id=user_id).update(
        {"caregiver_id": MedicineManager.senior_id}, synchronize_session=False
    )

    db.session.execute(
        senior_association.delete().where(
            (senior_association.c.senior_id == user_id)
            | (senior_association.c.related_id == user_id)
        )
    )
    db.session.execute(
        appointment_participants.delete().where(
            appointment_participants.c.user_id == user_id
        )
    )

    db.session.delete(user)
    db.session.commit()

    delete_profile_image(old_profile)
    for image in private_medicine_images:
        delete_profile_image(image)
    for directory, filename in files_to_remove:
        _remove_file(directory, filename)


@account_bp.route("", methods=["DELETE"])
@jwt_required()
@rate_limit(5, 900)
def delete_my_account():
    data = request.get_json(silent=True) or {}
    if not isinstance(data, dict) or not isinstance(data.get("password"), str):
        return jsonify({"error": "Incorrect password"}), 403
    password = data["password"]

    user = db.session.get(User, int(get_jwt_identity()))
    if not user:
        return jsonify({"error": "User not found"}), 404
    if not password or not verify_password(password, user.password):
        return jsonify({"error": "Incorrect password"}), 403

    jti = get_jwt().get("jti")
    try:
        delete_user_and_data(user)
        if jti and not RevokedToken.is_revoked(jti):
            db.session.add(RevokedToken(jti=jti))
            db.session.commit()
    except Exception as exc:
        db.session.rollback()
        print(f"[account] delete failed for user {user.id}: {exc}")
        return jsonify({"error": "Could not delete account. Please try again."}), 500

    return jsonify({"message": "Your account and data have been deleted."}), 200


@account_bp.route("/delete", methods=["POST"])
@rate_limit(5, 900, key=json_email_key)
def delete_account_with_credentials():
    """Used by the public /delete-account web page."""
    data = request.get_json(silent=True) or {}
    if not isinstance(data, dict) or not isinstance(data.get("email"), str) or not isinstance(data.get("password"), str):
        return jsonify({"error": "Incorrect email or password"}), 403
    email = data["email"].strip()
    password = data["password"]

    from sqlalchemy import func

    user = User.query.filter(func.lower(User.email) == email.lower()).first() if email else None
    if not user or not password or not verify_password(password, user.password):
        return jsonify({"error": "Incorrect email or password"}), 403

    try:
        delete_user_and_data(user)
    except Exception as exc:
        db.session.rollback()
        print(f"[account] delete failed for user {user.id}: {exc}")
        return jsonify({"error": "Could not delete account. Please try again."}), 500

    return jsonify({"message": "Your account and data have been deleted."}), 200
