"""Private, human-reviewed prescription notes and optional local OCR.

OCR extracts text only. Never infer medicines, doses, timings, or prescriptions
from a scan and never create reminders automatically.
"""
import os
import shutil
import subprocess
import tempfile

from flask import Blueprint, jsonify, request
from flask_jwt_extended import get_jwt_identity, jwt_required

from backend.models import PrescriptionNote, User, db
from backend.security import rate_limit

prescriptions_bp = Blueprint("prescriptions", __name__, url_prefix="/api/v1/prescriptions")
MAX_IMAGE = 5 * 1024 * 1024
MAX_TEXT = 12000


def _senior():
    user = db.session.get(User, int(get_jwt_identity()))
    return user if user and user.role.name == "senior" and not user.flagged else None


def extract_text(image):
    """Run local Tesseract on a temporary image. No external OCR provider."""
    binary = shutil.which("tesseract")
    if not binary:
        raise RuntimeError("OCR unavailable")
    from PIL import Image
    from io import BytesIO
    try:
        source = Image.open(BytesIO(image))
    except Image.DecompressionBombError as exc:
        raise ValueError("Image too large") from exc
    with source:
        if source.format not in ("JPEG", "PNG") or source.width * source.height > 16_000_000:
            raise ValueError("Unsupported image or image too large")
        # Decode and re-encode rather than handing untrusted file bytes to OCR.
        source.load()
        with tempfile.TemporaryDirectory(prefix="saathi-ocr-") as folder:
            filename = os.path.join(folder, "prescription.png")
            source.convert("RGB").save(filename, format="PNG")
            result = subprocess.run(
                [binary, filename, "stdout", "-l", "eng+hin", "--psm", "6"],
                capture_output=True, text=True, timeout=20, check=True,
            )
    return result.stdout.strip()[:MAX_TEXT]


@prescriptions_bp.route("/scan", methods=["POST"])
@jwt_required()
@rate_limit(5, 300)
def scan():
    if not _senior():
        return jsonify({"error": "Senior accounts only"}), 403
    if request.form.get("consent") != "true":
        return jsonify({"error": "Confirm that you want to process the image"}), 400
    photo = request.files.get("image")
    if not photo:
        return jsonify({"error": "Choose a JPEG or PNG image"}), 400
    image = photo.stream.read(MAX_IMAGE + 1)
    if len(image) > MAX_IMAGE:
        return jsonify({"error": "Image must be 5 MB or smaller"}), 413
    if not (image.startswith(b"\xff\xd8\xff") or image.startswith(b"\x89PNG\r\n\x1a\n")):
        return jsonify({"error": "Choose a valid JPEG or PNG image"}), 400
    try:
        text = extract_text(image)
    except (ValueError, OSError):
        return jsonify({"error": "Could not read that image. Try a clear JPEG or PNG."}), 400
    except (RuntimeError, subprocess.SubprocessError):
        return jsonify({"error": "Scanning is unavailable. You can enter notes manually."}), 503
    if not text:
        return jsonify({"error": "No text found. Try a clearer photo or enter notes manually."}), 422
    return jsonify({"draft": text, "review_required": True})


@prescriptions_bp.route("", methods=["GET"])
@jwt_required()
def list_notes():
    user = _senior()
    if not user:
        return jsonify({"error": "Senior accounts only"}), 403
    try:
        before = int(request.args.get("before", 0))
    except ValueError:
        return jsonify({"error": "Invalid history cursor"}), 400
    if before < 0:
        return jsonify({"error": "Invalid history cursor"}), 400
    query = PrescriptionNote.query.filter_by(senior_id=user.id)
    if before:
        query = query.filter(PrescriptionNote.id < before)
    rows = query.order_by(PrescriptionNote.id.desc()).limit(21).all()
    return jsonify({"notes": [row.as_dict() for row in rows[:20]],
                    "next_before": rows[19].id if len(rows) > 20 else None})


@prescriptions_bp.route("", methods=["POST"])
@jwt_required()
def save_note():
    user = _senior()
    if not user:
        return jsonify({"error": "Senior accounts only"}), 403
    data = request.get_json(silent=True)
    if not isinstance(data, dict) or data.get("reviewed") is not True:
        return jsonify({"error": "Review the note against the original prescription first"}), 400
    title, text = data.get("title"), data.get("text")
    if not isinstance(title, str) or not 1 <= len(title.strip()) <= 120:
        return jsonify({"error": "Enter a title of up to 120 characters"}), 400
    if not isinstance(text, str) or not 1 <= len(text.strip()) <= MAX_TEXT:
        return jsonify({"error": "Enter a note of up to 12,000 characters"}), 400
    note = PrescriptionNote(senior_id=user.id, title=title.strip(), text=text.strip())
    db.session.add(note)
    db.session.commit()
    return jsonify(note.as_dict()), 201


@prescriptions_bp.route("/<int:note_id>", methods=["DELETE"])
@jwt_required()
def delete_note(note_id):
    user = _senior()
    if not user:
        return jsonify({"error": "Senior accounts only"}), 403
    note = PrescriptionNote.query.filter_by(id=note_id, senior_id=user.id).first()
    if not note:
        return jsonify({"error": "Not found"}), 404
    db.session.delete(note)
    db.session.commit()
    return "", 204
