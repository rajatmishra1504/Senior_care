"""One-shot smoke test of the public *staging* host with random synthetic users.

Never point this at production. Delete only the accounts created by this run.
"""
import secrets
import uuid
import staging_smoke as smoke

EXPECTED = "https://saathi-web-staging.up.railway.app"

def main():
    smoke.BASE = EXPECTED
    smoke.PASSWORD = secrets.token_urlsafe(24)
    run = uuid.uuid4().hex[:12]
    roles = ("senior", "caregiver", "family")
    created = []
    info = smoke.call("GET", "/api/v1/app-info", 200).json()
    assert "staging" in info["operator_name"].lower(), "Not a staging operator"
    def email(role):
        return f"smoke-{run}-{role}@example.invalid"
    def auth(role):
        result = smoke.call("POST", "/api/v1/auth/login", 200,
            json={"email": email(role), "password": smoke.PASSWORD}).json()
        assert result["role"] == role
        return {"Authorization": "Bearer " + result["access_token"]}
    def register(role):
        smoke.call("POST", "/api/v1/auth/register", 201, data={
            "username": f"Smoke {run} {role}", "email": email(role),
            "password": smoke.PASSWORD, "role": role})
        created.append(role)
    try:
        for role in roles:
            register(role)
        senior, caregiver, outsider = [auth(role) for role in roles]
        cid = smoke.call("GET", "/api/v1/user/me", 200, headers=caregiver).json()["id"]
        sid = smoke.call("GET", "/api/v1/user/me", 200, headers=senior).json()["id"]
        smoke.call("POST", "/api/v1/relationship/invite", 201, headers=senior,
                   json={"to_user_id": cid, "relation_type": "caregiver"})
        invite = smoke.call("GET", "/api/v1/relationship/invitations", 200, headers=caregiver).json()[0]
        smoke.call("POST", f"/api/v1/relationship/respond/{invite['id']}", 200,
                   headers=caregiver, json={"action": "accept"})
        smoke.call("GET", f"/api/v1/user/seniors/{sid}", 404, headers=outsider)
        smoke.call("POST", "/api/v1/health-journal", 201, headers=senior,
                   json={"kind": "pulse", "value": 72, "unit": "bpm"})
        assert len(smoke.call("GET", "/api/v1/health-journal", 200, headers=senior).json()["readings"]) == 1
        smoke.call("GET", "/api/v1/health-journal", 403, headers=caregiver)
        smoke.call("POST", "/api/v1/prescriptions", 201, headers=senior,
                   json={"title": "Synthetic test note", "text": "No clinical instructions.", "reviewed": True})
        assert len(smoke.call("GET", "/api/v1/prescriptions", 200, headers=senior).json()["notes"]) == 1
        img = smoke.io.BytesIO()
        smoke.Image.new("RGB", (30, 30), "blue").save(img, format="PNG")
        photo = smoke.call("POST", "/api/v1/user/update", 200, headers=senior,
                           files={"profile_picture": ("test.png", img.getvalue(), "image/png")}).json()["profile_pic"]
        assert photo.startswith("/api/v1/media/")
        smoke.call("GET", photo, 200)
        smoke.call("POST", "/api/v1/emergency/", 200, headers=senior, json={})
        receipt = smoke.call("GET", "/api/v1/emergency/receipts", 200, headers=caregiver).json()["receipts"][0]
        smoke.call("POST", f"/api/v1/emergency/receipts/{receipt['id']}/acknowledge", 200, headers=caregiver)
        assert smoke.call("GET", "/api/v1/emergency/receipts", 200, headers=senior).json()["receipts"][0]["acknowledged_at"]
        smoke.call("DELETE", "/api/v1/account", 200, headers=senior, json={"password": smoke.PASSWORD})
        created.remove("senior")
        smoke.call("GET", photo, 404)
        smoke.call("GET", "/api/v1/user/me", 401, headers=senior)
        print("Hosted staging: registration, connection, journal, prescription, photo, SOS acknowledgement and deletion passed.")
    finally:
        failed = []
        for role in reversed(created):
            try:
                smoke.call("DELETE", "/api/v1/account", 200, headers=auth(role), json={"password": smoke.PASSWORD})
            except Exception:
                failed.append(role)
        if failed:
            raise RuntimeError(f"Cleanup failed for synthetic run {run}: {', '.join(failed)}")
        print("All synthetic accounts created by this run were deleted.")

if __name__ == "__main__":
    main()
