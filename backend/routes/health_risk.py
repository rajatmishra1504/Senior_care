"""Health-risk API for dashboards.

- GET /api/v1/health-risk/senior/<id>   one senior (the senior, or their family/caregivers)
- GET /api/v1/health-risk/my-seniors    every senior connected to the logged-in user
"""
from flask import Blueprint, jsonify
from flask_jwt_extended import get_jwt_identity, jwt_required

from backend.ai.health_risk import assess
from backend.models import User, db

health_risk_bp = Blueprint("health_risk", __name__, url_prefix="/api/v1/health-risk")


def _current_user():
    return db.session.get(User, int(get_jwt_identity()))


def _can_view(viewer, senior):
    if not viewer or not senior or not senior.role or senior.role.name != "senior":
        return False
    return viewer.id == senior.id or viewer in (senior.related_users or [])


@health_risk_bp.route("/senior/<int:senior_id>", methods=["GET"])
@jwt_required()
def senior_risk(senior_id):
    viewer = _current_user()
    senior = db.session.get(User, senior_id)
    if not _can_view(viewer, senior):
        return jsonify({"error": "Not found"}), 404
    return jsonify(assess(senior))


@health_risk_bp.route("/my-seniors", methods=["GET"])
@jwt_required()
def my_seniors_risk():
    viewer = _current_user()
    if not viewer:
        return jsonify({"error": "User not found"}), 404
    seniors = [s for s in (viewer.related_seniors or []) if s.role and s.role.name == "senior"]
    order = {"high": 0, "medium": 1, "low": 2, "insufficient_data": 3}
    results = sorted((assess(s) for s in seniors), key=lambda r: (order.get(r["level"], 9), r["senior_name"]))
    return jsonify(results)
