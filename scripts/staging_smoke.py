"""Exercise a disposable running Saathi deployment over HTTP.

Only run against a synthetic isolated environment. No production data.
"""
import argparse
import io
import os
import time
import requests
from PIL import Image

BASE = os.environ.get("SMOKE_URL", "http://127.0.0.1:18000").rstrip("/")
PASSWORD = "SyntheticStagePass!2026"


def call(method, path, expected, **kwargs):
    response = requests.request(method, BASE + path, timeout=20, **kwargs)
    if response.status_code != expected:
        raise RuntimeError(f"{method} {path}: expected {expected}, got {response.status_code}")
    return response


def ready():
    for _ in range(60):
        try:
            if requests.get(BASE + "/healthz", timeout=3).status_code == 200:
                return
        except requests.RequestException:
            pass
        time.sleep(2)
    raise RuntimeError("Service did not become healthy")


def auth(role):
    data = call("POST", "/api/v1/auth/login", 200, json={"email": role+"@example.invalid", "password": PASSWORD}).json()
    assert data["role"] == role
    return {"Authorization": "Bearer " + data["access_token"]}


def seed():
    for role in ("senior", "caregiver", "family"):
        call("POST", "/api/v1/auth/register", 201, data={"username": "Staging "+role, "email": role+"@example.invalid", "password": PASSWORD, "role": role})
    h = auth("senior")
    other = auth("caregiver")
    caregiver = call("GET", "/api/v1/user/me", 200, headers=other).json()["id"]
    call("POST", "/api/v1/relationship/invite", 201, headers=h, json={"to_user_id": caregiver, "relation_type": "caregiver"})
    invite = call("GET", "/api/v1/relationship/invitations", 200, headers=other).json()[0]
    call("POST", "/api/v1/relationship/respond/"+str(invite["id"]), 200, headers=other, json={"action": "accept"})
    call("POST", "/api/v1/health-journal", 201, headers=h, json={"kind":"pulse","value":72,"unit":"bpm"})
    call("POST", "/api/v1/prescriptions", 201, headers=h, json={"title":"Synthetic note","text":"Test data, not medication instructions.","reviewed":True})
    img = io.BytesIO()
    Image.new("RGB", (30,30), "blue").save(img, format="PNG")
    photo = call("POST", "/api/v1/user/update", 200, headers=h, files={"profile_picture": ("test.png",img.getvalue(),"image/png")}).json()["profile_pic"]
    assert photo.startswith("/api/v1/media/")
    call("GET", photo, 200)
    call("POST", "/api/v1/emergency/", 200, headers=h, json={})
    receipt = call("GET", "/api/v1/emergency/receipts", 200, headers=other).json()["receipts"][0]
    call("POST", "/api/v1/emergency/receipts/"+str(receipt["id"])+"/acknowledge", 200, headers=other)
    print("Synthetic account, connection, journal, prescription, photo and SOS records created.")


def verify():
    h = auth("senior")
    other = auth("caregiver")
    family = auth("family")
    assert len(call("GET", "/api/v1/health-journal", 200, headers=h).json()["readings"]) == 1
    call("GET", "/api/v1/health-journal", 403, headers=other)
    assert len(call("GET", "/api/v1/prescriptions", 200, headers=h).json()["notes"]) == 1
    profile = call("GET", "/api/v1/user/me", 200, headers=h).json()
    photo = profile["profile_pic"]
    assert photo.startswith("/api/v1/media/")
    call("GET", photo, 200)
    call("GET", "/api/v1/user/seniors/"+str(profile["id"]), 404, headers=family)
    assert call("GET", "/api/v1/emergency/receipts", 200, headers=h).json()["receipts"][0]["acknowledged_at"]
    call("DELETE", "/api/v1/account", 200, headers=h, json={"password":PASSWORD})
    call("GET", photo, 404)
    call("GET", "/api/v1/user/me", 401, headers=h)
    print("Restored synthetic records, private image, acknowledgement and account deletion verified.")


if __name__ == "__main__":
    p = argparse.ArgumentParser()
    p.add_argument("phase", choices=["seed","verify"])
    args = p.parse_args()
    ready()
    call("GET", "/api/v1/app-info", 200)
    call("GET", "/api/v1/unknown-smoke-route", 404)
    (seed if args.phase == "seed" else verify)()
