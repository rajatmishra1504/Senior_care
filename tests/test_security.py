import pytest

from app import create_app


@pytest.fixture(scope="module")
def app():
    app = create_app()
    app.config["TESTING"] = True
    return app


def test_login_rate_limited_per_account(app):
    c = app.test_client()
    codes = [c.post("/api/v1/auth/login", json={"email": "nobody@example.com", "password": "bad"}).status_code for _ in range(6)]
    assert codes[:5] == [401] * 5
    assert codes[5] == 429
    # A different account from the same IP is still allowed (until the per-IP limit)
    assert c.post("/api/v1/auth/login", json={"email": "other@example.com", "password": "bad"}).status_code == 401


def test_security_headers_and_health(app):
    c = app.test_client()
    res = c.get("/healthz")
    assert res.status_code == 200 and res.get_json()["status"] == "ok"
    assert res.headers["X-Content-Type-Options"] == "nosniff"
    assert res.headers["X-Frame-Options"] == "SAMEORIGIN"
    assert "geolocation=(self)" in res.headers["Permissions-Policy"]
    api = c.get("/api/v1/app-info")
    assert api.headers["Cache-Control"] == "no-store"


def test_unknown_api_is_json_404(app):
    res = app.test_client().get("/api/v1/does-not-exist")
    assert res.status_code == 404 and res.get_json() == {"error": "Not found"}


def test_upload_too_large(app):
    import io

    res = app.test_client().post("/api/v1/auth/register", content_type="multipart/form-data",
                                 data={"profile_picture": (io.BytesIO(b"x" * (17 * 1024 * 1024)), "big.jpg")})
    assert res.status_code == 413
