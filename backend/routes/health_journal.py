"""Private senior health journal. No diagnostic interpretation or automated advice."""
import math

from flask import Blueprint, jsonify, request
from flask_jwt_extended import get_jwt_identity, jwt_required

from backend.models import HealthReading, User, db

health_journal_bp = Blueprint("health_journal", __name__, url_prefix="/api/v1/health-journal")

# Broad input bounds catch typos; these are NOT normal or safe clinical ranges.
KINDS = {
    "blood_pressure": {"mmHg": 500},
    "pulse": {"bpm": 500},
    "oxygen": {"%": 100},
    "glucose": {"mg/dL": 2000, "mmol/L": 120},
    "weight": {"kg": 1000},
    "temperature": {"°C": 100, "°F": 212},
}


def _senior():
    user = db.session.get(User, int(get_jwt_identity()))
    return user if user and user.role and user.role.name == "senior" and not user.flagged else None


def _number(value, maximum):
    if isinstance(value, bool) or not isinstance(value, (int, float)):
        return False
    return math.isfinite(value) and 0 < value <= maximum


@health_journal_bp.route("", methods=["GET"])
@jwt_required()
def list_readings():
    user = _senior()
    if not user:
        return jsonify({"error": "Senior accounts only"}), 403
    try:
        before = int(request.args.get("before", 0))
    except ValueError:
        return jsonify({"error": "Invalid history cursor"}), 400
    if before < 0:
        return jsonify({"error": "Invalid history cursor"}), 400
    query = HealthReading.query.filter_by(senior_id=user.id)
    if before:
        query = query.filter(HealthReading.id < before)
    rows = query.order_by(HealthReading.id.desc()).limit(51).all()
    return jsonify({"readings": [r.as_dict() for r in rows[:50]],
                    "next_before": rows[49].id if len(rows) > 50 else None})


@health_journal_bp.route("", methods=["POST"])
@jwt_required()
def record_reading():
    user = _senior()
    if not user:
        return jsonify({"error": "Senior accounts only"}), 403
    data = request.get_json(silent=True)
    if not isinstance(data, dict):
        return jsonify({"error": "Expected a measurement object"}), 400
    kind, unit = data.get("kind"), data.get("unit")
    if not isinstance(kind, str) or not isinstance(unit, str) or unit not in KINDS.get(kind, {}):
        return jsonify({"error": "Choose a measurement type and unit"}), 400
    value, secondary = data.get("value"), data.get("secondary_value")
    maximum = KINDS[kind][unit]
    if not _number(value, maximum):
        return jsonify({"error": "Enter a valid positive measurement"}), 400
    if kind == "blood_pressure":
        if not _number(secondary, maximum) or secondary > value:
            return jsonify({"error": "Check the two blood pressure values"}), 400
    elif secondary is not None:
        return jsonify({"error": "Unexpected second measurement"}), 400
    row = HealthReading(senior_id=user.id, kind=kind, value=value, secondary_value=secondary, unit=unit)
    db.session.add(row)
    db.session.commit()
    return jsonify(row.as_dict()), 201


@health_journal_bp.route("/<int:reading_id>", methods=["DELETE"])
@jwt_required()
def delete_reading(reading_id):
    user = _senior()
    if not user:
        return jsonify({"error": "Senior accounts only"}), 403
    row = HealthReading.query.filter_by(id=reading_id, senior_id=user.id).first()
    if not row:
        return jsonify({"error": "Not found"}), 404
    db.session.delete(row)
    db.session.commit()
    return "", 204
