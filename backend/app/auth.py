import re
from datetime import datetime, timedelta, timezone
from functools import wraps

import jwt
from flask import Blueprint, current_app, g, request
from werkzeug.security import check_password_hash, generate_password_hash

from .models import ShopSettings, User, db
from .util import ApiError, body, text

bp = Blueprint("auth", __name__, url_prefix="/api/auth")


def make_token(user):
    expires = datetime.now(timezone.utc) + timedelta(days=current_app.config["TOKEN_DAYS"])
    return jwt.encode({"sub": str(user.id), "exp": expires}, current_app.config["SECRET_KEY"], algorithm="HS256")


def login_required(view):
    @wraps(view)
    def wrapped(*args, **kwargs):
        header = request.headers.get("Authorization", "")
        user = None
        if header.startswith("Bearer "):
            try:
                payload = jwt.decode(header[7:], current_app.config["SECRET_KEY"], algorithms=["HS256"])
                user = db.session.get(User, int(payload["sub"]))
            except (jwt.PyJWTError, KeyError, ValueError):
                user = None
        if user is None:
            raise ApiError("Please sign in.", 401)
        g.user = user
        return view(*args, **kwargs)

    return wrapped


def session_payload(user):
    return {"token": make_token(user), "user": user.to_dict()}


@bp.get("/status")
def status():
    return {"registration_open": current_app.config["ALLOW_REGISTRATION"]}


@bp.post("/register")
def register():
    if not current_app.config["ALLOW_REGISTRATION"]:
        raise ApiError("Sign-up is closed.", 403)
    data = body()
    name = text(data, "name", "Name", 120, required=True)
    email = text(data, "email", "Email", 255, required=True).lower()
    password = data.get("password")
    if not re.fullmatch(r"[^@\s]+@[^@\s]+\.[^@\s]+", email):
        raise ApiError("Enter a valid email address.")
    if not isinstance(password, str) or len(password) < 8:
        raise ApiError("Password must be at least 8 characters.")
    if db.session.scalar(db.select(User).filter_by(email=email)):
        raise ApiError("An account with this email already exists.", 409)

    user = User(name=name, email=email, password_hash=generate_password_hash(password))
    db.session.add(user)
    db.session.flush()
    shop_name = text(data, "shop_name", "Shop name", 120) or ""
    db.session.add(ShopSettings(user_id=user.id, shop_name=shop_name))
    db.session.commit()
    return session_payload(user), 201


@bp.post("/login")
def login():
    data = body()
    email = (text(data, "email", "Email", 255, required=True)).lower()
    password = data.get("password")
    user = db.session.scalar(db.select(User).filter_by(email=email))
    if not user or not isinstance(password, str) or not check_password_hash(user.password_hash, password):
        raise ApiError("Wrong email or password.", 401)
    return session_payload(user)


@bp.get("/me")
@login_required
def me():
    return {"user": g.user.to_dict()}
