import uuid

import pytest
from flask_jwt_extended import create_access_token
from flask_security.utils import hash_password

from app import create_app
from backend.ai.assistant import respond
from backend.config import Config
from backend.models import Role, User, db
from backend.services import places as places_mod
from backend.services import recommendations as rec
from backend.services.recommendations import recommend, weighted_rating

CITY = (23.7953, 86.4310, "Dhanbad, Jharkhand, India")


def gplace(name, rating, reviews, status="OPERATIONAL", phone="0326 222 0000", **extra):
    return dict({
        "id": name.lower().replace(" ", "-"),
        "displayName": {"text": name},
        "formattedAddress": f"{name} Road, Dhanbad",
        "location": {"latitude": 23.8, "longitude": 86.43},
        "rating": rating,
        "userRatingCount": reviews,
        "nationalPhoneNumber": phone,
        "websiteUri": f"https://{name.lower().replace(' ', '')}.example",
        "googleMapsUri": "https://maps.google.com/?cid=1",
        "businessStatus": status,
        "currentOpeningHours": {"openNow": True},
        "regularOpeningHours": {"weekdayDescriptions": ["Monday: Open 24 hours"]},
    }, **extra)


GOOGLE_RESULTS = {"places": [
    gplace("Tiny Clinic", 5.0, 3),                   # too few reviews: dropped
    gplace("Big Trusted Hospital", 4.6, 2140),
    gplace("New Good Hospital", 4.9, 40),
    gplace("Closed Hospital", 4.8, 900, status="CLOSED_PERMANENTLY"),
    gplace("Average Hospital", 3.9, 5000),
]}


class FakeResponse:
    def __init__(self, status, payload, text=""):
        self.status_code, self._payload, self.text = status, payload, text

    def json(self):
        return self._payload


@pytest.fixture(autouse=True)
def setup(monkeypatch):
    places_mod._cache.clear()
    monkeypatch.setattr(rec, "geocode", lambda q: CITY)


@pytest.fixture
def google(monkeypatch):
    calls = []
    monkeypatch.setattr(Config, "GOOGLE_PLACES_API_KEY", "test-key")

    def fake_post(url, json=None, headers=None, timeout=None, data=None):
        calls.append({"url": url, "json": json, "headers": headers})
        return FakeResponse(200, GOOGLE_RESULTS)

    monkeypatch.setattr(rec.requests, "post", fake_post)
    return calls


@pytest.fixture
def osm(monkeypatch):
    monkeypatch.setattr(Config, "GOOGLE_PLACES_API_KEY", "")

    def fake_find(category, lat, lon, radius=5000, limit=20):
        base = dict(category=category, lat=23.8, lon=86.43, address="", opening_hours="", website="",
                    maps_url="m", directions_url="d")
        return {"radius_m": radius, "places": [
            dict(base, id="1", name="Sharma Clinic", distance_m=900, phone="", emergency=False, speciality="general"),
            dict(base, id="2", name="Heart Care Centre", distance_m=3000, phone="0326 1", emergency=False, speciality="cardiology"),
            dict(base, id="3", name="Eye Hospital", distance_m=500, phone="", emergency=False, speciality="ophthalmology"),
            dict(base, id="4", name="Govt Hospital", distance_m=4000, phone="", emergency=True, speciality=""),
        ]}

    monkeypatch.setattr(rec.osm, "find_nearby", fake_find)


def test_weighted_rating_prefers_many_reviews():
    assert weighted_rating(4.6, 2140) > weighted_rating(4.9, 40) > weighted_rating(3.9, 5000)
    assert weighted_rating(None, 0) == 0


def test_google_ranking_and_contacts(google):
    result = recommend("Dhanbad", "hospital")
    assert result["source"] == "google" and result["rated"] is True
    names = [r["name"] for r in result["results"]]
    assert names == ["Big Trusted Hospital", "New Good Hospital", "Average Hospital"]
    top = result["results"][0]
    assert top["phone"] == "0326 222 0000"
    assert top["website"] == "https://bigtrustedhospital.example"
    assert top["open_now"] is True and top["why"] == "4.6★ from 2,140 Google reviews"

    call = google[0]
    assert call["url"] == "https://places.googleapis.com/v1/places:searchText"
    assert call["headers"]["X-Goog-Api-Key"] == "test-key"
    assert "places.rating" in call["headers"]["X-Goog-FieldMask"]
    assert call["json"]["textQuery"] == "hospitals in Dhanbad"
    assert call["json"]["includedType"] == "hospital"


def test_google_results_cached(google):
    recommend("Dhanbad", "cardiologist")
    recommend("dhanbad", "cardiologist")
    assert len(google) == 1
    recommend("Dhanbad", "eye")
    assert len(google) == 2 and "includedType" not in google[1]["json"]


def test_google_failure_falls_back_to_osm(osm, monkeypatch):
    monkeypatch.setattr(Config, "GOOGLE_PLACES_API_KEY", "bad-key")
    monkeypatch.setattr(rec.requests, "post", lambda *a, **k: FakeResponse(403, {}, "API key not valid"))
    result = recommend("Dhanbad", "hospital")
    assert result["source"] == "openstreetmap" and result["rated"] is False


def test_osm_speciality_filter_and_order(osm):
    cardio = recommend("Dhanbad", "cardiologist")
    assert [r["name"] for r in cardio["results"]] == ["Heart Care Centre"]
    allp = recommend("Dhanbad", "hospital")["results"]
    assert allp[0]["name"] == "Govt Hospital"  # 24x7 emergency first
    assert allp[1]["name"] == "Heart Care Centre"  # then reachable by phone
    assert "24x7 emergency" in allp[0]["why"]


def test_unknown_city(monkeypatch, osm):
    monkeypatch.setattr(rec, "geocode", lambda q: None)
    assert recommend("Xyzzy", "hospital") is None


# --------------------------------------------------------------- API + assistant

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


def make_user(**extra):
    tag = uuid.uuid4().hex[:10]
    user = User(username=f"s_{tag}", email=f"s_{tag}@example.com", password=hash_password("x"),
                role_id=Role.query.filter_by(name="senior").first().id, **extra)
    db.session.add(user)
    db.session.commit()
    return user


def test_api(app, google):
    with app.app_context():
        with_city = create_access_token(identity=str(make_user(city="Dhanbad", country="India").id))
        no_city = create_access_token(identity=str(make_user().id))
    client = app.test_client()
    h = lambda t: {"Authorization": f"Bearer {t}"}
    res = client.get("/api/v1/nearby/recommendations?kind=hospital", headers=h(with_city))
    assert res.status_code == 200 and res.get_json()["results"][0]["name"] == "Big Trusted Hospital"
    assert google[0]["json"]["textQuery"] == "hospitals in Dhanbad, India"
    assert client.get("/api/v1/nearby/recommendations", headers=h(no_city)).status_code == 400
    assert client.get("/api/v1/nearby/recommendations?city=Ranchi", headers=h(no_city)).status_code == 200
    assert client.get("/api/v1/nearby/recommendations?kind=casino&city=x", headers=h(no_city)).status_code == 400
    kinds = client.get("/api/v1/nearby/recommendation-kinds", headers=h(no_city)).get_json()
    assert kinds["rated"] is True and {"key": "cardiologist", "label": "Heart (cardiologist)"} in kinds["kinds"]


def test_assistant_recommends(app, google):
    with app.app_context():
        senior = make_user(city="Dhanbad")
        reply = respond(senior, "Which is the best hospital in my city?")
        assert reply.startswith("Top rated for hospitals in Dhanbad")
        assert "Big Trusted Hospital, rated 4.6 by 2,140 people, phone 0326 222 0000" in reply
        reply = respond(senior, "best cardiologist in Ranchi")
        assert "in Ranchi" in reply
        assert google[-1]["json"]["textQuery"] == "cardiologist in Ranchi"
