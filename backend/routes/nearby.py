"""Nearby help: hospitals, doctors, pharmacies and emergency numbers.

- GET /api/v1/nearby/places?type=hospital|doctor|pharmacy&lat=..&lon=..[&radius=5000]
      Without lat/lon, uses ?q=<place> or the user's saved city/state/country.
- GET /api/v1/nearby/emergency-numbers
- GET /api/v1/nearby/recommendations?kind=cardiologist[&city=Dhanbad]
      Best places in a city (rated when a Google Places key is configured).
- GET /api/v1/nearby/recommendation-kinds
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


@nearby_bp.route("/recommendation-kinds", methods=["GET"])
@jwt_required()
def recommendation_kinds():
    from backend.services.recommendations import KINDS, google_enabled

    return jsonify({
        "kinds": [{"key": k, "label": v["label"]} for k, v in KINDS.items()],
        "rated": google_enabled(),
    })


@nearby_bp.route("/recommendations", methods=["GET"])
@jwt_required()
def recommendations():
    from backend.services.recommendations import KINDS, recommend

    kind = request.args.get("kind", "hospital")
    if kind not in KINDS:
        return jsonify({"error": "unknown kind"}), 400
    city = (request.args.get("city") or "").strip() or _user_place(_current_user())
    if not city:
        return jsonify({"error": "city_needed", "message": "Type a city, or add your city in your profile."}), 400
    try:
        result = recommend(city, kind)
    except PlacesError as exc:
        print(f"[nearby] {exc}")
        return jsonify({"error": "service_unavailable",
                        "message": "The map service is busy right now. Please try again in a minute."}), 503
    if result is None:
        return jsonify({"error": "city_not_found", "message": f"Couldn't find '{city}'. Check the spelling."}), 404
    return jsonify(result)


@nearby_bp.route("/my-location", methods=["GET"])
@jwt_required()
def my_location():
    """Coordinates of the city saved in the user's profile (for weather when GPS is off)."""
    user = _current_user()
    place = _user_place(user)
    if not place:
        return jsonify({"error": "city_needed"}), 404
    try:
        found = geocode(place)
    except PlacesError:
        return jsonify({"error": "service_unavailable"}), 503
    if not found:
        return jsonify({"error": "location_not_found"}), 404
    return jsonify({"lat": found[0], "lon": found[1], "city": user.city or place, "country": user.country or ""})
