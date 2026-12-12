import re

from flask import Blueprint, g

from .auth import login_required
from .models import UNITS, ShopSettings, db
from .util import ApiError, body, phone, text

bp = Blueprint("settings", __name__, url_prefix="/api")

MAX_LOGO_CHARS = 400_000  # about 300 KB of image; the browser resizes logos well below this


def get_settings():
    settings = db.session.scalar(db.select(ShopSettings).filter_by(user_id=g.user.id))
    if settings is None:
        settings = ShopSettings(user_id=g.user.id, shop_name="")
        db.session.add(settings)
        db.session.commit()
    return settings


@bp.get("/settings")
@login_required
def show_settings():
    return get_settings().to_dict()


@bp.put("/settings")
@login_required
def update_settings():
    data = body()
    settings = get_settings()

    unit = data.get("default_unit", "in")
    if unit not in UNITS:
        raise ApiError("Unit must be in or cm.")
    logo = data.get("logo") or None
    if logo is not None:
        if not isinstance(logo, str) or not re.match(r"data:image/(png|jpeg);base64,", logo):
            raise ApiError("Logo must be a PNG or JPG image.")
        if len(logo) > MAX_LOGO_CHARS:
            raise ApiError("Logo is too large. Use an image under 300 KB.")

    settings.shop_name = text(data, "shop_name", "Shop name", 120) or ""
    settings.phone = phone(data, "phone", "Phone")
    settings.address = text(data, "address", "Address", 500)
    settings.logo = logo
    settings.default_unit = unit
    db.session.commit()
    return settings.to_dict()
