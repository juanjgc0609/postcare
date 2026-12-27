from flask import Flask
from flask_cors import CORS
from flask_sqlalchemy import SQLAlchemy
from dotenv import load_dotenv
import os

from app.config import Config

load_dotenv(os.path.join(os.path.dirname(__file__), '..', '.env'))

db = SQLAlchemy()


def create_app():
    app = Flask(__name__)
    app.config.from_object(Config)

    CORS(app)
    db.init_app(app)

    from app.routes.appointments import appointments_bp
    from app.routes.auth import auth_bp
    from app.routes.chat import chat_bp
    from app.routes.dashboard import dashboard_bp
    from app.routes.medications import medications_bp
    from app.routes.messages import messages_bp
    from app.routes.onboarding import onboarding_bp
    from app.routes.patients import patients_bp
    from app.routes.sos import sos_bp
    from app.routes.symptoms import symptoms_bp
    from app.routes.wound_photos import wound_bp

    app.register_blueprint(auth_bp, url_prefix="/api/auth")
    app.register_blueprint(onboarding_bp, url_prefix="/api/onboarding")
    app.register_blueprint(symptoms_bp, url_prefix="/api/symptoms")
    app.register_blueprint(sos_bp, url_prefix="/api/sos")
    app.register_blueprint(dashboard_bp, url_prefix="/api/dashboard")
    app.register_blueprint(messages_bp, url_prefix="/api/messages")
    app.register_blueprint(medications_bp, url_prefix="/api/medications")
    app.register_blueprint(chat_bp, url_prefix="/api/chat")
    app.register_blueprint(patients_bp, url_prefix="/api/patients")
    app.register_blueprint(wound_bp, url_prefix="/api/wounds")
    app.register_blueprint(appointments_bp, url_prefix="/api/appointments")

    with app.app_context():
        db.create_all()
        from app.migrate import run_migrations
        run_migrations()

    if app.config.get("ENABLE_SCHEDULER", True):
        from app.scheduler import start_scheduler
        start_scheduler(app)

    return app