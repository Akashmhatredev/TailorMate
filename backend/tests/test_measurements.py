import io

import pytest
from docx import Document

from tests.conftest import BLOUSE

PNG_1PX = (
    "data:image/png;base64,"
    "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg=="
)


def create(client, auth, customer, **changes):
    return client.post(f"/api/customers/{customer['id']}/measurements", json={**BLOUSE, **changes}, headers=auth)


def test_record_keeps_labels_values_and_order(record, customer):
    assert record["customer_id"] == customer["id"]
    assert (record["garment_type"], record["garment_name"], record["unit"]) == ("blouse", "Blouse", "in")
    assert record["measured_on"] == "2026-12-01"
    assert record["values"] == [
        {"label": "Length", "value": 14.5},
        {"label": "Shoulder", "value": 14.0},
        {"label": "Bust", "value": 34.0},
        {"label": "Upper Bust", "value": None},
        {"label": "Waist", "value": 28.25},
    ]


def test_each_save_is_a_separate_record_and_history_is_untouched(client, auth, customer, record):
    newer = create(
        client, auth, customer, measured_on="2026-12-10", values=[{"label": "Length", "value": 15}, {"label": "Bust", "value": 35.5}]
    ).get_json()
    assert newer["id"] != record["id"]

    history = client.get(f"/api/customers/{customer['id']}/measurements", headers=auth).get_json()["items"]
    assert [r["id"] for r in history] == [newer["id"], record["id"]]
    assert history[1] == record  # the older record is exactly as it was saved


def test_editing_changes_only_that_record(client, auth, customer, record):
    other = create(client, auth, customer).get_json()
    edited = client.put(
        f"/api/measurements/{record['id']}",
        json={**BLOUSE, "unit": "cm", "notes": "", "values": [{"label": "Bust", "value": 86.5}, {"label": "Dart point", "value": 24}]},
        headers=auth,
    )
    assert edited.status_code == 200
    body = edited.get_json()
    assert (body["id"], body["unit"], body["notes"]) == (record["id"], "cm", None)
    assert body["values"] == [{"label": "Bust", "value": 86.5}, {"label": "Dart point", "value": 24.0}]

    shown = client.get(f"/api/measurements/{record['id']}", headers=auth).get_json()
    assert shown["values"] == body["values"]
    assert shown["customer"]["name"] == "Priya Sharma"
    assert client.get(f"/api/measurements/{other['id']}", headers=auth).get_json()["values"] == other["values"]


def test_custom_garment_and_centimetres(client, auth, customer):
    response = create(
        client,
        auth,
        customer,
        garment_type="custom",
        garment_name="Lehenga",
        unit="cm",
        values=[{"label": "Skirt length", "value": "101.60"}, {"label": "", "value": ""}],
    )
    assert response.status_code == 201
    body = response.get_json()
    assert (body["garment_type"], body["garment_name"], body["unit"]) == ("custom", "Lehenga", "cm")
    assert body["values"] == [{"label": "Skirt length", "value": 101.6}]

    unnamed = create(client, auth, customer, garment_type="custom", garment_name="  ").get_json()
    assert unnamed["garment_name"] == "Custom"
    # A standard garment always takes its own label, whatever the client sends.
    assert create(client, auth, customer, garment_name="Something else").get_json()["garment_name"] == "Blouse"


@pytest.mark.parametrize(
    "changes",
    [
        {"garment_type": "saree"},
        {"unit": "mm"},
        {"measured_on": "12/01/2026"},
        {"values": []},
        {"values": "34"},
        {"values": [{"label": "Bust", "value": ""}]},
        {"values": [{"label": "Bust", "value": "abc"}]},
        {"values": [{"label": "Bust", "value": -1}]},
        {"values": [{"label": "Bust", "value": 1000}]},
        {"values": [{"label": "Bust", "value": "NaN"}]},
        {"values": [{"label": "Bust", "value": True}]},
        {"values": [{"label": "", "value": 34}]},
        {"values": [{"label": "Bust", "value": 34}, {"label": "bust", "value": 35}]},
        {"values": [{"label": f"M{i}", "value": 1} for i in range(41)]},
    ],
)
def test_validation(client, auth, customer, changes):
    response = create(client, auth, customer, **changes)
    assert response.status_code == 400, changes
    assert response.get_json()["error"]
    assert client.get(f"/api/customers/{customer['id']}/measurements", headers=auth).get_json()["items"] == []


def test_date_defaults_to_today(client, auth, customer):
    from datetime import date

    payload = {k: v for k, v in BLOUSE.items() if k != "measured_on"}
    response = client.post(f"/api/customers/{customer['id']}/measurements", json=payload, headers=auth)
    assert response.get_json()["measured_on"] == date.today().isoformat()


def test_delete_record(client, auth, customer, record):
    assert client.delete(f"/api/measurements/{record['id']}", headers=auth).status_code == 204
    assert client.get(f"/api/measurements/{record['id']}", headers=auth).status_code == 404
    assert client.get(f"/api/customers/{customer['id']}", headers=auth).status_code == 200


def test_other_users_cannot_touch_records(client, auth, other_auth, customer, record):
    url = f"/api/measurements/{record['id']}"
    assert client.get(url, headers=other_auth).status_code == 404
    assert client.put(url, json=BLOUSE, headers=other_auth).status_code == 404
    assert client.delete(url, headers=other_auth).status_code == 404
    assert client.get(url + "/docx", headers=other_auth).status_code == 404
    assert client.get(f"/api/customers/{customer['id']}/measurements", headers=other_auth).status_code == 404
    assert create(client, other_auth, customer).status_code == 404
    assert client.get(url, headers=auth).get_json()["values"] == record["values"]


def docx_text(response):
    document = Document(io.BytesIO(response.data))
    lines = [p.text for p in document.paragraphs]
    for table in document.tables:
        lines += [" | ".join(cell.text for cell in row.cells) for row in table.rows]
    return document, "\n".join(lines)


def test_word_export(client, auth, customer, record):
    client.put(
        "/api/settings",
        json={"shop_name": "Asha Boutique", "phone": "020 2567 1234", "address": "FC Road, Pune", "logo": PNG_1PX},
        headers=auth,
    )
    response = client.get(f"/api/measurements/{record['id']}/docx", headers=auth)
    assert response.status_code == 200
    assert response.mimetype == "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
    assert "Priya-Sharma-Blouse-2026-12-01.docx" in response.headers["Content-Disposition"]

    document, content = docx_text(response)
    for expected in (
        "Asha Boutique",
        "FC Road, Pune · 02025671234",
        "MEASUREMENT SHEET",
        "Customer | Priya Sharma",
        "Mobile | 9876543210",
        "Address | 12 MG Road, Pune",
        "Date | 01 Dec 2026",
        "Garment | Blouse",
        "Unit | Inches",
        "Measurement | Value (in)",
        "Length | 14.5",
        "Shoulder | 14",
        "Upper Bust | —",
        "Waist | 28.25",
        "Special notes",
        "Deep back neck, piping on sleeves",
    ):
        assert expected in content, expected
    assert len(document.inline_shapes) == 1  # the logo
    values = document.tables[1]
    assert values.autofit is False
    assert [round(cell.width.mm) for cell in values.rows[1].cells] == [120, 50]  # spans the page width
    section = document.sections[0]
    assert (round(section.page_width.mm), round(section.page_height.mm)) == (210, 297)


def test_word_export_without_shop_details(client, auth, customer, record):
    response = client.get(f"/api/measurements/{record['id']}/docx", headers=auth)
    assert response.status_code == 200
    document, content = docx_text(response)
    assert "Priya Sharma" in content
    assert len(document.inline_shapes) == 0


def test_settings(client, auth):
    assert client.get("/api/settings", headers=auth).get_json() == {
        "shop_name": "",
        "phone": None,
        "address": None,
        "logo": None,
        "default_unit": "in",
    }
    saved = client.put(
        "/api/settings", json={"shop_name": "Asha Boutique", "default_unit": "cm", "logo": PNG_1PX}, headers=auth
    )
    assert saved.status_code == 200
    assert client.get("/api/settings", headers=auth).get_json() == {
        "shop_name": "Asha Boutique",
        "phone": None,
        "address": None,
        "logo": PNG_1PX,
        "default_unit": "cm",
    }
    for bad in (
        {"default_unit": "ft"},
        {"logo": "data:image/svg+xml;base64,AAAA"},
        {"logo": "data:image/png;base64," + "A" * 400_001},
        {"phone": "abc"},
    ):
        assert client.put("/api/settings", json=bad, headers=auth).status_code == 400, bad


def test_settings_are_per_user(client, auth, other_auth):
    client.put("/api/settings", json={"shop_name": "Asha Boutique"}, headers=auth)
    assert client.get("/api/settings", headers=other_auth).get_json()["shop_name"] == ""
