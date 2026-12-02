"""Prescription privacy, human review, and local OCR regression checks."""
from io import BytesIO
from unittest.mock import patch
import pytest
from flask_jwt_extended import create_access_token
from flask_security.utils import hash_password
from backend import create_app
from backend.models import db, User, Role, PrescriptionNote
from backend.routes.prescriptions import extract_text


@pytest.fixture
def accounts():
    app = create_app({"TESTING": True})
    with app.app_context():
        users = []
        for name, role in [("rx_one", "senior"), ("rx_two", "senior"), ("rx_care", "caregiver")]:
            u = User(username=name, email=name + "@example.com", password=hash_password("testpass"),
                     role_id=Role.query.filter_by(name=role).one().id)
            db.session.add(u)
            users.append(u)
        db.session.commit()
        headers = [{"Authorization": "Bearer " + create_access_token(identity=str(u.id))} for u in users]
        ids = [u.id for u in users]
    return app, app.test_client(), headers, ids


def test_notes_private_and_review_required(accounts):
    _, c, (owner, other, caregiver), _ = accounts
    url = "/api/v1/prescriptions"
    payload = {"title": "Visit note", "text": "Follow clinician's written instructions."}
    assert c.post(url, headers=owner, json=payload).status_code == 400
    payload["reviewed"] = True
    res = c.post(url, headers=owner, json=payload)
    assert res.status_code == 201
    note = res.get_json()
    assert c.get(url, headers=other).get_json()["notes"] == []
    assert c.get(url, headers=caregiver).status_code == 403
    assert c.delete(url + "/" + str(note["id"]), headers=other).status_code == 404
    assert c.delete(url + "/" + str(note["id"]), headers=owner).status_code == 204


def test_scan_consent_and_no_automatic_storage(accounts):
    app, c, (owner, _, _), _ = accounts
    url = "/api/v1/prescriptions/scan"
    assert c.post(url, headers=owner, data={}).status_code == 400
    assert c.post(url, headers=owner, data={"consent": "true", "image": (BytesIO(b"bad"), "bad.png")}).status_code == 400
    with patch("backend.routes.prescriptions.extract_text", return_value="Synthetic test note"):
        res = c.post(url, headers=owner, data={"consent": "true", "image": (BytesIO(b"\x89PNG\r\n\x1a\n"), "test.png")})
    assert res.status_code == 200
    assert res.get_json() == {"draft": "Synthetic test note", "review_required": True}
    with app.app_context():
        assert PrescriptionNote.query.count() == 0


def test_account_deletion_removes_private_notes(accounts):
    app, c, (owner, _, _), ids = accounts
    assert c.post("/api/v1/prescriptions", headers=owner, json={"title": "Test", "text": "Synthetic note", "reviewed": True}).status_code == 201
    assert c.delete("/api/v1/account", headers=owner, json={"password": "testpass"}).status_code == 200
    with app.app_context():
        assert PrescriptionNote.query.filter_by(senior_id=ids[0]).count() == 0


def test_real_local_ocr():
    import shutil
    if not shutil.which("tesseract"):
        pytest.skip("Local Tesseract is not installed")
    from PIL import Image, ImageDraw, ImageFont
    image = Image.new("RGB", (900, 180), "white")
    font = ImageFont.truetype("DejaVuSans.ttf", 44)
    ImageDraw.Draw(image).text((30, 50), "Sample medical note", font=font, fill="black")
    data = BytesIO()
    image.save(data, format="PNG")
    assert "sample medical note" in extract_text(data.getvalue()).lower()
