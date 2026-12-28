import os
import tempfile

import pytest

_FOLDER = tempfile.mkdtemp()
os.environ["DATABASE_URL"] = f"sqlite:///{os.path.join(_FOLDER, 'test.db')}"
os.environ["UPLOAD_FOLDER"] = os.path.join(_FOLDER, "uploads")
os.environ["ENABLE_SCHEDULER"] = "0"

from app import create_app, db  # noqa: E402
from app.seed import seed_data  # noqa: E402

_APP = create_app()
_APP.config.update(TESTING=True)


@pytest.fixture
def app():
    defaults = {key: _APP.config[key] for key in ("PERMANENT_SESSION_LIFETIME",)}
    with _APP.app_context():
        db.drop_all()
        db.create_all()
        seed_data()
    yield _APP
    _APP.config.update(defaults)


@pytest.fixture
def client(app):
    return app.test_client()
