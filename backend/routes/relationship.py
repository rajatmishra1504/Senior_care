from flask import request, jsonify, Blueprint
from flask_jwt_extended import jwt_required, get_jwt_identity
from backend.models import db, User, RelationshipInvitation, senior_association
from backend.security import rate_limit
from sqlalchemy import func

relationship_bp = Blueprint("relationship", __name__, url_prefix="/api/v1/relationship")

VALID_RELATION_TYPES = {"caregiver", "family"}


def valid_pair(first, second, relation):
    return bool(first and second and not first.flagged and not second.flagged
                and relation in VALID_RELATION_TYPES
                and {first.role.name, second.role.name} == {"senior", relation})

@relationship_bp.route("/user/by-email/<email>", methods=["GET"])
@jwt_required()
@rate_limit(30, 60)
def get_user_by_email(email):
    '''Function to find user by email'''
    user = User.query.filter(func.lower(User.email) == email.strip().lower()).first()
    if not user or user.flagged:
        return jsonify({"error": "User not found with this email"}), 404
    
    # Don't allow self-invitation
    current_user_id = int(get_jwt_identity())
    if user.id == current_user_id:
        return jsonify({"error": "Cannot invite yourself"}), 400
    
    return jsonify({
        "id": user.id,
        "username": user.username,
        "email": user.email,
        "profile_pic": user.profile_pic or "/static/profile-placeholder.png",
        "role": user.role.name
    }), 200

@relationship_bp.route("/invite", methods=["POST"])
@jwt_required()
@rate_limit(15, 60)
def send_relationship_invite():
    '''Function to send relationship invite to someone'''
    data = request.get_json(silent=True)
    if not isinstance(data, dict):
        return jsonify({"error": "Invalid data provided"}), 400
    to_user_id = data.get("to_user_id")
    to_user_email = data.get("to_user_email")  # Alternative way to invite by email
    relation_type = data.get("relation_type")
    
    # Support both old and new relationship field formats
    specific_relation = data.get("specific_relation")  # Legacy field for backward compatibility
    your_relation_to_them = data.get("your_relation_to_them")  # New bidirectional field
    their_relation_to_you = data.get("their_relation_to_you")  # New bidirectional field
    
    custom_message = data.get("custom_message")  # Custom message field

    # Find user by email if email is provided instead of ID
    if to_user_email and not to_user_id:
        if not isinstance(to_user_email, str):
            return jsonify({"error": "Invalid email"}), 400
        user = User.query.filter(func.lower(User.email) == to_user_email.strip().lower()).first()
        if not user:
            return jsonify({"error": "User not found with this email"}), 404
        to_user_id = user.id

    if not to_user_id or not isinstance(relation_type, str) or relation_type not in VALID_RELATION_TYPES:
        return jsonify({"error": "Invalid data provided"}), 400

    from_user_id = int(get_jwt_identity())  # Convert to int to match database field

    try:
        if isinstance(to_user_id, bool):
            raise ValueError()
        to_user_id = int(to_user_id)
    except (ValueError, TypeError, OverflowError):
        return jsonify({"error": "Invalid recipient"}), 400
    if from_user_id == to_user_id:
        return jsonify({"error": "Cannot invite yourself"}), 400

    sender = db.session.get(User, from_user_id)
    recipient = db.session.get(User, to_user_id)
    if not valid_pair(sender, recipient, relation_type):
        return jsonify({"error": "Choose a senior and a matching care-team role"}), 400
    for value, limit in ((specific_relation, 50), (your_relation_to_them, 50), (their_relation_to_you, 50), (custom_message, 500)):
        if value is not None and (not isinstance(value, str) or len(value) > limit):
            return jsonify({"error": "Invalid invitation details"}), 400

    # Check if users are already connected in any relationship
    existing_relationship = db.session.query(senior_association).filter(
        ((senior_association.c.senior_id == from_user_id) & (senior_association.c.related_id == to_user_id)) |
        ((senior_association.c.senior_id == to_user_id) & (senior_association.c.related_id == from_user_id))
    ).first()

    if existing_relationship:
        return jsonify({"error": "You are already connected to this user"}), 409

    # Check for pending invitations in both directions
    existing_invite = RelationshipInvitation.query.filter(
        ((RelationshipInvitation.from_user_id == from_user_id) & (RelationshipInvitation.to_user_id == to_user_id)) |
        ((RelationshipInvitation.from_user_id == to_user_id) & (RelationshipInvitation.to_user_id == from_user_id))
    ).filter_by(status='pending').first()

    if existing_invite:
        if existing_invite.from_user_id == from_user_id:
            return jsonify({"error": "An invitation is already pending"}), 409
        else:
            return jsonify({"error": "This user has already sent you an invitation. Please check your pending invitations."}), 409

    invite = RelationshipInvitation(
        from_user_id=from_user_id,
        to_user_id=to_user_id,
        relation_type=relation_type,
        specific_relation=specific_relation,  # Keep legacy field for backward compatibility
        your_relation_to_them=your_relation_to_them,  # New bidirectional field
        their_relation_to_you=their_relation_to_you,  # New bidirectional field
        custom_message=custom_message,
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
            "specific_relation": invite.specific_relation,  # Legacy field for backward compatibility
            "your_relation_to_them": invite.your_relation_to_them,  # New bidirectional field
            "their_relation_to_you": invite.their_relation_to_you,  # New bidirectional field
            "custom_message": invite.custom_message,
            "created_at": invite.created_at.isoformat()
        }
        for invite in invites
    ]

    return jsonify(response), 200


@relationship_bp.route("/respond/<int:invite_id>", methods=["POST"])
@jwt_required()
def respond_to_invite(invite_id):
    '''Function to accept or reject invitation'''
    user_id = int(get_jwt_identity())  # Convert to int to match database field
    data = request.get_json(silent=True)
    action = data.get("action") if isinstance(data, dict) else None

    if action not in ["accept", "reject"]:
        return jsonify({"error": "Invalid action"}), 400


    invite = RelationshipInvitation.query.get(invite_id)
    if not invite or invite.to_user_id != user_id or invite.status != 'pending':
        return jsonify({"error": "Invalid or unauthorized invitation"}), 404

    if action == "accept":
        from_user = User.query.get(invite.from_user_id)
        to_user = User.query.get(invite.to_user_id)

        if not valid_pair(from_user, to_user, invite.relation_type):
            return jsonify({"error": "Invitation no longer valid"}), 400

        senior_user = from_user if from_user.role.name == "senior" else to_user
        related_user = to_user if senior_user == from_user else from_user
        senior_id, related_id = senior_user.id, related_user.id

        # Prevent duplicates in senior_association
        exists = db.session.query(senior_association).filter_by(
            senior_id=senior_id,
            related_id=related_id,
            relation_type=invite.relation_type
        ).first()

        if not exists:
            # Determine which relationship to store based on the direction
            # If the invite has bidirectional data, use your_relation_to_them for the stored relation
            stored_relation = invite.your_relation_to_them or invite.specific_relation
            
            db.session.execute(senior_association.insert().values(
                senior_id=senior_id,
                related_id=related_id,
                relation_type=invite.relation_type,
                specific_relation=stored_relation
            ))
    invite.status = action
    db.session.commit()

    return jsonify({"message": f"Invitation {action}ed successfully"}), 200

@relationship_bp.route("/connected", methods=["GET"])
@jwt_required()
def get_connected_members():
    '''Function to get all connected family members and caregivers for current user'''
    current_user_id = int(get_jwt_identity())
    current_user = User.query.get(current_user_id)
    
    connected_members = []
    
    try:
        # Get all relationships where current user is involved
        relationships = db.session.execute(
            db.select(senior_association).where(
                (senior_association.c.senior_id == current_user_id) |
                (senior_association.c.related_id == current_user_id)
            )
        ).fetchall()
        
        for relationship in relationships:
            # Determine the other user in the relationship
            if relationship.senior_id == current_user_id:
                other_user_id = relationship.related_id
                is_from_current_user = True
            else:
                other_user_id = relationship.senior_id
                is_from_current_user = False
            
            # Get the other user's details
            other_user = User.query.get(other_user_id)
            if other_user:
                connected_members.append({
                    "id": relationship.senior_id if relationship.senior_id != current_user_id else relationship.related_id,
                    "relation_type": relationship.relation_type,
                    "specific_relation": relationship.specific_relation,
                    "is_from_current_user": is_from_current_user,
                    "related_user": {
                        "id": other_user.id,
                        "username": other_user.username,
                        "email": other_user.email,
                        "profile_pic": other_user.profile_pic or "/static/profile-placeholder.png",
                        "role": other_user.role.name
                    }
                })
        
        return jsonify(connected_members), 200
        
    except Exception as e:
        print(f"Error getting connected members: {e}")
        return jsonify({"error": "Failed to load connected members"}), 500


@relationship_bp.route("/connected/<int:other_user_id>", methods=["DELETE"])
@jwt_required()
def remove_connection(other_user_id):
    """Remove the connection between the current user and another user.

    Either side can do this (a senior removing a caregiver, or a family member
    leaving). The other person is told with a message.
    """
    from datetime import datetime, timezone

    from backend.models import Message

    me_id = int(get_jwt_identity())
    me = db.session.get(User, me_id)
    other = db.session.get(User, other_user_id)
    if not me or not other:
        return jsonify({"error": "Not found"}), 404

    pair = (
        ((senior_association.c.senior_id == me_id) & (senior_association.c.related_id == other_user_id))
        | ((senior_association.c.senior_id == other_user_id) & (senior_association.c.related_id == me_id))
    )
    result = db.session.execute(senior_association.delete().where(pair))
    if result.rowcount == 0:
        return jsonify({"error": "You are not connected to this person"}), 404

    db.session.add(Message(
        receiver_id=other_user_id,
        sender_id=None,
        content=f"{me.username} removed their Saathi connection with you.",
        priority="Low",
        message_type="system",
        timestamp=datetime.now(timezone.utc),
    ))
    db.session.commit()
    return jsonify({"message": f"You are no longer connected to {other.username}."}), 200
