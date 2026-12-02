"""Private profile media with expiring capability URLs.

The stored path is not a public URL. Only existing API responses that already
disclose the avatar receive a short-lived URL. A copied URL grants access
until expiry; this is not an authenticated medical-document vault.
"""
import posixpath
import re
import uuid
from io import BytesIO
from pathlib import Path

from flask import current_app, request, abort, send_from_directory, url_for
from itsdangerous import URLSafeTimedSerializer, BadSignature
from PIL import Image, ImageOps

PREFIX = "/private-media/"
LEGACY_PREFIX = "/static/uploads/"
NAME = re.compile(r"^[0-9a-f]{32}\.jpg$")
MAX_BYTES = 5 * 1024 * 1024
TTL = 900


def media_dir():
    return Path(current_app.config.get("PRIVATE_MEDIA_DIR") or (Path(current_app.instance_path) / "private-media")).resolve()


def save_profile_image(file):
    raw = file.stream.read(MAX_BYTES + 1)
    if len(raw) > MAX_BYTES:
        raise ValueError("Profile image must be 5 MB or smaller.")
    try:
        with Image.open(BytesIO(raw)) as im:
            if im.format not in ("JPEG", "PNG", "GIF") or im.width * im.height > 16_000_000:
                raise ValueError("Choose a JPEG, PNG or GIF image of at most 16 megapixels.")
            im.load()
            image = ImageOps.exif_transpose(im).convert("RGB")
            image.thumbnail((800, 800))
            # A fresh image avoids copying EXIF, ICC and other source metadata.
            clean = Image.new("RGB", image.size)
            clean.paste(image)
            directory = media_dir()
            directory.mkdir(parents=True, exist_ok=True)
            name = uuid.uuid4().hex + ".jpg"
            destination = directory / name
            try:
                with destination.open("xb") as output:
                    clean.save(output, format="JPEG", quality=85)
            except Exception:
                destination.unlink(missing_ok=True)
                raise
    except (Image.DecompressionBombError, OSError) as exc:
        raise ValueError("Could not read or store that image. Try a valid photo.") from exc
    return PREFIX + name


def delete_profile_image(path):
    if not isinstance(path, str) or not path.startswith(PREFIX):
        return
    name = path[len(PREFIX):]
    if NAME.fullmatch(name):
        try:
            (media_dir() / name).unlink(missing_ok=True)
        except OSError:
            current_app.logger.warning("Could not remove private profile image")


def _serializer():
    return URLSafeTimedSerializer(current_app.config["SECRET_KEY"], salt="saathi-profile-media-v1")


def _public_value(value, field=None):
    if isinstance(value, dict):
        return {key: _public_value(item, key) for key, item in value.items()}
    if isinstance(value, list):
        return [_public_value(item, field) for item in value]
    if field in ("profile_pic", "image") and isinstance(value, str) and value.startswith(PREFIX):
        name = value[len(PREFIX):]
        if NAME.fullmatch(name):
            return url_for("private_profile_media", token=_serializer().dumps(name))
        return "/static/profile-placeholder.png"
    if field in ("profile_pic", "image") and isinstance(value, str) and value.startswith(LEGACY_PREFIX):
        return "/static/medicine-placeholder.png" if field == "image" else "/static/profile-placeholder.png"
    return value


def init_media(app):
    @app.before_request
    def deny_public_uploads():
        path = posixpath.normpath(request.path)
        if path.startswith(LEGACY_PREFIX) or path.startswith(PREFIX):
            abort(404)

    @app.get("/api/v1/media/<token>")
    def private_profile_media(token):
        try:
            name = _serializer().loads(token, max_age=TTL)
        except BadSignature:
            abort(404)
        if not isinstance(name, str) or not NAME.fullmatch(name):
            abort(404)
        response = send_from_directory(media_dir(), name, mimetype="image/jpeg", conditional=False)
        response.headers["Cache-Control"] = "private, no-store"
        response.headers["Referrer-Policy"] = "no-referrer"
        return response

    @app.after_request
    def sign_media_urls(response):
        if request.path.startswith("/api/") and response.is_json:
            data = response.get_json(silent=True)
            if data is not None:
                new = _public_value(data)
                if new != data:
                    response.set_data(current_app.json.dumps(new))
        return response
