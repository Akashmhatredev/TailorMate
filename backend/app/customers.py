import re

from flask import Blueprint, g, request
from sqlalchemy import func, or_, select

from .auth import login_required
from .models import Customer, MeasurementRecord, db
from .util import ApiError, body, phone, text

bp = Blueprint("customers", __name__, url_prefix="/api")

record_count = (
    select(func.count(MeasurementRecord.id))
    .where(MeasurementRecord.customer_id == Customer.id)
    .correlate(Customer)
    .scalar_subquery()
)


def get_customer(customer_id):
    """The signed-in user's customer, or a 404. Every customer route goes through this."""
    customer = db.session.get(Customer, customer_id)
    if customer is None or customer.user_id != g.user.id:
        raise ApiError("Customer not found.", 404)
    return customer


def apply_fields(customer, data):
    customer.name = text(data, "name", "Customer name", 120, required=True)
    customer.mobile = phone(data, "mobile", "Mobile number", required=True)
    customer.alt_mobile = phone(data, "alt_mobile", "Alternate number")
    customer.address = text(data, "address", "Address", 500)
    customer.notes = text(data, "notes", "Notes", 2000)


def search_filter(q):
    """Match on name, or on either phone number when the query looks like one."""
    like = "%" + q.replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_") + "%"
    conditions = [Customer.name.ilike(like, escape="\\")]
    digits = re.sub(r"\D", "", q)
    if digits and re.fullmatch(r"[\d\s\-+().]+", q):
        conditions += [Customer.mobile.like(f"%{digits}%"), Customer.alt_mobile.like(f"%{digits}%")]
    return or_(*conditions)


def int_arg(name, default, low, high):
    try:
        return max(low, min(high, int(request.args.get(name, default))))
    except ValueError:
        return default


@bp.get("/customers")
@login_required
def list_customers():
    q = request.args.get("q", "").strip()
    page = int_arg("page", 1, 1, 100000)
    per_page = int_arg("per_page", 20, 1, 100)

    where = [Customer.user_id == g.user.id]
    if q:
        where.append(search_filter(q))
    total = db.session.scalar(select(func.count(Customer.id)).where(*where))

    order = (
        (Customer.created_at.desc(), Customer.id.desc())
        if request.args.get("sort") == "recent"
        else (func.lower(Customer.name), Customer.id)
    )
    rows = db.session.execute(
        select(Customer, record_count).where(*where).order_by(*order).offset((page - 1) * per_page).limit(per_page)
    ).all()
    items = [{**customer.to_dict(), "records_count": count} for customer, count in rows]
    return {"items": items, "total": total, "page": page, "per_page": per_page}


@bp.post("/customers")
@login_required
def create_customer():
    customer = Customer(user_id=g.user.id)
    apply_fields(customer, body())
    db.session.add(customer)
    db.session.commit()
    return customer.to_dict(), 201


@bp.get("/customers/<int:customer_id>")
@login_required
def show_customer(customer_id):
    return get_customer(customer_id).to_dict()


@bp.put("/customers/<int:customer_id>")
@login_required
def update_customer(customer_id):
    customer = get_customer(customer_id)
    apply_fields(customer, body())
    db.session.commit()
    return customer.to_dict()


@bp.delete("/customers/<int:customer_id>")
@login_required
def delete_customer(customer_id):
    db.session.delete(get_customer(customer_id))
    db.session.commit()
    return "", 204


@bp.get("/dashboard")
@login_required
def dashboard():
    mine = Customer.user_id == g.user.id
    recent = db.session.execute(
        select(Customer, record_count).where(mine).order_by(Customer.created_at.desc(), Customer.id.desc()).limit(5)
    ).all()
    return {
        "total_customers": db.session.scalar(select(func.count(Customer.id)).where(mine)),
        "total_measurements": db.session.scalar(
            select(func.count(MeasurementRecord.id)).join(Customer).where(mine)
        ),
        "recent_customers": [{**customer.to_dict(), "records_count": count} for customer, count in recent],
    }
