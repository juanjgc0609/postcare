import os
import tempfile

import pytest

os.environ.setdefault("ENABLE_SCHEDULER", "0")


@pytest.fixture
def app(monkeypatch):
    folder = tempfile.mkdtemp()
    monkeypatch.setenv("DATABASE_URL", f"sqlite:///{os.path.join(folder, 'test.db')}")
    monkeypatch.setenv("UPLOAD_FOLDER", os.path.join(folder, "uploads"))

    import importlib

    import app.config as config_module

    importlib.reload(config_module)
    from app import create_app, db
    from app.seed import seed_data

    application = create_app()
    application.config.update(TESTING=True, SQLALCHEMY_DATABASE_URI=config_module.Config.SQLALCHEMY_DATABASE_URI)
    with application.app_context():
        db.create_all()
        seed_data()
    yield application


@pytest.fixture
def client(app):
    return app.test_client()
