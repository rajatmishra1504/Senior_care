from flask import Blueprint, request, jsonify
from flask_jwt_extended import jwt_required, get_jwt_identity
from backend.models import db, User, MedicineManager

medicine_bp = Blueprint("medicines", __name__, url_prefix="/api/v1/medicines")

def is_caregiver(user):
    '''Function to check if a user is a caregiver'''
    return user.role and user.role.name.lower() == "caregiver"

def is_senior(user):
    '''Function to check if a user is a senior'''
    return user.role and user.role.name.lower() == "senior"

@medicine_bp.route("/add", methods=["POST"])
@jwt_required()
def add_medicine():
    '''Function to add a new medicine'''
    user_id = get_jwt_identity()
    caregiver = User.query.get(user_id)
    data = request.json
    senior_id = data.get("senior_id")
    name = data.get("name")
    description = data.get("description", "")
    no_of_days = data.get("no_of_days")
    purpose = data.get("purpose", "")
    image = data.get("image")

    if not caregiver:
        return jsonify({"error": "User not found."}), 404

    if not is_caregiver(caregiver):
        return jsonify({"error": "Only caregivers can add medicines."}), 403

    if not senior_id:
        return jsonify({"error": "Senior ID is required."}), 400

    senior = User.query.get(senior_id)
    if not senior:
        return jsonify({"error": "Senior not found."}), 404
        
    if not is_senior(senior):
        return jsonify({"error": "User is not a senior."}), 400

    # Check if caregiver has relationship with senior using the senior_association table
    from backend.models import senior_association
    from sqlalchemy import and_
    
    relationship_exists = db.session.query(senior_association).filter(
        and_(
            senior_association.c.senior_id == senior_id,
            senior_association.c.related_id == user_id,
            senior_association.c.relation_type == 'caregiver'
        )
    ).first()
    
    if not relationship_exists:
        return jsonify({"error": "You are not a caregiver for this senior."}), 403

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
    db.session.commit()
    return jsonify({"message": "Medicine added.", "medicine_id": medicine.id}), 201

@medicine_bp.route("/remove/<int:medicine_id>", methods=["DELETE"])
@jwt_required()
def remove_medicine(medicine_id):
    '''Function to remove medicine for a senior'''
    user_id = get_jwt_identity()
    medicine = MedicineManager.query.get(medicine_id)
    if not medicine:
        return jsonify({"error": "Medicine not found."}), 404

    if medicine.senior_id != user_id and medicine.caregiver_id != user_id:
        return jsonify({"error": "Not authorized to remove this medicine."}), 403

    db.session.delete(medicine)
    db.session.commit()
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
        medicines = MedicineManager.query.filter_by(caregiver_id=user_id).all()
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