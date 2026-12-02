"""A senior's saved doctor, hospital, ambulance, pharmacy and other contacts.

The senior and their connected family/caregivers can view and manage them.

- GET    /api/v1/saved-contacts?senior_id=<id>      (senior_id optional for seniors)
- POST   /api/v1/saved-contacts                     {senior_id?, kind, name, phone, ...}
- PUT    /api/v1/saved-contacts/<id>
- DELETE /api/v1/saved-contacts/<id>
- GET    /api/v1/saved-contacts/seniors             seniors the user can manage
"""
import re

from flask import Blueprint, jsonify, request
from flask_jwt_extended import get_jwt_identity, jwt_required

from backend.models import SavedContact, User, db

saved_contacts_bp = Blueprint("saved_contacts", __name__, url_prefix="/api/v1/saved-contacts")

KIND_ORDER = {k: i for i, k in enumerate(SavedContact.KINDS)}
PHONE_RE = re.compile(r"^\+?[\d\s\-()]{3,25}$")


def _me():
    return db.session.get(User, int(get_jwt_identity()))


def _is_senior(user):
    return bool(user and user.role and user.role.name == "senior")


def _can_manage(user, senior):
    if not user or not _is_senior(senior):
        return False
    return user.id == senior.id or user in (senior.related_users or [])


def _resolve_senior(user, senior_id):
    if senior_id in (None, ""):
        return user if _is_senior(user) else None
    try:
        return db.session.get(User, int(senior_id))
    except (TypeError, ValueError):
        return None


def contacts_for(senior_id):
    contacts = SavedContact.query.filter_by(senior_id=senior_id).all()
    contacts.sort(key=lambda c: (KIND_ORDER.get(c.kind, 99), not c.is_primary, c.name.lower()))
    return contacts


def _clean(data, partial=False):
    """Validate input. Returns (values, error)."""
    values = {}
    for field, limit in (("name", 150), ("phone", 30), ("alt_phone", 30), ("address", 255), ("notes", 255)):
        if field in data:
            values[field] = (data.get(field) or "").strip()[:limit]
    if "kind" in data:
        values["kind"] = (data.get("kind") or "").strip().lower()
    if "is_primary" in data:
        values["is_primary"] = bool(data.get("is_primary"))
    for field in ("lat", "lon"):
        if data.get(field) not in (None, ""):
            try:
                values[field] = float(data[field])
            except (TypeError, ValueError):
                return None, f"{field} must be a number"

    if not partial:
        for required in ("kind", "name", "phone"):
            if not values.get(required):
                return None, f"{required} is required"
    if "kind" in values and values["kind"] not in SavedContact.KINDS:
        return None, f"kind must be one of {', '.join(SavedContact.KINDS)}"
    if "name" in values and not values["name"]:
        return None, "name is required"
    for field in ("phone", "alt_phone"):
        if values.get(field) and not PHONE_RE.match(values[field]):
            return None, f"{field.replace('_', ' ')} doesn't look like a phone number"
    if "phone" in values and not values["phone"]:
        return None, "phone is required"
    return values, None


def _digits(phone):
    """Compare numbers by their last 10 digits, so '+91 98350 12345' == '9835012345'."""
    return re.sub(r"\D", "", phone or "")[-10:]


def _make_only_primary(contact):
    """Only one main contact per kind for a senior."""
    if contact.is_primary:
        SavedContact.query.filter(
            SavedContact.senior_id == contact.senior_id,
            SavedContact.kind == contact.kind,
            SavedContact.id != contact.id,
        ).update({"is_primary": False}, synchronize_session=False)


@saved_contacts_bp.route("/seniors", methods=["GET"])
@jwt_required()
def manageable_seniors():
    me = _me()
    if _is_senior(me):
        seniors = [me]
    else:
        seniors = [s for s in (me.related_seniors or []) if _is_senior(s)] if me else []
    return jsonify([{"id": s.id, "name": s.username} for s in seniors])


@saved_contacts_bp.route("", methods=["GET"])
@jwt_required()
def list_contacts():
    me = _me()
    senior = _resolve_senior(me, request.args.get("senior_id"))
    if not _can_manage(me, senior):
        return jsonify({"error": "Not found"}), 404
    return jsonify([c.as_dict() for c in contacts_for(senior.id)])


@saved_contacts_bp.route("", methods=["POST"])
@jwt_required()
def add_contact():
    me = _me()
    data = request.get_json(silent=True) or {}
    senior = _resolve_senior(me, data.get("senior_id"))
    if not _can_manage(me, senior):
        return jsonify({"error": "Not found"}), 404
    values, error = _clean(data)
    if error:
        return jsonify({"error": error}), 400

    same_kind = SavedContact.query.filter_by(senior_id=senior.id, kind=values["kind"]).all()
    digits = _digits(values["phone"])
    for existing in same_kind:
        if _digits(existing.phone) == digits:
            return jsonify({"error": f"{existing.name} is already saved with this number.", "id": existing.id}), 409
    first_of_kind = not same_kind
    contact = SavedContact(senior_id=senior.id, added_by=me.id, **values)
    if first_of_kind:
        contact.is_primary = True  # the first doctor saved is the main doctor
    db.session.add(contact)
    db.session.flush()
    _make_only_primary(contact)
    db.session.commit()
    return jsonify(contact.as_dict()), 201


def _load_for_edit(contact_id):
    me = _me()
    contact = db.session.get(SavedContact, contact_id)
    if not contact or not _can_manage(me, db.session.get(User, contact.senior_id)):
        return None
    return contact


@saved_contacts_bp.route("/<int:contact_id>", methods=["PUT"])
@jwt_required()
def update_contact(contact_id):
    contact = _load_for_edit(contact_id)
    if not contact:
        return jsonify({"error": "Not found"}), 404
    values, error = _clean(request.get_json(silent=True) or {}, partial=True)
    if error:
        return jsonify({"error": error}), 400
    for key, value in values.items():
        setattr(contact, key, value)
    _make_only_primary(contact)
    db.session.commit()
    return jsonify(contact.as_dict())


@saved_contacts_bp.route("/<int:contact_id>", methods=["DELETE"])
@jwt_required()
def delete_contact(contact_id):
    contact = _load_for_edit(contact_id)
    if not contact:
        return jsonify({"error": "Not found"}), 404
    senior_id, kind, was_primary = contact.senior_id, contact.kind, contact.is_primary
    db.session.delete(contact)
    if was_primary:  # promote another one of the same kind
        nxt = SavedContact.query.filter_by(senior_id=senior_id, kind=kind).order_by(SavedContact.id).first()
        if nxt:
            nxt.is_primary = True
    db.session.commit()
    return jsonify({"message": "Deleted"})
