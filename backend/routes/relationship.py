from flask import request, jsonify, Blueprint
from flask_jwt_extended import jwt_required, get_jwt_identity
from backend.models import db, User, RelationshipInvitation, senior_association

relationship_bp = Blueprint("relationship", __name__, url_prefix="/api/v1/relationship")

VALID_RELATION_TYPES = {"caregiver", "family"}

@relationship_bp.route("/invite", methods=["POST"])
@jwt_required()
def send_relationship_invite():
    '''Function to send relationship invite to someone'''
    data = request.get_json()
    to_user_id = data.get("to_user_id")
    relation_type = data.get("relation_type")

    if not to_user_id or relation_type not in VALID_RELATION_TYPES:
        return jsonify({"error": "Invalid data provided"}), 400

    from_user_id = int(get_jwt_identity())  # Convert to int to match database field

    if from_user_id == to_user_id:
        return jsonify({"error": "Cannot invite yourself"}), 400


    existing = RelationshipInvitation.query.filter_by(
        from_user_id=from_user_id,
        to_user_id=to_user_id,
        relation_type=relation_type,
        status='pending'
    ).first()

    if existing:
        return jsonify({"error": "An invitation is already pending"}), 409

    invite = RelationshipInvitation(
        from_user_id=from_user_id,
        to_user_id=to_user_id,
        relation_type=relation_type,
        status="pending"
    )
    db.session.add(invite)
    db.session.commit()

    return jsonify({"message": "Invitation sent successfully"}), 201


@relationship_bp.route("/invitations", methods=["GET"])
@jwt_required()
def get_my_invitations():
    '''Function to return invitations for the logged in user '''
    user_id = int(get_jwt_identity())  # Convert to int to match database field
    print(f"Getting invitations for user ID: {user_id}")
    
    invites = RelationshipInvitation.query.filter_by(
        to_user_id=user_id, status="pending"
    ).all()
    
    print(f"Found {len(invites)} pending invitations for user {user_id}")

    response = [
        {
            "id": invite.id,
            "from_user": {
                "id": invite.from_user.id,
                "username": invite.from_user.username,
                "email": invite.from_user.email,
                "profile_pic": invite.from_user.profile_pic or "/static/profile-placeholder.png"
            },
            "relation_type": invite.relation_type,
            "created_at": invite.created_at.isoformat()
        }
        for invite in invites
    ]
    print(f"Returning invitations: {response}")
    return jsonify(response), 200


@relationship_bp.route("/respond/<int:invite_id>", methods=["POST"])
@jwt_required()
def respond_to_invite(invite_id):
    '''Function to accept or reject invitation'''
    user_id = int(get_jwt_identity())  # Convert to int to match database field
    data = request.get_json()
    action = data.get("action")

    if action not in ["accept", "reject"]:
        return jsonify({"error": "Invalid action"}), 400


    invite = RelationshipInvitation.query.get(invite_id)
    if not invite or invite.to_user_id != user_id or invite.status != 'pending':
        return jsonify({"error": "Invalid or unauthorized invitation"}), 404

    invite.status = action
    db.session.commit()

    if action == "accept":
        from_user = User.query.get(invite.from_user_id)
        to_user = User.query.get(invite.to_user_id)

        if not from_user or not to_user:
            return jsonify({"error": "User not found"}), 404

        # Determine who is the senior participant based on roles
        if invite.relation_type == 'caregiver':
            # Only seniors can invite caregivers
            senior_id = from_user.id
            related_id = to_user.id
        else:  # 'family'
            #working backwards
            senior_user = from_user if from_user.role.name == 'senior' else to_user
            related_user = to_user if senior_user == from_user else from_user
            senior_id = senior_user.id
            related_id = related_user.id

        # Prevent duplicates in senior_association
        exists = db.session.query(senior_association).filter_by(
            senior_id=senior_id,
            related_id=related_id,
            relation_type=invite.relation_type
        ).first()

        if not exists:
            db.session.execute(senior_association.insert().values(
                senior_id=senior_id,
                related_id=related_id,
                relation_type=invite.relation_type
            ))
            db.session.commit()

    return jsonify({"message": f"Invitation {action}ed successfully"}), 200
