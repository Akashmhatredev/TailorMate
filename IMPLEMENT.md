# TailorMate: implementation checklist

## Before the migration (2026-12-12)

Two folders: `frontend/` (Vue 3, Quasar, Vite, Axios) and `backend/` (Flask, SQLAlchemy, PostgreSQL, python-docx). The frontend called Flask's REST API under `/api`; login used a signed token from Flask; the Word file was built on the server. Tables: `users`, `customers`, `measurement_records`, `measurement_record_values`, `shop_settings`.

## Migration to Supabase and Vercel

- [x] Frontend moved to the repository root in the target layout (history kept with `git mv`); `frontend/` and `backend/` are gone
- [x] Flask, SQLAlchemy, Axios and every Python file removed; no server of our own remains
- [x] `src/services/supabase.js` reads `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`; with either missing the sign-in screen says what to add
- [x] Service modules replace the REST calls: `authService`, `customerService`, `measurementService`, `settingsService`, `exportService`
- [x] `supabase/schema.sql`: `customers`, `measurement_records` (JSONB snapshot), `shop_settings`, with keys, indexes, constraints, `updated_at` triggers
- [x] Row Level Security on all three tables, with select / insert / update / delete policies limited to the row's owner
- [x] Supabase Auth: email + password sign-in, sign-up, sign-out, saved session, protected routes, reaction to sign-out and expiry
- [x] Word export moved to the browser (`docx`); PDF, PNG, JPG and print unchanged
- [x] `vercel.json` (Vite, `npm run build`, `dist`, SPA rewrite), `.env.example`, `.gitignore`
- [x] README rewritten with the Supabase and Vercel steps

## Features kept

- [x] Dashboard: totals, recently added customers, quick add, type-ahead search
- [x] Customers: add, edit, delete, search by name or number, paged list, profile
- [x] Measurements: Blouse, Kurti, Salwar / Pant, Custom; extra named rows; inches or centimetres; optional fields; decimals (14.5) or fractions (14 1/2, 34 1/3, 28 3/4) from a ½ picker in each field, shown as entered on the sheet, history, compare and every export
- [x] History: every save is a new record; view, filter by garment, edit, duplicate, delete, compare two
- [x] A4 sheet: PDF, Word, PNG, JPG, print, from the sheet screen and the history list
- [x] Desktop sidebar, phone bottom navigation

## What was tested, and how

- [x] `npm test`: 26 tests pass. The real `schema.sql` runs in an in-memory Postgres; they cover RLS between two users, signed-out access, ownership, snapshots, cascades and constraints, plus the validation rules and fraction parsing.
- [x] Fractions (2026-12-13): 26 browser checks on the picker, typed fractions, sheet, history, edit, compare, Word, PDF/PNG, centimetres and phone layout. Field names fit from 360 px wide; below that the two longest (Sleeve Length, Sleeve Round) are cut short.
- [x] `npm run build` succeeds, with and without the environment variables.
- [x] Browser pass in Chrome, 88 checks, on the dev server and on the production build: sign-up, sign-in, session after reload, every screen, all five exports (including the contents of the Word file), print layout, phone layout, a second account that cannot see the first one's data, sign-up with email confirmation on, and sign-ups disabled.
- [ ] **Not yet run against a real Supabase project.** No credentials were available, so the browser pass used a local stand-in for Supabase's HTTP API, with the app's real Supabase SDK in front of it and real Postgres enforcing `schema.sql` behind it. Supabase's own auth and API servers have not seen this app yet: do one pass through sign-up, a customer, a measurement and each export after step 5 of the README.

## Data migration

None needed. The old local database (`tailormate`) was checked on 2026-12-12 and every table was empty. It has not been dropped; remove it when you no longer want it: `dropdb tailormate && dropdb tailormate_test`.

## Known limits

- No "forgot password" screen. A recovery email from the Supabase dashboard signs the user in, but the app has no screen to choose a new password.
- The PDF is a picture of the sheet, so its text cannot be selected. Use the Word file when the text needs editing.
- Customer search treats `*` as "anything".
- The validation in `src/utils/validation.js` runs in the browser; the database enforces ownership and the basic shape of every row, not every rule (for example, two measurements with the same name).

## Not built (out of scope)

Orders, payments, billing, inventory, employees, accounting, reporting, roles.
