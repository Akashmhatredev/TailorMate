# TailorMate

Customer and measurement records for a women's tailoring shop. Add customers, record blouse, kurti, salwar or custom measurements, keep every past record, and download or print a clean A4 measurement sheet.

One Vue app, with Supabase as the backend and Vercel for hosting. There is no server of our own.

- **App:** Vue 3, Quasar 2, Vite (JavaScript)
- **Backend:** Supabase (Postgres, Auth, Row Level Security) through `@supabase/supabase-js`
- **Exports:** made in the browser (`html-to-image`, `jspdf`, `docx`)

## Set up

You need Node 24 (`.nvmrc`) and a free Supabase account.

### 1. Create a Supabase project

At [supabase.com](https://supabase.com) choose **New project**, give it a name and a database password, and pick the region closest to the shop (Mumbai for India).

### 2. Create the tables

Open **SQL Editor > New query**, paste the whole of [`supabase/schema.sql`](supabase/schema.sql) and press **Run**. It creates `customers`, `measurement_records` and `shop_settings` with Row Level Security. It is safe to run again.

### 3. Turn on email and password sign-in

Open **Authentication > Sign In / Providers** (called **Providers** in older dashboards) and check that **Email** is enabled. It is by default.

- **Confirm email** is on by default: a new account gets a confirmation link by email and can sign in only after opening it. For a single shop you can switch it off, and accounts then work straight away.
- Once the shop's account exists, switch off **Allow new users to sign up** on the same page. The app then hides "Create an account".

### 4. Add the project's URL and key

In the Supabase dashboard open **Project Settings > API** and copy the **Project URL** and the **anon** public key (newer dashboards call it the **publishable** key).

```bash
cp .env.example .env
```

```
VITE_SUPABASE_URL=https://your-project-ref.supabase.co
VITE_SUPABASE_ANON_KEY=your-anon-public-key
```

Never put the `service_role` (secret) key in this file or anywhere in the app. Everything prefixed `VITE_` is shipped to the browser.

### 5. Run it

```bash
npm install
npm run dev        # http://localhost:9000
```

Create an account on the sign-in screen, then add the shop's name and logo under Settings.

## Deploy to Vercel

### 6. Push to GitHub

```bash
git add -A
git commit -m "feat: move to Supabase and Vercel"
git push origin main
```

### 7. Import the repository

At [vercel.com](https://vercel.com) choose **Add New > Project** and import the GitHub repository. Leave the root directory as `./`. `vercel.json` already sets the framework (Vite), the build command (`npm run build`), the output folder (`dist`) and the rewrite that lets a page such as `/customers/…` be refreshed without a 404.

### 8. Add the environment variables

Before deploying, add both variables under **Environment Variables** (later: **Settings > Environment Variables**), for Production and Preview:

- `VITE_SUPABASE_URL`
- `VITE_SUPABASE_ANON_KEY`

They are read when the app is built, so redeploy after changing them.

### 9. Deploy

Press **Deploy**. Then, in Supabase under **Authentication > URL Configuration**, set **Site URL** to the Vercel address (for example `https://tailormate.vercel.app`) so confirmation emails lead back to the app.

If the sign-in screen says the app is not connected to Supabase, the two variables are missing from that build.

## Tests

```bash
npm test          # 26 tests, no Supabase project or network needed
npm run build     # production build into dist/
```

`tests/schema.test.mjs` applies `supabase/schema.sql` to an in-memory Postgres and checks Row Level Security (one user cannot read or change another's rows, signed-out visitors can do nothing), ownership, history snapshots, cascades and constraints. `tests/validation.test.mjs` covers the checks made before saving.

## How it fits together

```
public/                 icons and web manifest
src/
  assets/app.css        colours, Quasar overrides, print rules
  components/
    customers/          add/edit dialog, type-ahead search
    measurements/       the A4 sheet, compare dialog, off-screen export copy
  layouts/MainLayout.vue
  pages/                Login, Dashboard, Customers, CustomerDetails,
                        MeasurementForm, MeasurementView, Settings
  router/index.js       routes; every screen except sign-in needs a signed-in user
  services/             all Supabase calls (auth, customers, measurements, settings) and exports
  stores/session.js     who is signed in, and their shop settings
  utils/                garment field lists, formatting, validation
supabase/schema.sql     tables, constraints, indexes and RLS policies
tests/                  schema/RLS and validation tests
```

- A measurement record stores its sheet as one JSON snapshot (`measurements`: garment name, unit, and each label with its value), so old records never change when the garment lists in `src/utils/garments.js` do. A value entered as a fraction also keeps it (`"fraction": "1/2"`), so it is shown as 14½ rather than 14.5; `src/utils/measure.js` reads and writes these.
- Saving always inserts a new record; editing changes only the record being edited.
- The shop logo is shrunk in the browser and stored in `shop_settings.logo_url` as a small data URL, so no Storage bucket is needed.
- The PDF, PNG and JPG are pictures of the sheet; the Word file is built with `docx`; printing shows only the sheet.

## Good to know

- Deleting a user in the Supabase dashboard also deletes all of that user's customers and measurements.
- There is no "forgot password" screen yet. See `IMPLEMENT.md` for this and the other known limits.
