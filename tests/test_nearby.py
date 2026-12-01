import uuid

import pytest
from flask_jwt_extended import create_access_token
from flask_security.utils import hash_password

from app import create_app
from backend.ai.assistant import respond
from backend.models import Message, Role, User, db, senior_association
from backend.services import places as places_mod
from backend.services.places import distance_m, emergency_numbers, find_nearby

HOME = (23.7957, 86.4304)  # Dhanbad

OVERPASS_HOSPITALS = {
    "elements": [
        {"type": "node", "id": 1, "lat": 23.7990, "lon": 86.4310,
         "tags": {"amenity": "hospital", "name": "City Hospital", "phone": "+91 326 222 0000;+91 326 222 0001",
                  "addr:street": "Bank More Road", "addr:city": "Dhanbad", "opening_hours": "24/7"}},
        {"type": "way", "id": 2, "center": {"lat": 23.8100, "lon": 86.4400},
         "tags": {"amenity": "hospital", "name": "Central Hospital", "emergency": "yes"}},
        {"type": "node", "id": 3, "lat": 23.7960, "lon": 86.4305, "tags": {"amenity": "hospital"}},  # no name
        {"type": "node", "id": 4, "lat": 23.7991, "lon": 86.4311,  # duplicate of City Hospital
         "tags": {"healthcare": "hospital", "name": "City Hospital"}},
        {"type": "node", "id": 5, "lat": 24.2000, "lon": 86.9000, "tags": {"amenity": "hospital", "name": "Far Away"}},
    ]
}


class FakeResponse:
    def __init__(self, status, payload):
        self.status_code, self._payload = status, payload

    def json(self):
        return self._payload


@pytest.fixture(autouse=True)
def clear_cache():
    places_mod._cache.clear()


@pytest.fixture
def overpass(monkeypatch):
    calls = []

    def fake_post(url, data=None, headers=None, timeout=None):
        calls.append((url, data["data"], headers))
        return FakeResponse(200, OVERPASS_HOSPITALS)

    monkeypatch.setattr(places_mod.requests, "post", fake_post)
    return calls


def test_distance():
    assert round(distance_m(23.7957, 86.4304, 23.7990, 86.4310)) in range(360, 380)


def test_emergency_numbers():
    assert emergency_numbers("India")[0]["number"] == "108"
    assert emergency_numbers(None)[0]["number"] == "108"
    assert emergency_numbers("USA")[0]["number"] == "911"
    assert emergency_numbers("Germany")[0]["number"] == "112"


def test_find_hospitals(overpass):
    result = find_nearby("hospital", *HOME, radius=5000)
    names = [p["name"] for p in result["places"]]
    assert names == ["City Hospital", "Central Hospital"]  # unnamed, duplicate and far ones dropped
    city = result["places"][0]
    assert city["phone"] == "+91 326 222 0000"
    assert city["address"] == "Bank More Road, Dhanbad"
    assert city["directions_url"].startswith("https://www.google.com/maps/dir/?api=1&destination=23.799")
    assert result["places"][1]["emergency"] is True
    url, query, headers = overpass[0]
    assert 'nwr["amenity"="hospital"]' in query and "around:" in query
    assert headers["User-Agent"]


def test_results_are_cached(overpass):
    find_nearby("hospital", *HOME)
    find_nearby("hospital", HOME[0] + 0.001, HOME[1])  # same ~1 km cell
    assert len(overpass) == 1


def test_falls_back_to_second_server(monkeypatch):
    urls = []

    def fake_post(url, data=None, headers=None, timeout=None):
        urls.append(url)
        if len(urls) == 1:
            return FakeResponse(429, {})
        return FakeResponse(200, OVERPASS_HOSPITALS)

    monkeypatch.setattr(places_mod, "OVERPASS_URLS", ["https://a.example/api", "https://b.example/api"])
    monkeypatch.setattr(places_mod.requests, "post", fake_post)
    assert find_nearby("hospital", *HOME)["places"]
    assert urls == ["https://a.example/api", "https://b.example/api"]


def test_rejects_bad_input():
    with pytest.raises(ValueError):
        find_nearby("casino", *HOME)
    with pytest.raises(ValueError):
        find_nearby("hospital", 123, 0)


# ------------------------------------------------------------------- API

@pytest.fixture(scope="module")
def app():
    app = create_app()
    app.config["TESTING"] = True
    with app.app_context():
        for name in ["senior", "caregiver", "family"]:
            if not Role.query.filter_by(name=name).first():
                db.session.add(Role(name=name))
        db.session.commit()
    return app


def make_user(role, **extra):
    tag = uuid.uuid4().hex[:10]
    user = User(username=f"{role}_{tag}", email=f"{role}_{tag}@example.com", password=hash_password("x"),
                role_id=Role.query.filter_by(name=role).first().id, **extra)
    db.session.add(user)
    db.session.commit()
    return user


def test_places_api_with_gps(app, overpass):
    with app.app_context():
        token = create_access_token(identity=str(make_user("senior").id))
    res = app.test_client().get(f"/api/v1/nearby/places?type=hospital&lat={HOME[0]}&lon={HOME[1]}",
                                headers={"Authorization": f"Bearer {token}"})
    assert res.status_code == 200
    data = res.get_json()
    assert data["origin"]["source"] == "gps" and data["places"][0]["name"] == "City Hospital"


def test_places_api_uses_profile_city(app, overpass, monkeypatch):
    monkeypatch.setattr("backend.routes.nearby.geocode", lambda q: (HOME[0], HOME[1], f"{q} (geocoded)"))
    with app.app_context():
        token = create_access_token(identity=str(make_user("senior", city="Dhanbad", state="Jharkhand", country="India").id))
        no_city = create_access_token(identity=str(make_user("senior").id))
    client = app.test_client()
    res = client.get("/api/v1/nearby/places?type=hospital", headers={"Authorization": f"Bearer {token}"})
    assert res.status_code == 200
    assert res.get_json()["origin"]["label"] == "Dhanbad, Jharkhand, India (geocoded)"
    res = client.get("/api/v1/nearby/places?type=hospital", headers={"Authorization": f"Bearer {no_city}"})
    assert res.status_code == 400 and res.get_json()["error"] == "location_needed"


def test_places_api_service_down(app, monkeypatch):
    def down(*a, **k):
        raise places_mod.requests.ConnectionError("down")

    monkeypatch.setattr(places_mod.requests, "post", down)
    with app.app_context():
        token = create_access_token(identity=str(make_user("senior").id))
    res = app.test_client().get(f"/api/v1/nearby/places?type=pharmacy&lat={HOME[0]}&lon={HOME[1]}",
                                headers={"Authorization": f"Bearer {token}"})
    assert res.status_code == 503


def test_emergency_shares_location(app):
    with app.app_context():
        senior = make_user("senior")
        family = make_user("family")
        db.session.execute(senior_association.insert().values(senior_id=senior.id, related_id=family.id, relation_type="family"))
        db.session.commit()
        token = create_access_token(identity=str(senior.id))
        family_id = family.id
    res = app.test_client().post("/api/v1/emergency/", json={"location": {"lat": HOME[0], "lon": HOME[1], "accuracy": 12.4}},
                                 headers={"Authorization": f"Bearer {token}"})
    assert res.status_code == 200 and res.get_json()["location_shared"] is True
    with app.app_context():
        msg = Message.query.filter_by(receiver_id=family_id).one()
        assert "google.com/maps/search/?api=1&query=23.795700,86.430400" in msg.content


def test_assistant_finds_hospital(app, overpass, monkeypatch):
    monkeypatch.setattr(places_mod, "geocode", lambda q: (HOME[0], HOME[1], q))
    with app.app_context():
        senior = make_user("senior", city="Dhanbad", country="India")
        reply = respond(senior, "where is the nearest hospital?")
        assert "City Hospital, 0.4 km away, phone +91 326 222 0000" in reply
        reply = respond(senior, "ambulance ka number batao")
        assert "108" in reply
        reply = respond(make_user("senior"), "pharmacy near me")
        assert "add your city" in reply
