import os

import pytest

from app import create_app
from app.config import database_url
from app.models import db

TEST_DB = database_url(os.environ.get("TEST_DATABASE_URL", "postgresql://localhost/tailormate_test"))


@pytest.fixture
def app():
    # Every test starts from empty tables, so refuse to run against anything but a test database.
    assert TEST_DB.rsplit("/", 1)[-1].split("?")[0].endswith("_test"), "TEST_DATABASE_URL must end in _test"
    app = create_app(
        {
            "TESTING": True,
            "SECRET_KEY": "test-secret-key-that-is-long-enough-for-hs256",
            "SQLALCHEMY_DATABASE_URI": TEST_DB,
            "ALLOW_REGISTRATION": True,
        }
    )
    with app.app_context():
        db.drop_all()
        db.create_all()
        yield app
        db.session.remove()
        db.drop_all()


@pytest.fixture
def client(app):
    return app.test_client()


def register(client, email="asha@example.com", name="Asha", password="stitch-1234", **extra):
    response = client.post("/api/auth/register", json={"name": name, "email": email, "password": password, **extra})
    assert response.status_code == 201, response.get_json()
    return {"Authorization": "Bearer " + response.get_json()["token"]}


@pytest.fixture
def auth(client):
    return register(client)


@pytest.fixture
def other_auth(client):
    return register(client, email="meera@example.com", name="Meera")


@pytest.fixture
def customer(client, auth):
    response = client.post(
        "/api/customers",
        json={"name": "Priya Sharma", "mobile": "98765 43210", "address": "12 MG Road, Pune"},
        headers=auth,
    )
    assert response.status_code == 201, response.get_json()
    return response.get_json()


BLOUSE = {
    "garment_type": "blouse",
    "unit": "in",
    "measured_on": "2026-12-01",
    "notes": "Deep back neck, piping on sleeves",
    "values": [
        {"label": "Length", "value": 14.5},
        {"label": "Shoulder", "value": "14"},
        {"label": "Bust", "value": 34},
        {"label": "Upper Bust", "value": ""},
        {"label": "Waist", "value": 28.25},
    ],
}


@pytest.fixture
def record(client, auth, customer):
    response = client.post(f"/api/customers/{customer['id']}/measurements", json=BLOUSE, headers=auth)
    assert response.status_code == 201, response.get_json()
    return response.get_json()
