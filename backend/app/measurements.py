from datetime import date
from decimal import ROUND_HALF_UP, Decimal, InvalidOperation

from flask import Blueprint, g, send_file

from .auth import login_required
from .customers import get_customer
from .export_docx import build_docx, export_filename
from .models import GARMENTS, UNITS, MeasurementRecord, MeasurementRecordValue, ShopSettings, db
from .util import ApiError, body, text

bp = Blueprint("measurements", __name__, url_prefix="/api")

MAX_VALUES = 40
DOCX_MIME = "application/vnd.openxmlformats-officedocument.wordprocessingml.document"


def get_record(record_id):
    """The signed-in user's record (through its customer), or a 404."""
    record = db.session.get(MeasurementRecord, record_id)
    if record is None or record.customer.user_id != g.user.id:
        raise ApiError("Measurement not found.", 404)
    return record


def parse_value(raw, label):
    if raw is None or raw == "":
        return None
    if isinstance(raw, bool) or not isinstance(raw, (int, float, str)):
        raise ApiError(f"{label} must be a number.")
    try:
        value = Decimal(str(raw).strip())
    except InvalidOperation:
        raise ApiError(f"{label} must be a number.")
    if not value.is_finite() or value < 0 or value >= 1000:
        raise ApiError(f"{label} must be between 0 and 999.")
    return value.quantize(Decimal("0.001"), rounding=ROUND_HALF_UP)


def parse_values(raw):
    """Rows of {label, value}. Blank values are kept (optional fields); fully blank rows are dropped."""
    if not isinstance(raw, list):
        raise ApiError("Measurements must be a list.")
    if len(raw) > MAX_VALUES:
        raise ApiError(f"A record can hold at most {MAX_VALUES} measurements.")
    rows, seen = [], set()
    for item in raw:
        if not isinstance(item, dict):
            raise ApiError("Each measurement needs a name and a value.")
        label = text(item, "label", "Measurement name", 80)
        if label is None:
            if item.get("value") not in (None, ""):
                raise ApiError("Give every measurement a name.")
            continue
        if label.lower() in seen:
            raise ApiError(f'"{label}" is listed twice.')
        seen.add(label.lower())
        rows.append((label, parse_value(item.get("value"), label)))
    if not any(value is not None for _, value in rows):
        raise ApiError("Enter at least one measurement.")
    return rows


def apply_fields(record, data):
    garment_type = data.get("garment_type")
    if garment_type not in GARMENTS:
        raise ApiError("Choose a garment type.")
    unit = data.get("unit", "in")
    if unit not in UNITS:
        raise ApiError("Unit must be in or cm.")
    try:
        measured_on = date.fromisoformat(data["measured_on"]) if data.get("measured_on") else date.today()
    except (TypeError, ValueError):
        raise ApiError("Measurement date is not valid.")
    rows = parse_values(data.get("values"))

    record.garment_type = garment_type
    record.garment_name = GARMENTS[garment_type]
    if garment_type == "custom":
        record.garment_name = text(data, "garment_name", "Garment name", 80) or GARMENTS["custom"]
    record.unit = unit
    record.measured_on = measured_on
    record.notes = text(data, "notes", "Notes", 2000)
    record.values = [
        MeasurementRecordValue(label=label, value=value, position=position)
        for position, (label, value) in enumerate(rows)
    ]


@bp.get("/customers/<int:customer_id>/measurements")
@login_required
def list_records(customer_id):
    customer = get_customer(customer_id)
    records = db.session.scalars(
        db.select(MeasurementRecord)
        .filter_by(customer_id=customer.id)
        .order_by(MeasurementRecord.measured_on.desc(), MeasurementRecord.id.desc())
    ).all()
    return {"items": [r.to_dict() for r in records]}


@bp.post("/customers/<int:customer_id>/measurements")
@login_required
def create_record(customer_id):
    """Always inserts a new record; existing history is never touched."""
    customer = get_customer(customer_id)
    record = MeasurementRecord(customer_id=customer.id)
    apply_fields(record, body())
    db.session.add(record)
    db.session.commit()
    return record.to_dict(), 201


@bp.get("/measurements/<int:record_id>")
@login_required
def show_record(record_id):
    record = get_record(record_id)
    return {**record.to_dict(), "customer": record.customer.to_dict()}


@bp.put("/measurements/<int:record_id>")
@login_required
def update_record(record_id):
    record = get_record(record_id)
    apply_fields(record, body())
    db.session.commit()
    return record.to_dict()


@bp.delete("/measurements/<int:record_id>")
@login_required
def delete_record(record_id):
    db.session.delete(get_record(record_id))
    db.session.commit()
    return "", 204


@bp.get("/measurements/<int:record_id>/docx")
@login_required
def download_docx(record_id):
    record = get_record(record_id)
    shop = db.session.scalar(db.select(ShopSettings).filter_by(user_id=g.user.id))
    return send_file(
        build_docx(record, record.customer, shop),
        mimetype=DOCX_MIME,
        as_attachment=True,
        download_name=export_filename(record, record.customer) + ".docx",
    )
