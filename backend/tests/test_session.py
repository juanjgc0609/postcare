import time
from datetime import timedelta

CLINICIAN = {"email": "dra.perez@postcare.co", "password": "clinico123"}


def login(client):
    return client.post("/api/auth/login", json=CLINICIAN)


def test_login_starts_a_session_without_a_long_lived_cookie(client):
    response = login(client)
    assert response.status_code == 200
    assert response.json["session_timeout_minutes"] == 30
    cookies = response.headers.getlist("Set-Cookie")
    assert not any(cookie.startswith("remember_token=") for cookie in cookies)
    session_cookie = next(cookie for cookie in cookies if cookie.startswith("session="))
    assert "Expires=" in session_cookie
    assert "HttpOnly" in session_cookie


def test_session_lifetime_is_thirty_minutes_by_default(app):
    assert app.config["PERMANENT_SESSION_LIFETIME"] == timedelta(minutes=30)
    assert app.config["SESSION_REFRESH_EACH_REQUEST"] is True


def test_authenticated_requests_work_within_the_timeout(client):
    login(client)
    me = client.get("/api/auth/me").json
    assert me["user"]["email"] == CLINICIAN["email"]
    assert client.get("/api/dashboard/patients").status_code == 200


def test_session_expires_after_inactivity(app, client):
    app.config["PERMANENT_SESSION_LIFETIME"] = timedelta(seconds=1)
    login(client)
    assert client.get("/api/auth/me").json["user"] is not None
    time.sleep(2.1)
    assert client.get("/api/auth/me").json["user"] is None
    assert client.get("/api/dashboard/patients").status_code == 401


def test_activity_keeps_the_session_alive(app, client):
    app.config["PERMANENT_SESSION_LIFETIME"] = timedelta(seconds=2)
    login(client)
    for _ in range(3):
        time.sleep(1.2)
        assert client.get("/api/auth/me").json["user"] is not None


def test_wrong_password_is_rejected(client):
    response = client.post("/api/auth/login", json={**CLINICIAN, "password": "wrong"})
    assert response.status_code == 401
