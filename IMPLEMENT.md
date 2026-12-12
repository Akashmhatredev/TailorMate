# TailorMate MVP: implementation checklist

## Setup
- [x] Backend: Flask 3 + SQLAlchemy 2 (`backend/`), Python 3.10 virtualenv
- [x] Frontend: Vue 3 + Quasar 2 on Vite (`frontend/`), Axios
- [x] PostgreSQL: databases `tailormate` and `tailormate_test`, tables created with `flask init-db`

## Database
- [x] `users`, `customers`, `measurement_records`, `measurement_record_values`, `shop_settings`
- [x] Foreign keys with cascade delete, `created_at` / `updated_at` timestamps
- [x] Every customer belongs to one user; every record belongs to one customer

## Authentication
- [x] Register, sign in, sign out (hashed passwords, 30-day signed token)
- [x] Every data route requires a token and only returns the signed-in user's data
- [x] Sign-up can be closed with `ALLOW_REGISTRATION=false`
- [x] `flask set-password <email>` for a forgotten password

## Customers
- [x] Add, edit, delete (with confirmation), open profile
- [x] Search by name, mobile or alternate number; paged list
- [x] Dashboard: totals, recently added, quick add, type-ahead search

## Measurements
- [x] Blouse, Kurti, Salwar / Pant with their standard fields; Custom with free names
- [x] Extra named measurements on any garment
- [x] Inches by default, centimetres supported; optional fields; decimals to 1/8 (0.125)
- [x] Each save is a new record; labels and values are stored as a snapshot
- [x] History: view, filter by garment, edit, duplicate, delete
- [x] Compare two records side by side with the change per measurement

## Export and print
- [x] A4 measurement sheet: shop name and logo, customer, mobile, address, date, garment, values, notes
- [x] Download PDF, Word (.docx), PNG, JPG and Print, from the sheet screen and from the history list
- [x] Print shows only the sheet (no navigation), A4 with margins

## Design
- [x] Off-white background, white cards, muted pink accent, subtle borders
- [x] Desktop sidebar; phone header with bottom navigation; responsive forms

## Tests
- [x] Backend: 51 pytest tests against real PostgreSQL (auth, isolation between users, CRUD, search, history, validation, Word export, settings)
- [x] Browser: 78 end-to-end checks in Chrome against the dev servers and against the production build served by Flask (every screen, all five exports, print layout, phone layout)

## Not built (out of scope)
Orders, payments, billing, inventory, employees, accounting, reporting, roles.

## Known limits
- The PDF is a picture of the sheet, so its text cannot be selected. Use the Word file when the text needs editing.
- No email password reset and no login rate limiting. Put the app behind HTTPS, and close sign-up once the shop account exists.
- Tables are created with `db.create_all()`; there are no migrations yet. A later schema change needs one.
