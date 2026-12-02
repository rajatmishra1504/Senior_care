"""Private profile upload regression tests using generated images only."""
from io import BytesIO
from pathlib import Path

from PIL import Image
from flask_jwt_extended import create_access_token
from flask_security.utils import hash_password
from backend import create_app
from backend.models import db, User, Role


def test_profile_upload_is_private_validated_and_deleted(tmp_path):
    app = create_app({"TESTING": True, "PRIVATE_MEDIA_DIR": str(tmp_path)})
    with app.app_context():
        role = Role.query.filter_by(name="senior").one()
        user = User(username="Media Test", email="media@example.com", password=hash_password("testpass"), role_id=role.id)
        db.session.add(user)
        db.session.commit()
        headers = {"Authorization": "Bearer " + create_access_token(identity=str(user.id))}
        uid = user.id
    c = app.test_client()
    res = c.post("/api/v1/user/update", headers=headers,
                 data={"profile_picture": (BytesIO(b"not an image"), "bad.jpg")})
    assert res.status_code == 400
    image = BytesIO()
    Image.new("RGB", (40, 40), "blue").save(image, format="PNG")
    image.seek(0)
    res = c.post("/api/v1/user/update", headers=headers,
                 data={"profile_picture": (image, "test.png")})
    assert res.status_code == 200
    signed = res.get_json()["profile_pic"]
    assert signed.startswith("/api/v1/media/")
    with app.app_context():
        stored = db.session.get(User, uid).profile_pic
    assert stored.startswith("/private-media/")
    assert c.get(stored).status_code == 404
    assert c.get("/static/uploads/" + stored.rsplit("/", 1)[-1]).status_code == 404
    assert c.get(signed + "tampered").status_code == 404
    assert c.get(signed).status_code == 200
    assert "no-store" in c.get(signed).headers["Cache-Control"]
    assert len(list(tmp_path.glob("*.jpg"))) == 1
    assert c.delete("/api/v1/account", headers=headers, json={"password": "testpass"}).status_code == 200
    assert not list(tmp_path.glob("*.jpg"))
    assert c.get(signed).status_code == 404


def test_medicine_image_upload_and_owner_access(tmp_path):
    from backend.models import MedicineManager, senior_association
    app = create_app({"TESTING": True, "PRIVATE_MEDIA_DIR": str(tmp_path)})
    with app.app_context():
        users = []
        for username, role in [("med_senior", "senior"), ("med_caregiver", "caregiver"), ("med_other", "senior")]:
            u = User(username=username, email=username+"@example.com", password=hash_password("testpass"), role_id=Role.query.filter_by(name=role).one().id)
            users.append(u)
        db.session.add_all(users)
        db.session.flush()
        db.session.execute(senior_association.insert().values(senior_id=users[0].id, related_id=users[1].id, relation_type="caregiver"))
        db.session.commit()
        ids = [u.id for u in users]
        h = [{"Authorization": "Bearer "+create_access_token(identity=str(u.id))} for u in users]
    image = BytesIO()
    Image.new("RGB", (40, 40), "white").save(image, format="PNG")
    image.seek(0)
    c = app.test_client()
    res = c.post("/api/v1/medicines/add", headers=h[1], data={"senior_id": str(ids[0]), "name": "Sample medication", "no_of_days": "5", "medicine_image": (image, "label.png")})
    assert res.status_code == 201
    mid = res.get_json()["medicine_id"]
    response = c.get("/api/v1/medicines/", headers=h[0]).get_json()
    signed = response["medicines"][0]["image"]
    assert signed.startswith("/api/v1/media/")
    assert c.get(signed).status_code == 200
    assert c.get("/api/v1/medicines/", headers=h[2]).get_json()["medicines"] == []
    assert c.delete("/api/v1/medicines/remove/"+str(mid), headers=h[0]).status_code == 200
    assert c.get(signed).status_code == 404
    assert not list(tmp_path.glob("*.jpg"))
