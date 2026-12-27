"""
HU-08: Inicio de sesión seguro — backend
=========================================
Criterios cubiertos:
  ✓ Acceso solo con credenciales válidas (usuario + contraseña)
  ✓ Mensaje de error en credenciales inválidas
  ✓ Sesión expira a 30 min de inactividad (validada desde frontend;
    el token se invalida aquí en /check si el cliente reporta expiración)
  ✓ Rutas directas redirigen al login (RequireAuth en frontend)

Credenciales demo (configurables en .env):
  CLINIC_USERNAME=admin
  CLINIC_PASSWORD=postcare2024
"""

import os
import secrets
from datetime import datetime, timedelta, timezone

from flask import Blueprint, jsonify, request

auth_bp = Blueprint("auth", __name__)

# ─── Token store en memoria (dev/demo) ──────────────────────────────────────
# Para producción, usar Redis o BD con TTL.
_sessions: dict[str, dict] = {}   # token -> {user, expires_at}

SESSION_MINUTES = 30


def _get_credentials():
    """Lee credenciales desde variables de entorno o usa los valores demo."""
    username = os.environ.get("CLINIC_USERNAME", "admin")
    password = os.environ.get("CLINIC_PASSWORD", "postcare2024")
    return username, password


def validate_token(token: str) -> dict | None:
    """
    Verifica que el token exista y no haya expirado.
    Si está vigente, renueva la ventana de 30 min (sliding session).
    Retorna el payload o None.
    """
    session = _sessions.get(token)
    if not session:
        return None
    now = datetime.now(timezone.utc)
    if now > session["expires_at"]:
        _sessions.pop(token, None)
        return None
    # Renovar ventana
    session["expires_at"] = now + timedelta(minutes=SESSION_MINUTES)
    return session


# ─── POST /api/auth/login ────────────────────────────────────────────────────
@auth_bp.route("/login", methods=["POST"])
def login():
    data     = request.get_json(silent=True) or {}
    username = str(data.get("username", "")).strip()
    password = str(data.get("password", "")).strip()
    name     = str(data.get("name", "")).strip()   # nombre para mostrar (HU-10)

    if not username or not password:
        return jsonify({"error": "Usuario y contraseña son obligatorios."}), 400

    valid_user, valid_pass = _get_credentials()
    if username != valid_user or password != valid_pass:
        return jsonify({"error": "Credenciales inválidas. Verifica tu usuario y contraseña."}), 401

    # Generar token seguro y almacenar sesión
    token = secrets.token_hex(32)
    _sessions[token] = {
        "user":       name or username,
        "username":   username,
        "expires_at": datetime.now(timezone.utc) + timedelta(minutes=SESSION_MINUTES),
    }

    return jsonify({
        "token": token,
        "user":  name or username,
        "session_minutes": SESSION_MINUTES,
    }), 200


# ─── GET /api/auth/check ─────────────────────────────────────────────────────
@auth_bp.route("/check", methods=["GET"])
def check():
    """
    Verifica si el token de sesión sigue siendo válido.
    El frontend llama a este endpoint al retomar actividad después de
    un periodo inactivo, para confirmar si debe redirigir al login.
    """
    token = request.headers.get("X-Session-Token", "").strip()
    session = validate_token(token)
    if not session:
        return jsonify({"valid": False}), 401
    return jsonify({
        "valid":   True,
        "user":    session["user"],
        "expires": session["expires_at"].isoformat(),
    }), 200


# ─── POST /api/auth/logout ───────────────────────────────────────────────────
@auth_bp.route("/logout", methods=["POST"])
def logout():
    token = request.headers.get("X-Session-Token", "").strip()
    _sessions.pop(token, None)
    return jsonify({"message": "Sesión cerrada."}), 200