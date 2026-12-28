import pytest

from app.models import Patient, ProtocolQuestion, User
from app.seed import demo_seed

CLINICIAN = {"email": "dra.perez@postcare.co", "password": "clinico123"}
ADMIN = {"email": "admin@postcare.co", "password": "admin123"}


@pytest.fixture(autouse=True)
def demo_patients(app):
    with app.app_context():
        demo_seed()


def login(client, credentials):
    assert client.post("/api/auth/login", json=credentials).status_code == 200


def test_protocol_list_requires_a_session(client):
    assert client.get("/api/protocols").status_code == 401


def test_protocol_list_counts_questions_and_visible_active_patients(app, client):
    with app.app_context():
        protocol = ProtocolQuestion.query.first().surgery_type
        questions = ProtocolQuestion.query.filter_by(surgery_type=protocol).count()
        visible = Patient.query.filter_by(surgery_type=protocol, status="active").count()
    assert visible > 0
    login(client, ADMIN)
    rows = {row["surgery_type"]: row for row in client.get("/api/protocols").json}
    assert rows[protocol]["question_count"] == questions
    assert rows[protocol]["patient_count"] == visible


def test_clinicians_only_count_their_own_patients(app, client):
    with app.app_context():
        clinician = User.query.filter_by(email=CLINICIAN["email"]).first()
        protocol = ProtocolQuestion.query.first().surgery_type
        own = Patient.query.filter_by(surgery_type=protocol, status="active", clinician_id=clinician.id).count()
    login(client, CLINICIAN)
    rows = {row["surgery_type"]: row for row in client.get("/api/protocols").json}
    assert rows[protocol]["patient_count"] == own


def test_protocol_questions_are_returned_in_order(app, client):
    with app.app_context():
        protocol = ProtocolQuestion.query.first().surgery_type
    login(client, CLINICIAN)
    questions = client.get(f"/api/protocols/{protocol}/questions").json
    assert questions
    assert [q["order"] for q in questions] == sorted(q["order"] for q in questions)
    assert all(q["surgery_type"] == protocol and q["options"] for q in questions)


def test_unknown_protocol_is_not_found(client):
    login(client, CLINICIAN)
    assert client.get("/api/protocols/No existe/questions").status_code == 404
