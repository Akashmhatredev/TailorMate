import pytest

from tests.conftest import register


def test_register_returns_a_working_token(client):
    headers = register(client, shop_name="Asha Boutique")
    me = client.get("/api/auth/me", headers=headers)
    assert me.status_code == 200
    assert me.get_json()["user"] == {"id": me.get_json()["user"]["id"], "name": "Asha", "email": "asha@example.com"}
    assert client.get("/api/settings", headers=headers).get_json()["shop_name"] == "Asha Boutique"


def test_register_rejects_duplicates_and_weak_input(client, auth):
    again = client.post("/api/auth/register", json={"name": "A", "email": "ASHA@example.com", "password": "stitch-1234"})
    assert again.status_code == 409
    short = client.post("/api/auth/register", json={"name": "B", "email": "b@example.com", "password": "short"})
    assert short.status_code == 400
    bad_email = client.post("/api/auth/register", json={"name": "B", "email": "not-an-email", "password": "stitch-1234"})
    assert bad_email.status_code == 400


def test_login(client, auth):
    ok = client.post("/api/auth/login", json={"email": "Asha@Example.com", "password": "stitch-1234"})
    assert ok.status_code == 200
    token = ok.get_json()["token"]
    assert client.get("/api/auth/me", headers={"Authorization": f"Bearer {token}"}).status_code == 200

    wrong = client.post("/api/auth/login", json={"email": "asha@example.com", "password": "wrong-password"})
    assert wrong.status_code == 401
    unknown = client.post("/api/auth/login", json={"email": "nobody@example.com", "password": "stitch-1234"})
    assert unknown.status_code == 401


def test_passwords_are_stored_hashed(app, client, auth):
    from app.models import User, db

    user = db.session.scalar(db.select(User))
    assert "stitch-1234" not in user.password_hash


@pytest.mark.parametrize(
    "method,path",
    [
        ("get", "/api/auth/me"),
        ("get", "/api/dashboard"),
        ("get", "/api/customers"),
        ("post", "/api/customers"),
        ("get", "/api/customers/1"),
        ("get", "/api/customers/1/measurements"),
        ("post", "/api/customers/1/measurements"),
        ("get", "/api/measurements/1"),
        ("put", "/api/measurements/1"),
        ("delete", "/api/measurements/1"),
        ("get", "/api/measurements/1/docx"),
        ("get", "/api/settings"),
        ("put", "/api/settings"),
    ],
)
def test_everything_else_needs_a_token(client, method, path):
    assert getattr(client, method)(path).status_code == 401
    assert getattr(client, method)(path, headers={"Authorization": "Bearer nonsense"}).status_code == 401


def test_registration_can_be_closed(app, client):
    assert client.get("/api/auth/status").get_json() == {"registration_open": True}
    app.config["ALLOW_REGISTRATION"] = False
    assert client.get("/api/auth/status").get_json() == {"registration_open": False}
    response = client.post("/api/auth/register", json={"name": "A", "email": "a@example.com", "password": "stitch-1234"})
    assert response.status_code == 403


def test_set_password_command(app, client, auth):
    runner = app.test_cli_runner()
    result = runner.invoke(args=["set-password", "Asha@example.com"], input="new-secret-99\nnew-secret-99\n")
    assert "Password updated." in result.output
    assert client.post("/api/auth/login", json={"email": "asha@example.com", "password": "new-secret-99"}).status_code == 200
    assert client.post("/api/auth/login", json={"email": "asha@example.com", "password": "stitch-1234"}).status_code == 401

    assert "No account" in runner.invoke(args=["set-password", "nobody@example.com"], input="new-secret-99\nnew-secret-99\n").output
    assert "at least 8" in runner.invoke(args=["set-password", "asha@example.com"], input="short\nshort\n").output
