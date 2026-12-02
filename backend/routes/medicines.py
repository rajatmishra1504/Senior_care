from flask import Blueprint, request, jsonify
from flask_jwt_extended import jwt_required, get_jwt_identity
from backend.models import db, User, MedicineManager
from backend.services.access import can_contact
from backend.services.media import save_profile_image, delete_profile_image

medicine_bp = Blueprint("medicines", __name__, url_prefix="/api/v1/medicines")

def is_caregiver(user):
    '''Function to check if a user is a caregiver'''
    return getattr(user.role, "name", "").lower() == "caregiver"

def is_senior(user):
    '''Function to check if a user is a senior'''
    return getattr(user.role, "name", "").lower() == "senior"

@medicine_bp.route("/add", methods=["POST"])
@jwt_required()
def add_medicine():
    '''Function to add a new medicine'''
    user_id = get_jwt_identity()
    caregiver = User.query.get(user_id)
    multipart = request.mimetype == "multipart/form-data"
    data = request.form if multipart else request.get_json(silent=True)
    if data is None or not hasattr(data, "get"):
        return jsonify({"error": "Invalid medicine details"}), 400
    senior_id = data.get("senior_id")
    name = data.get("name")
    description = data.get("description", "")
    no_of_days = data.get("no_of_days")
    purpose = data.get("purpose", "")
    image = data.get("image")
    if multipart:
        try:
            senior_id = int(senior_id)
            no_of_days = int(no_of_days)
        except (TypeError, ValueError):
            return jsonify({"error": "Invalid senior or number of days."}), 400

    if not is_caregiver(caregiver):
        return jsonify({"error": "Only caregivers can add medicines."}), 403
    if not isinstance(name, str) or not name.strip() or len(name.strip()) > 255 or not isinstance(no_of_days, int) or isinstance(no_of_days, bool) or no_of_days < 1 or no_of_days > 36500:
        return jsonify({"error": "Enter a medicine name and a positive number of days."}), 400
    if any(not isinstance(value, str) or len(value) > 255 for value in (description, purpose)):
        return jsonify({"error": "Invalid medicine description or purpose."}), 400
    if image not in (None, "", "/static/medicine-placeholder.png"):
        return jsonify({"error": "Invalid medicine image."}), 400

    senior = User.query.get(senior_id)
    if not (senior and is_senior(senior)):
        return jsonify({"error": "Senior not found."}), 404


    related_caregivers = senior.get_caregivers()
    if not any(rel.id == caregiver.id for rel in related_caregivers):
        return jsonify({"error": "You are not a caregiver for this senior."}), 403

    photo = request.files.get("medicine_image") if multipart else None
    if photo and photo.filename:
        try:
            image = save_profile_image(photo)
        except ValueError as exc:
            return jsonify({"error": str(exc)}), 400
    medicine = MedicineManager(
        senior_id=senior_id,
        caregiver_id=user_id,
        name=name,
        description=description,
        no_of_days=no_of_days,
        purpose=purpose,
        image=image
    )
    db.session.add(medicine)
    try:
        db.session.commit()
    except Exception:
        db.session.rollback()
        delete_profile_image(image)
        return jsonify({"error": "Could not save medicine."}), 500
    return jsonify({"message": "Medicine added.", "medicine_id": medicine.id}), 201

@medicine_bp.route("/remove/<int:medicine_id>", methods=["DELETE"])
@jwt_required()
def remove_medicine(medicine_id):
    '''Function to remove medicine for a senior'''
    user_id = get_jwt_identity()
    medicine = MedicineManager.query.get(medicine_id)
    if not medicine:
        return jsonify({"error": "Medicine not found."}), 404

    actor_id = int(user_id)
    if medicine.senior_id != actor_id and (medicine.caregiver_id != actor_id or not can_contact(actor_id, medicine.senior_id)):
        return jsonify({"error": "Not authorized to remove this medicine."}), 403

    image = medicine.image
    db.session.delete(medicine)
    db.session.commit()
    delete_profile_image(image)
    return jsonify({"message": "Medicine removed."}), 200

@medicine_bp.route("/", methods=["GET"])
@jwt_required()
def get_medicines():
    '''Function to return list of medicines'''
    user_id = get_jwt_identity()
    user = User.query.get(user_id)
    if not user:
        return jsonify({"error": "User not found"}), 404

    if is_senior(user):
        medicines = MedicineManager.query.filter_by(senior_id=user_id).all()
    elif is_caregiver(user):
        medicines = [m for m in MedicineManager.query.filter_by(caregiver_id=user_id).all()
                     if can_contact(user.id, m.senior_id)]
    else:
        return jsonify({"error": "Unauthorized access"}), 403

    medicines_data = [
        {
            "id": med.id,
            "name": med.name,
            "description": med.description,
            "no_of_days": med.no_of_days,
            "purpose": med.purpose,
            "image": med.image,
            "caregiver": {
                "id": med.caregiver.id if med.caregiver else None,
                "username": med.caregiver.username if med.caregiver else None,
                "email": med.caregiver.email if med.caregiver else None
            }
        } for med in medicines
    ]
    return jsonify({"medicines": medicines_data}), 200

@medicine_bp.route("/senior/<int:senior_id>", methods=["GET"])
@jwt_required()
def get_medicines_for_senior(senior_id):
    '''Function to return list of medicines for a specific senior'''
    user_id = get_jwt_identity()
    caregiver = User.query.get(user_id)
    
    if not is_caregiver(caregiver):
        return jsonify({"error": "Only caregivers can access this endpoint."}), 403
    
    senior = User.query.get(senior_id)
    if not (senior and is_senior(senior)):
        return jsonify({"error": "Senior not found."}), 404
    
    # Check if caregiver is related to this senior
    related_caregivers = senior.get_caregivers()
    if not any(rel.id == caregiver.id for rel in related_caregivers):
        return jsonify({"error": "You are not a caregiver for this senior."}), 403
    
    medicines = MedicineManager.query.filter_by(senior_id=senior_id).all()
    
    medicines_data = [
        {
            "id": med.id,
            "name": med.name,
            "description": med.description,
            "no_of_days": med.no_of_days,
            "purpose": med.purpose,
            "image": med.image,
            "caregiver": {
                "id": med.caregiver.id if med.caregiver else None,
                "username": med.caregiver.username if med.caregiver else None,
                "email": med.caregiver.email if med.caregiver else None
            }
        } for med in medicines
    ]
    return jsonify({"medicines": medicines_data}), 200