"""
HU-07: Confirmación de cita de control
Criterios:
  - Recordatorio 24h antes con fecha, hora y lugar
  - Confirmar asistencia actualiza el dashboard
  - Opción "Reagendar" provee contacto de citas
"""
from datetime import datetime, timedelta

from flask import Blueprint, current_app, jsonify, request

from app import db
from app.models import Appointment, Patient

appointments_bp = Blueprint("appointments", __name__)


@appointments_bp.route("/<int:patient_id>", methods=["GET"])
def get_appointments(patient_id):
    db.get_or_404(Patient, patient_id)
    appts = (
        Appointment.query
        .filter_by(patient_id=patient_id)
        .order_by(Appointment.appointment_at.asc())
        .all()
    )
    return jsonify([a.to_dict() for a in appts])


@appointments_bp.route("/upcoming/<int:patient_id>", methods=["GET"])
def get_upcoming(patient_id):
    """Devuelve la próxima cita; si está dentro de 24h, marca reminder_sent=True."""
    db.get_or_404(Patient, patient_id)
    now = datetime.now()
    appt = (
        Appointment.query
        .filter_by(patient_id=patient_id)
        .filter(Appointment.appointment_at >= now)
        .order_by(Appointment.appointment_at.asc())
        .first()
    )
    if not appt:
        return jsonify({"appointment": None})

    within_24h = (appt.appointment_at - now) <= timedelta(hours=24)
    if within_24h and not appt.reminder_sent:
        appt.reminder_sent = True
        db.session.commit()

    return jsonify({
        "appointment": appt.to_dict(),
        "within_24h": within_24h,
        "reschedule_contact": current_app.config.get("CLINIC_ADMISSIONS_PHONE", ""),
    })


@appointments_bp.route("/", methods=["POST"])
def create_appointment():
    data = request.get_json() or {}
    patient_id = data.get("patient_id")
    appointment_at_str = data.get("appointment_at", "").strip()
    location = data.get("location", "").strip()

    if not all([patient_id, appointment_at_str, location]):
        return jsonify({"error": "patient_id, appointment_at y location son obligatorios."}), 400

    db.get_or_404(Patient, patient_id)

    try:
        appointment_at = datetime.fromisoformat(appointment_at_str)
    except ValueError:
        return jsonify({"error": "Formato de fecha inválido. Use ISO 8601 (YYYY-MM-DDTHH:MM)."}), 400

    appt = Appointment(
        patient_id=patient_id,
        appointment_at=appointment_at,
        location=location,
    )
    db.session.add(appt)
    db.session.commit()
    return jsonify(appt.to_dict()), 201


@appointments_bp.route("/<int:appt_id>/confirm", methods=["POST"])
def confirm_appointment(appt_id):
    appt = db.get_or_404(Appointment, appt_id)
    appt.confirmed = True
    db.session.commit()
    return jsonify({
        "appointment": appt.to_dict(),
        "message": "¡Cita confirmada! Te esperamos puntualmente.",
    })
