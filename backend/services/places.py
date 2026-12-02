"""Nearby hospitals, doctors and pharmacies, plus emergency numbers.

Uses free OpenStreetMap services, so no API key is needed:
- Overpass API (places around a point)   https://wiki.openstreetmap.org/wiki/Overpass_API
- Nominatim (city name -> coordinates)    https://operations.osmfoundation.org/policies/nominatim/

Both ask for an identifying User-Agent and light use, so results are cached
and Nominatim calls are limited to about one per second.
"""
import math
import threading
import time

import requests

from backend.config import Config

OVERPASS_URLS = [u.strip() for u in Config.OVERPASS_URLS.split(",") if u.strip()]
NOMINATIM_URL = Config.NOMINATIM_URL
USER_AGENT = Config.MAPS_USER_AGENT

CACHE_SECONDS = 60 * 60
MAX_RADIUS_M = 25000

# What each category means in OpenStreetMap tags
CATEGORIES = {
    "hospital": ['nwr["amenity"="hospital"]', 'nwr["healthcare"="hospital"]'],
    "doctor": [
        'nwr["amenity"="clinic"]',
        'nwr["amenity"="doctors"]',
        'nwr["healthcare"~"^(clinic|doctor|centre)$"]',
    ],
    "pharmacy": ['nwr["amenity"="pharmacy"]', 'nwr["healthcare"="pharmacy"]'],
}

# Emergency numbers. India first because Saathi is built for Indian families.
EMERGENCY_NUMBERS = {
    "IN": [
        {"label": "Ambulance", "number": "108", "note": "Free government ambulance in most states", "primary": True},
        {"label": "Emergency (police, fire, ambulance)", "number": "112", "primary": True},
        {"label": "Elder helpline (Elderline)", "number": "14567", "note": "Help and advice for senior citizens"},
        {"label": "Police", "number": "100"},
        {"label": "Fire", "number": "101"},
        {"label": "Women's helpline", "number": "1091"},
        {"label": "Health helpline", "number": "104"},
    ],
    "US": [
        {"label": "Emergency", "number": "911", "primary": True},
        {"label": "Eldercare Locator", "number": "18006771116"},
    ],
    "GB": [
        {"label": "Emergency", "number": "999", "primary": True},
        {"label": "NHS non-emergency", "number": "111"},
    ],
    "DEFAULT": [
        {"label": "Emergency", "number": "112", "primary": True, "note": "Works in most countries"},
    ],
}

_COUNTRY_ALIASES = {
    "india": "IN", "bharat": "IN", "in": "IN",
    "united states": "US", "usa": "US", "us": "US", "america": "US",
    "united kingdom": "GB", "uk": "GB", "gb": "GB", "england": "GB",
}

_cache = {}
_cache_lock = threading.Lock()
_nominatim_lock = threading.Lock()
_last_nominatim_call = [0.0]


class PlacesError(Exception):
    """The map service could not be reached or returned an error."""


def emergency_numbers(country=None):
    code = _COUNTRY_ALIASES.get((country or "").strip().lower(), (country or "").strip().upper())
    return EMERGENCY_NUMBERS.get(code, EMERGENCY_NUMBERS["DEFAULT"]) if code else EMERGENCY_NUMBERS["IN"]


def distance_m(lat1, lon1, lat2, lon2):
    """Great-circle distance in metres."""
    r = 6371000
    p1, p2 = math.radians(lat1), math.radians(lat2)
    dp = p2 - p1
    dl = math.radians(lon2 - lon1)
    a = math.sin(dp / 2) ** 2 + math.cos(p1) * math.cos(p2) * math.sin(dl / 2) ** 2
    return 2 * r * math.asin(math.sqrt(a))


def maps_link(lat, lon):
    return f"https://www.google.com/maps/search/?api=1&query={lat:.6f},{lon:.6f}"


def directions_link(lat, lon):
    return f"https://www.google.com/maps/dir/?api=1&destination={lat:.6f},{lon:.6f}"


def _cached(key, loader, ttl=CACHE_SECONDS):
    now = time.time()
    with _cache_lock:
        hit = _cache.get(key)
        if hit and now - hit[0] < ttl:
            return hit[1]
    value = loader()
    with _cache_lock:
        _cache[key] = (now, value)
        if len(_cache) > 500:  # keep memory bounded
            for old in sorted(_cache, key=lambda k: _cache[k][0])[:100]:
                _cache.pop(old, None)
    return value


def geocode(query):
    """City/address -> (lat, lon, display_name) using Nominatim, or None."""
    query = (query or "").strip()
    if not query:
        return None

    def load():
        with _nominatim_lock:  # max ~1 request per second (Nominatim policy)
            wait = 1.0 - (time.time() - _last_nominatim_call[0])
            if wait > 0:
                time.sleep(wait)
            _last_nominatim_call[0] = time.time()
            try:
                res = requests.get(
                    NOMINATIM_URL,
                    params={"q": query, "format": "json", "limit": 1},
                    headers={"User-Agent": USER_AGENT},
                    timeout=10,
                )
                res.raise_for_status()
                data = res.json()
            except (requests.RequestException, ValueError) as exc:
                raise PlacesError(f"geocoding failed: {exc}") from exc
        if not data:
            return None
        return float(data[0]["lat"]), float(data[0]["lon"]), data[0].get("display_name", query)

    return _cached(("geo", query.lower()), load)


def _overpass_query(category, lat, lon, radius):
    parts = "".join(f"{sel}(around:{radius},{lat},{lon});" for sel in CATEGORIES[category])
    return f"[out:json][timeout:25];({parts});out center tags 60;"


def _address(tags):
    if tags.get("addr:full"):
        return tags["addr:full"]
    street = " ".join(filter(None, [tags.get("addr:housenumber"), tags.get("addr:street")]))
    parts = [street, tags.get("addr:suburb"), tags.get("addr:city") or tags.get("addr:district"), tags.get("addr:postcode")]
    return ", ".join(p for p in parts if p)


def _phone(tags):
    raw = tags.get("phone") or tags.get("contact:phone") or tags.get("contact:mobile") or ""
    # OSM may hold several numbers separated by ';'
    return raw.split(";")[0].strip()


def _parse(elements, category, lat, lon):
    places = {}
    for el in elements:
        tags = el.get("tags") or {}
        name = tags.get("name") or tags.get("name:en")
        if not name:
            continue
        plat = el.get("lat") or (el.get("center") or {}).get("lat")
        plon = el.get("lon") or (el.get("center") or {}).get("lon")
        if plat is None or plon is None:
            continue
        dist = distance_m(lat, lon, plat, plon)
        key = (name.lower(), round(plat, 3), round(plon, 3))  # same place mapped twice
        if key in places and places[key]["distance_m"] <= dist:
            continue
        places[key] = {
            "id": f"{el.get('type', 'node')}/{el.get('id')}",
            "name": name,
            "category": category,
            "lat": plat,
            "lon": plon,
            "distance_m": round(dist),
            "phone": _phone(tags),
            "address": _address(tags),
            "opening_hours": tags.get("opening_hours", ""),
            "emergency": tags.get("emergency") == "yes",
            "speciality": tags.get("healthcare:speciality", "").replace(";", ", "),
            "website": tags.get("website") or tags.get("contact:website") or "",
            "maps_url": maps_link(plat, plon),
            "directions_url": directions_link(plat, plon),
        }
    # Nearest first; hospitals with an emergency department are marked in the UI
    return sorted(places.values(), key=lambda p: p["distance_m"])


def _fetch_overpass(query):
    last_error = None
    for url in OVERPASS_URLS:
        try:
            res = requests.post(url, data={"data": query}, headers={"User-Agent": USER_AGENT}, timeout=30)
            if res.status_code == 200:
                return res.json().get("elements", [])
            last_error = f"{url} returned {res.status_code}"
        except (requests.RequestException, ValueError) as exc:
            last_error = f"{url}: {exc}"
    raise PlacesError(f"place search failed: {last_error}")


def find_nearby(category, lat, lon, radius=5000, limit=20):
    """Places of `category` near a point, nearest first.

    If nothing is found within `radius`, searches once more at 3x the radius.
    """
    if category not in CATEGORIES:
        raise ValueError(f"unknown category {category}")
    lat, lon = float(lat), float(lon)
    if not (-90 <= lat <= 90 and -180 <= lon <= 180):
        raise ValueError("invalid coordinates")
    radius = max(500, min(int(radius), MAX_RADIUS_M))

    def search(r):
        # Round the point (~1 km) so nearby users share the cache
        key = ("near", category, round(lat, 2), round(lon, 2), r)
        elements = _cached(key, lambda: _fetch_overpass(_overpass_query(category, round(lat, 2), round(lon, 2), r + 1500)))
        places = [p for p in _parse(elements, category, lat, lon) if p["distance_m"] <= r]
        return places

    places = search(radius)
    used_radius = radius
    if not places and radius < MAX_RADIUS_M:
        used_radius = min(radius * 3, MAX_RADIUS_M)
        places = search(used_radius)
    return {"places": places[:limit], "radius_m": used_radius}
