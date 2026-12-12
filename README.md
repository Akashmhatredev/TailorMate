# TailorMate

Customer and measurement records for a women's tailoring shop. Add customers, record blouse, kurti, salwar or custom measurements, keep every past record, and download or print a clean A4 measurement sheet.

- **Frontend:** Vue 3, Quasar 2, Vite, Axios (`frontend/`)
- **Backend:** Flask 3, SQLAlchemy 2, PostgreSQL, python-docx (`backend/`)

## Requirements

- Node 24 (`frontend/.nvmrc`)
- Python 3.10 or newer
- PostgreSQL 14 or newer

## First-time setup

```bash
# Database
createdb tailormate
createdb tailormate_test        # only needed to run the tests

# Backend
cd backend
python3.10 -m venv .venv
.venv/bin/pip install -r requirements.txt
cp .env.example .env            # then set SECRET_KEY (the file says how)
.venv/bin/flask --app wsgi init-db

# Frontend
cd ../frontend
npm install
```

## Run locally

```bash
# Terminal 1: API on http://localhost:5055
cd backend && .venv/bin/flask --app wsgi run --port 5055 --debug

# Terminal 2: app on http://localhost:9000 (proxies /api to the API)
cd frontend && npm run dev
```

Open http://localhost:9000 and create an account.

## Tests

```bash
cd backend && .venv/bin/python -m pytest
```

The tests use the `tailormate_test` database (override with `TEST_DATABASE_URL`) and empty its tables on every run. They refuse to run against a database whose name does not end in `_test`.

## Deploy

One process can serve everything: when `frontend/dist` exists, Flask serves the built app as well as the API.

```bash
cd frontend && npm ci && npm run build
cd ../backend && pip install -r requirements.txt
flask --app wsgi init-db
gunicorn wsgi:app --bind 0.0.0.0:8000
```

Environment variables (see `backend/.env.example`):

| Variable | Purpose |
| --- | --- |
| `SECRET_KEY` | Signs login tokens. Required. Changing it signs everyone out. |
| `DATABASE_URL` | PostgreSQL connection string. |
| `ALLOW_REGISTRATION` | Set to `false` after creating the shop account, so nobody else can sign up. |
| `CORS_ORIGINS` | Only when the frontend is hosted on another origin. Then also build the frontend with `VITE_API_URL` pointing at the API (for example `https://api.example.com/api`). |

Serve it over HTTPS. To reset a forgotten password: `flask --app wsgi set-password someone@example.com`.

## How it fits together

- `backend/app/models.py`: the five tables. A measurement record stores its own copy of each label and value in `measurement_record_values`, so old records never change when the garment templates do.
- `backend/app/measurements.py`: saving always inserts a new record; editing changes only the record being edited.
- `backend/app/export_docx.py`: builds the Word file.
- `frontend/src/garments.js`: the standard fields for each garment.
- `frontend/src/components/MeasurementSheet.vue`: the A4 sheet. The PDF, PNG and JPG are pictures of it, made in the browser (`frontend/src/exporter.js`); printing shows only this sheet (print rules in `frontend/src/css/app.css`).

Progress and known limits are in `IMPLEMENT.md`.
