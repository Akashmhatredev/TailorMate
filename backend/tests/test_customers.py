from app.models import MeasurementRecord, MeasurementRecordValue, db


def add(client, auth, name, mobile, **extra):
    response = client.post("/api/customers", json={"name": name, "mobile": mobile, **extra}, headers=auth)
    assert response.status_code == 201, response.get_json()
    return response.get_json()


def names(response):
    return [c["name"] for c in response.get_json()["items"]]


def test_create_read_update_delete(client, auth):
    created = add(client, auth, "  Priya Sharma ", "98765 43210", alt_mobile="020-2567-1234", address="Pune", notes="Prefers cotton lining")
    assert created["name"] == "Priya Sharma"
    assert created["mobile"] == "9876543210"
    assert created["alt_mobile"] == "02025671234"

    url = f"/api/customers/{created['id']}"
    assert client.get(url, headers=auth).get_json()["notes"] == "Prefers cotton lining"

    updated = client.put(url, json={"name": "Priya S. Kulkarni", "mobile": "+91 98765 43210"}, headers=auth)
    assert updated.status_code == 200
    body = updated.get_json()
    assert (body["name"], body["mobile"], body["address"], body["alt_mobile"]) == ("Priya S. Kulkarni", "+919876543210", None, None)

    assert client.delete(url, headers=auth).status_code == 204
    assert client.get(url, headers=auth).status_code == 404


def test_validation(client, auth):
    for payload in (
        {"mobile": "9876543210"},
        {"name": "   ", "mobile": "9876543210"},
        {"name": "Priya"},
        {"name": "Priya", "mobile": "12345"},
        {"name": "Priya", "mobile": "98765abcde"},
        {"name": "Priya", "mobile": "9876543210", "alt_mobile": "nope"},
        {"name": "P" * 121, "mobile": "9876543210"},
    ):
        response = client.post("/api/customers", json=payload, headers=auth)
        assert response.status_code == 400, payload
        assert response.get_json()["error"]
    assert client.post("/api/customers", data="not json", headers=auth).status_code == 400


def test_search_by_name_and_numbers(client, auth):
    add(client, auth, "Priya Sharma", "9876543210")
    add(client, auth, "Anita Desai", "9123456780", alt_mobile="9000011111")
    add(client, auth, "Supriya Patil", "8888899999")
    add(client, auth, "100% Cotton Co", "7000000000")

    def search(q):
        return names(client.get("/api/customers", query_string={"q": q}, headers=auth))

    assert search("priya") == ["Priya Sharma", "Supriya Patil"]
    assert search("98765 43") == ["Priya Sharma"]
    assert search("00001") == ["Anita Desai"]
    assert search("100%") == ["100% Cotton Co"]
    assert search("%") == ["100% Cotton Co"]
    assert search("zzz") == []
    assert search("") == ["100% Cotton Co", "Anita Desai", "Priya Sharma", "Supriya Patil"]


def test_paging_sorting_and_counts(client, auth):
    for index in range(1, 8):
        add(client, auth, f"Customer {index}", f"900000000{index}")

    page = client.get("/api/customers", query_string={"per_page": 3, "page": 3}, headers=auth).get_json()
    assert (page["total"], [c["name"] for c in page["items"]]) == (7, ["Customer 7"])

    recent = client.get("/api/customers", query_string={"sort": "recent", "per_page": 2}, headers=auth)
    assert names(recent) == ["Customer 7", "Customer 6"]


def test_dashboard(client, auth, customer, record):
    add(client, auth, "Anita Desai", "9123456780")
    data = client.get("/api/dashboard", headers=auth).get_json()
    assert data["total_customers"] == 2
    assert data["total_measurements"] == 1
    assert [(c["name"], c["records_count"]) for c in data["recent_customers"]] == [("Anita Desai", 0), ("Priya Sharma", 1)]


def test_users_only_see_their_own_customers(client, auth, other_auth, customer, record):
    url = f"/api/customers/{customer['id']}"
    assert client.get("/api/customers", headers=other_auth).get_json() == {"items": [], "total": 0, "page": 1, "per_page": 20}
    assert client.get("/api/dashboard", headers=other_auth).get_json()["total_customers"] == 0
    assert client.get("/api/dashboard", headers=other_auth).get_json()["total_measurements"] == 0
    assert client.get(url, headers=other_auth).status_code == 404
    assert client.put(url, json={"name": "Hacked", "mobile": "9999999999"}, headers=other_auth).status_code == 404
    assert client.delete(url, headers=other_auth).status_code == 404
    assert client.get(url, headers=auth).get_json()["name"] == "Priya Sharma"


def test_deleting_a_customer_removes_their_measurements(client, auth, customer, record):
    assert db.session.scalar(db.select(db.func.count(MeasurementRecordValue.id))) == 5
    assert client.delete(f"/api/customers/{customer['id']}", headers=auth).status_code == 204
    db.session.expire_all()
    assert db.session.scalar(db.select(db.func.count(MeasurementRecord.id))) == 0
    assert db.session.scalar(db.select(db.func.count(MeasurementRecordValue.id))) == 0
