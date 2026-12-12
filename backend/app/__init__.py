from pathlib import Path

import click
from flask import Flask, send_from_directory
from flask_cors import CORS
from werkzeug.exceptions import HTTPException
from werkzeug.security import generate_password_hash

from . import auth, customers, measurements, settings
from .config import Config
from .models import User, db
from .util import ApiError

# Built frontend. When it exists, Flask serves it too, so one process runs the whole app.
DIST = Path(__file__).resolve().parents[2] / "frontend" / "dist"


def create_app(overrides=None):
    app = Flask(__name__, static_folder=None)
    app.config.from_object(Config)
    app.config.update(overrides or {})
    if not app.config["SECRET_KEY"]:
        raise RuntimeError("SECRET_KEY is not set. Copy backend/.env.example to backend/.env and fill it in.")

    db.init_app(app)
    if app.config["CORS_ORIGINS"]:
        CORS(app, resources={r"/api/*": {"origins": app.config["CORS_ORIGINS"]}})

    for module in (auth, customers, measurements, settings):
        app.register_blueprint(module.bp)

    @app.get("/api/health")
    def health():
        return {"status": "ok"}

    @app.errorhandler(ApiError)
    def api_error(error):
        return {"error": error.message}, error.status

    @app.errorhandler(HTTPException)
    def http_error(error):
        return {"error": error.description}, error.code

    @app.cli.command("init-db")
    def init_db():
        """Create any missing tables."""
        db.create_all()
        click.echo("Tables are ready.")

    @app.cli.command("set-password")
    @click.argument("email")
    @click.password_option()
    def set_password(email, password):
        """Set a new password for an account (there is no email reset)."""
        user = db.session.scalar(db.select(User).filter_by(email=email.strip().lower()))
        if user is None:
            raise click.ClickException("No account with that email.")
        if len(password) < 8:
            raise click.ClickException("Password must be at least 8 characters.")
        user.password_hash = generate_password_hash(password)
        db.session.commit()
        click.echo("Password updated.")

    if DIST.is_dir():

        @app.get("/")
        @app.get("/<path:path>")
        def frontend(path=""):
            if path.startswith("api/"):
                return {"error": "Not found."}, 404
            if path and (DIST / path).is_file():
                return send_from_directory(DIST, path)
            return send_from_directory(DIST, "index.html")

    return app
