import re
from datetime import datetime

from flask import Blueprint, jsonify, request

from app import db
from app.models import Patient, ProtocolQuestion

patients_bp = Blueprint("patients_admin", __name__)


# ---------------------------------------------------------------------------
# GET /api/patients/protocols
# Devuelve los tipos de cirugía únicos registrados en ProtocolQuestion.
# Usado por el formulario de alta para poblar el menú desplegable (HU-13/14).
# ---------------------------------------------------------------------------
@patients_bp.route("/protocols", methods=["GET"])
def get_protocols():
    rows = (
        db.session.query(ProtocolQuestion.surgery_type)
        .distinct()
        .order_by(ProtocolQuestion.surgery_type)
        .all()
    )
    return jsonify({"protocols": [r.surgery_type for r in rows]})


# ---------------------------------------------------------------------------
# GET /api/patients/protocols/<surgery_type>/questions
# HU-13: Devuelve las preguntas de un protocolo específico ordenadas.
# Usado por la vista de gestión de protocolos del administrador clínico.
# ---------------------------------------------------------------------------
@patients_bp.route("/protocols/<string:surgery_type>/questions", methods=["GET"])
def get_protocol_questions(surgery_type):
    questions = (
        ProtocolQuestion.query
        .filter_by(surgery_type=surgery_type)
        .order_by(ProtocolQuestion.order)
        .all()
    )
    if not questions:
        return jsonify({"error": f"No se encontraron preguntas para el protocolo '{surgery_type}'."}), 404
    return jsonify({
        "surgery_type": surgery_type,
        "questions": [q.to_dict() for q in questions],
    })


# ---------------------------------------------------------------------------
# GET /api/patients/protocols/summary
# HU-13: Resumen de protocolos: nombre, cantidad de preguntas y pacientes asignados.
# ---------------------------------------------------------------------------
@patients_bp.route("/protocols/summary", methods=["GET"])
def get_protocols_summary():
    rows = (
        db.session.query(ProtocolQuestion.surgery_type)
        .distinct()
        .order_by(ProtocolQuestion.surgery_type)
        .all()
    )
    summary = []
    for (surgery_type,) in rows:
        q_count = ProtocolQuestion.query.filter_by(surgery_type=surgery_type).count()
        p_count = Patient.query.filter_by(surgery_type=surgery_type).filter(
            Patient.status != "discharged"
        ).count()
        summary.append({
            "surgery_type":   surgery_type,
            "question_count": q_count,
            "patient_count":  p_count,
        })
    return jsonify({"protocols": summary})


# ---------------------------------------------------------------------------
# POST /api/patients/
# Registra un nuevo paciente en el sistema de alta médica (HU-14).
#
# Criterios de aceptación validados aquí:
#   1. Nombre, Documento, Teléfono, Protocolo y Fecha son obligatorios.
#   2. El teléfono debe incluir indicativo de país (ej. +573001234567).
#   3. Se bloquea la creación si el documento ya pertenece a un paciente activo.
# ---------------------------------------------------------------------------
@patients_bp.route("/", methods=["POST"])
def register_patient():
    data = request.get_json() or {}

    # ── 1. Extraer y limpiar campos ──────────────────────────────────────────
    document_number = str(data.get("document_number", "")).strip()
    name            = str(data.get("name", "")).strip()
    phone           = str(data.get("phone", "")).strip()
    surgery_type    = str(data.get("surgery_type", "")).strip()
    surgery_date_str = str(data.get("surgery_date", "")).strip()
    questionnaire_time = str(data.get("daily_questionnaire_time", "09:00")).strip()

    # ── 2. Validación de presencia ───────────────────────────────────────────
    missing = [
        field for field, value in {
            "document_number": document_number,
            "name": name,
            "phone": phone,
            "surgery_type": surgery_type,
            "surgery_date": surgery_date_str,
        }.items()
        if not value
    ]
    if missing:
        return jsonify({
            "error": "Todos los campos son obligatorios.",
            "missing_fields": missing,
        }), 400

    # ── 3. Validación de formato de teléfono ─────────────────────────────────
    # Acepta: indicativo (1-4 dígitos) + número (7-14 dígitos), sin espacios.
    # Ejemplos válidos: +573001234567  +1415555012  +34612345678
    phone_pattern = r"^\+\d{1,4}\d{7,14}$"
    if not re.match(phone_pattern, phone):
        return jsonify({
            "error": (
                "El teléfono debe incluir el indicativo de país sin espacios "
                "(ej: +573001234567)."
            )
        }), 400

    # ── 4. Validación de protocolo registrado ────────────────────────────────
    protocol_exists = ProtocolQuestion.query.filter_by(
        surgery_type=surgery_type
    ).first()
    if not protocol_exists:
        return jsonify({
            "error": f"El protocolo '{surgery_type}' no existe en el sistema."
        }), 400

    # ── 5. Bloqueo por documento duplicado activo ────────────────────────────
    # Se permite re-registrar solo si el paciente anterior fue dado de alta
    # definitiva (status == "discharged"). Cualquier otro estado bloquea.
    existing = Patient.query.filter_by(document_number=document_number).first()
    if existing and existing.status != "discharged":
        return jsonify({
            "error": (
                "El documento ingresado ya pertenece a un paciente activo en "
                "el sistema."
            )
        }), 409

    # ── 6. Parseo de fecha ───────────────────────────────────────────────────
    try:
        surgery_date = datetime.strptime(surgery_date_str, "%Y-%m-%d").date()
    except ValueError:
        return jsonify({
            "error": "Formato de fecha inválido. Use AAAA-MM-DD."
        }), 400

    # ── 7. Persistencia ──────────────────────────────────────────────────────
    new_patient = Patient(
        document_number=document_number,
        name=name,
        phone=phone,
        surgery_type=surgery_type,
        surgery_date=surgery_date,
        daily_questionnaire_time=questionnaire_time,
        status="pending",   # Esperando onboarding (HU-01)
        onboarded=False,
    )

    try:
        db.session.add(new_patient)
        db.session.commit()
        return jsonify({
            "message": "Paciente registrado exitosamente.",
            "patient": new_patient.to_dict(),
        }), 201
    except Exception:
        db.session.rollback()
        return jsonify({
            "error": "Error interno al guardar el registro. Intente nuevamente."
        }), 500