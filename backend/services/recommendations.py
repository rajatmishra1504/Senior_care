"""Best hospitals, specialists and pharmacies in a city, with contact details.

Two sources:
- Google Places (when GOOGLE_PLACES_API_KEY is set): real ratings and review
  counts, phone, website, opening hours. Ranked with a Bayesian average so a
  4.6 from 2,000 reviews beats a 5.0 from 3 reviews.
- OpenStreetMap (always available, free): places in the city without
  ratings, ordered by usefulness (24x7 emergency, has a phone number).

Google results are cached for a day to keep API costs low.
"""
import requests

from backend.config import Config
from backend.services import places as osm
from backend.services.places import PlacesError, _cached, directions_link, geocode, maps_link

GOOGLE_URL = "https://places.googleapis.com/v1/places:searchText"
GOOGLE_FIELDS = ",".join([
    "places.id",
    "places.displayName",
    "places.formattedAddress",
    "places.location",
    "places.rating",
    "places.userRatingCount",
    "places.nationalPhoneNumber",
    "places.internationalPhoneNumber",
    "places.websiteUri",
    "places.googleMapsUri",
    "places.businessStatus",
    "places.currentOpeningHours.openNow",
    "places.regularOpeningHours.weekdayDescriptions",
])
GOOGLE_CACHE_SECONDS = 24 * 60 * 60

# Bayesian average: pull ratings with few reviews towards a typical rating
PRIOR_RATING = 4.0
PRIOR_REVIEWS = 50
MIN_REVIEWS = 5

# What people can look for. `osm` is (category, speciality words or None).
KINDS = {
    "hospital": {"label": "Hospitals", "query": "hospitals", "google_type": "hospital", "osm": ("hospital", None)},
    "general_physician": {"label": "General physician", "query": "general physician doctor", "google_type": "doctor",
                          "osm": ("doctor", ["general", "internal"])},
    "geriatrician": {"label": "Geriatrician (elderly care)", "query": "geriatrician elderly care doctor",
                     "google_type": "doctor", "osm": ("doctor", ["geriatric"])},
    "cardiologist": {"label": "Heart (cardiologist)", "query": "cardiologist", "google_type": "doctor",
                     "osm": ("doctor", ["cardio"])},
    "orthopedic": {"label": "Bones & joints (orthopaedic)", "query": "orthopaedic doctor", "google_type": "doctor",
                   "osm": ("doctor", ["ortho"])},
    "neurologist": {"label": "Brain & nerves (neurologist)", "query": "neurologist", "google_type": "doctor",
                    "osm": ("doctor", ["neuro"])},
    "diabetes": {"label": "Diabetes (endocrinologist)", "query": "diabetologist endocrinologist", "google_type": "doctor",
                 "osm": ("doctor", ["endocrin", "diabet"])},
    "eye": {"label": "Eye (ophthalmologist)", "query": "eye hospital ophthalmologist", "google_type": None,
            "osm": ("doctor", ["ophthalm", "eye"])},
    "ent": {"label": "Ear, nose & throat", "query": "ENT doctor", "google_type": "doctor",
            "osm": ("doctor", ["otolaryng", "ent"])},
    "dentist": {"label": "Dentist", "query": "dentist", "google_type": "dentist", "osm": ("doctor", ["dent"])},
    "physiotherapy": {"label": "Physiotherapy", "query": "physiotherapy clinic", "google_type": "physiotherapist",
                      "osm": ("doctor", ["physio"])},
    "diagnostic_lab": {"label": "Diagnostic lab / tests", "query": "diagnostic centre pathology lab",
                       "google_type": None, "osm": ("doctor", ["diagnostic", "patholog", "radiolog"])},
    "pharmacy": {"label": "Pharmacies", "query": "pharmacy medical store", "google_type": "pharmacy",
                 "osm": ("pharmacy", None)},
}


def weighted_rating(rating, reviews):
    """Bayesian average rating (0-5)."""
    reviews = reviews or 0
    if rating is None:
        return 0.0
    return (reviews * rating + PRIOR_REVIEWS * PRIOR_RATING) / (reviews + PRIOR_REVIEWS)


def google_enabled():
    return bool(Config.GOOGLE_PLACES_API_KEY)


def _google_search(query, google_type, bias=None):
    body = {"textQuery": query, "pageSize": 20, "languageCode": "en"}
    if google_type:
        body["includedType"] = google_type
    if bias:
        body["locationBias"] = {"circle": {"center": {"latitude": bias[0], "longitude": bias[1]}, "radius": 30000.0}}
    try:
        res = requests.post(
            GOOGLE_URL,
            json=body,
            headers={
                "X-Goog-Api-Key": Config.GOOGLE_PLACES_API_KEY,
                "X-Goog-FieldMask": GOOGLE_FIELDS,
                "Content-Type": "application/json",
            },
            timeout=15,
        )
    except requests.RequestException as exc:
        raise PlacesError(f"Google Places request failed: {exc}") from exc
    if res.status_code != 200:
        raise PlacesError(f"Google Places returned {res.status_code}: {res.text[:200]}")
    return res.json().get("places", [])


def _from_google(place):
    loc = place.get("location") or {}
    lat, lon = loc.get("latitude"), loc.get("longitude")
    rating = place.get("rating")
    reviews = place.get("userRatingCount") or 0
    hours = (place.get("regularOpeningHours") or {}).get("weekdayDescriptions") or []
    open_now = (place.get("currentOpeningHours") or {}).get("openNow")
    return {
        "id": place.get("id"),
        "name": (place.get("displayName") or {}).get("text", ""),
        "address": place.get("formattedAddress", ""),
        "rating": rating,
        "reviews": reviews,
        "score": round(weighted_rating(rating, reviews), 2),
        "phone": place.get("nationalPhoneNumber") or place.get("internationalPhoneNumber") or "",
        "website": place.get("websiteUri", ""),
        "maps_url": place.get("googleMapsUri") or (maps_link(lat, lon) if lat is not None else ""),
        "directions_url": directions_link(lat, lon) if lat is not None else "",
        "open_now": open_now,
        "hours": hours,
        "emergency": False,
        "why": f"{rating:.1f}★ from {reviews:,} Google reviews" if rating else "",
    }


def _google_recommend(city, kind, center):
    spec = KINDS[kind]
    query = f"{spec['query']} in {city}"

    def load():
        return _google_search(query, spec["google_type"], center)

    raw = _cached(("google", kind, city.lower()), load, ttl=GOOGLE_CACHE_SECONDS)
    results = []
    for place in raw:
        if place.get("businessStatus") in ("CLOSED_PERMANENTLY", "CLOSED_TEMPORARILY"):
            continue
        item = _from_google(place)
        if not item["name"] or (item["reviews"] or 0) < MIN_REVIEWS:
            continue
        results.append(item)
    results.sort(key=lambda r: r["score"], reverse=True)
    return results


def _osm_recommend(kind, center):
    category, words = KINDS[kind]["osm"]
    found = osm.find_nearby(category, center[0], center[1], radius=12000, limit=200)["places"]
    if words:
        found = [
            p for p in found
            if any(w in (p["speciality"] + " " + p["name"]).lower() for w in words)
        ]
    for p in found:
        p.update(rating=None, reviews=0, score=None, website=p.get("website", ""), open_now=None,
                 hours=[p["opening_hours"]] if p.get("opening_hours") else [])
        reasons = []
        if p["emergency"]:
            reasons.append("24x7 emergency")
        if p["speciality"]:
            reasons.append(p["speciality"])
        reasons.append(f"{p['distance_m'] / 1000:.1f} km from city centre")
        p["why"] = " · ".join(reasons)
    # Most useful first: emergency department, reachable by phone, then closest
    found.sort(key=lambda p: (not p["emergency"], not p["phone"], p["distance_m"]))
    return found


def recommend(city, kind="hospital", limit=8):
    """Recommended places of `kind` in `city`.

    Returns {"city": label, "kind": kind, "source": "google"|"openstreetmap",
             "rated": bool, "results": [...]}
    """
    if kind not in KINDS:
        raise ValueError(f"unknown kind {kind}")
    city = (city or "").strip()
    if not city:
        raise ValueError("city is required")

    found = geocode(city)
    if not found:
        return None
    center = (found[0], found[1])
    label = city  # what the user typed reads better than the official full name

    if google_enabled():
        try:
            results = _google_recommend(city, kind, center)
            return {"city": label, "kind": kind, "source": "google", "rated": True, "results": results[:limit]}
        except PlacesError as exc:
            print(f"[recommendations] Google failed, using OpenStreetMap: {exc}")

    results = _osm_recommend(kind, center)
    return {"city": label, "kind": kind, "source": "openstreetmap", "rated": False, "results": results[:limit]}
