"""
HU-05: Envío de foto de herida
Criterios:
  - Habilita recepción multimedia cuando el protocolo lo exige
  - Acepta solo JPG/PNG
  - Rechaza archivos inválidos o >10 MB
  - Imagen visible de inmediato en perfil web
"""
import os
import uuid

from flask import Blueprint, current_app, jsonify, request, send_from_directory

from app import db
from app.models import Patient, WoundPhoto

wound_bp = Blueprint("wounds", __name__)

ALLOWED_MIME = {"image/jpeg", "image/jpg", "image/png"}
MAX_SIZE_BYTES = 10 * 1024 * 1024  # 10 MB


def _upload_dir():
    d = os.path.join(current_app.root_path, "static", "uploads", "wounds")
    os.makedirs(d, exist_ok=True)
    return d


@wound_bp.route("/upload", methods=["POST"])
def upload_photo():
    patient_id = request.form.get("patient_id", type=int)
    record_id = request.form.get("record_id", type=int)

    if not patient_id:
        return jsonify({"error": "patient_id requerido."}), 400

    db.get_or_404(Patient, patient_id)

    if "photo" not in request.files:
        return jsonify({"error": "No se encontró el archivo 'photo'."}), 400

    file = request.files["photo"]

    if not file or file.filename == "":
        return jsonify({"error": "Archivo vacío."}), 400

    mime = file.mimetype or ""
    if mime not in ALLOWED_MIME:
        return jsonify({"error": "Solo se aceptan imágenes JPG o PNG."}), 400

    # Check size (read to memory-safe buffer, then seek back)
    file.seek(0, 2)
    size = file.tell()
    file.seek(0)
    if size > MAX_SIZE_BYTES:
        return jsonify({"error": "El archivo supera el límite de 10 MB."}), 400

    ext = "jpg" if "jpeg" in mime or "jpg" in mime else "png"
    unique_name = f"{uuid.uuid4().hex}.{ext}"

    file.save(os.path.join(_upload_dir(), unique_name))

    photo = WoundPhoto(
        patient_id=patient_id,
        record_id=record_id if record_id else None,
        filename=unique_name,
        original_name=file.filename,
        mime_type=mime,
    )
    db.session.add(photo)
    db.session.commit()

    return jsonify(photo.to_dict()), 201


@wound_bp.route("/photo/<filename>", methods=["GET"])
def serve_photo(filename):
    return send_from_directory(_upload_dir(), filename)


@wound_bp.route("/patient/<int:patient_id>", methods=["GET"])
def list_photos(patient_id):
    db.get_or_404(Patient, patient_id)
    photos = (
        WoundPhoto.query
        .filter_by(patient_id=patient_id)
        .order_by(WoundPhoto.uploaded_at.desc())
        .all()
    )
    return jsonify([p.to_dict() for p in photos])
