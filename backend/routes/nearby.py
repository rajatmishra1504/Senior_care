"""Nearby help: hospitals, doctors, pharmacies and emergency numbers.

- GET /api/v1/nearby/places?type=hospital|doctor|pharmacy&lat=..&lon=..[&radius=5000]
      Without lat/lon, uses ?q=<place> or the user's saved city/state/country.
- GET /api/v1/nearby/emergency-numbers
"""
from flask import Blueprint, jsonify, request
from flask_jwt_extended import get_jwt_identity, jwt_required

from backend.models import User, db
from backend.services.places import (
    CATEGORIES,
    PlacesError,
    emergency_numbers,
    find_nearby,
    geocode,
)

nearby_bp = Blueprint("nearby", __name__, url_prefix="/api/v1/nearby")


def _current_user():
    return db.session.get(User, int(get_jwt_identity()))


def _user_place(user):
    parts = [user.city, user.state, user.country] if user else []
    text = ", ".join(p for p in parts if p)
    return text or (user.location if user and user.location else "")


@nearby_bp.route("/places", methods=["GET"])
@jwt_required()
def places():
    category = request.args.get("type", "hospital")
    if category not in CATEGORIES:
        return jsonify({"error": f"type must be one of {', '.join(CATEGORIES)}"}), 400
    try:
        radius = int(request.args.get("radius", 5000))
    except ValueError:
        return jsonify({"error": "radius must be a number"}), 400

    lat, lon = request.args.get("lat"), request.args.get("lon")
    try:
        if lat and lon:
            origin = {"lat": float(lat), "lon": float(lon), "label": "Your current location", "source": "gps"}
        else:
            query = request.args.get("q") or _user_place(_current_user())
            if not query:
                return jsonify({
                    "error": "location_needed",
                    "message": "Allow location access, or add your city in your profile.",
                }), 400
            found = geocode(query)
            if not found:
                return jsonify({"error": "location_not_found", "message": f"Couldn't find '{query}' on the map."}), 404
            origin = {"lat": found[0], "lon": found[1], "label": found[2], "source": "city"}

        result = find_nearby(category, origin["lat"], origin["lon"], radius)
    except ValueError as exc:
        return jsonify({"error": str(exc)}), 400
    except PlacesError as exc:
        print(f"[nearby] {exc}")
        return jsonify({
            "error": "service_unavailable",
            "message": "The map service is busy right now. Please try again in a minute.",
        }), 503

    return jsonify({"origin": origin, "type": category, **result})


@nearby_bp.route("/emergency-numbers", methods=["GET"])
@jwt_required()
def numbers():
    user = _current_user()
    country = request.args.get("country") or (user.country if user else None)
    return jsonify({"country": country or "India", "numbers": emergency_numbers(country)})
