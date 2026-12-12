-- TailorMate database for Supabase.
--
-- Run this whole file once in the Supabase dashboard: SQL Editor > New query > paste > Run.
-- It is safe to run again: nothing is dropped and existing rows are kept.
--
-- Every table has Row Level Security on. A signed-in user can only read and change rows whose
-- user_id is their own; people who are not signed in can do nothing.

-- ---------------------------------------------------------------------------------------------
-- Helpers
-- ---------------------------------------------------------------------------------------------

create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- ---------------------------------------------------------------------------------------------
-- customers
-- ---------------------------------------------------------------------------------------------

create table if not exists public.customers (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 1 and 120),
  -- Filled in by the database. Lets the app list customers A to Z regardless of capital letters.
  sort_name text generated always as (lower(name)) stored,
  -- Stored without spaces or dashes (optional leading +), so searching by digits always matches.
  phone text not null check (phone ~ '^\+?[0-9]{7,15}$'),
  alternate_phone text check (alternate_phone ~ '^\+?[0-9]{7,15}$'),
  address text check (char_length(address) <= 500),
  notes text check (char_length(notes) <= 2000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  -- Lets measurement_records point at "this customer of this user" (see its foreign key).
  unique (id, user_id)
);

create index if not exists customers_user_created_idx on public.customers (user_id, created_at desc);
create index if not exists customers_user_name_idx on public.customers (user_id, sort_name);

-- ---------------------------------------------------------------------------------------------
-- measurement_records
-- ---------------------------------------------------------------------------------------------

create table if not exists public.measurement_records (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid not null,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  garment_type text not null check (garment_type in ('blouse', 'kurti', 'salwar', 'custom')),
  measurement_date date not null default current_date,
  -- Snapshot of the sheet as it was measured:
  --   { "garment_name": "Blouse", "unit": "in",
  --     "values": [ { "label": "Length", "value": 14.5, "fraction": "1/2" },
  --                 { "label": "Waist", "value": 28.25 }, { "label": "Upper Bust", "value": null } ] }
  -- "fraction" is there only when the value was entered as a fraction (14 1/2), so it is shown that way.
  -- Labels are copied in, so changing the garment lists in the app never alters an old record.
  measurements jsonb not null,
  notes text check (char_length(notes) <= 2000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  -- The customer must exist and belong to the same user. Deleting a customer deletes their records.
  constraint measurement_records_customer_fkey
    foreign key (customer_id, user_id) references public.customers (id, user_id) on delete cascade,
  constraint measurement_records_snapshot_check check (
    jsonb_typeof(measurements) = 'object'
    and measurements ->> 'unit' in ('in', 'cm')
    and char_length(measurements ->> 'garment_name') between 1 and 80
    and case
      when jsonb_typeof(measurements -> 'values') = 'array'
        then jsonb_array_length(measurements -> 'values') between 1 and 40
      else false
    end
  )
);

create index if not exists measurement_records_customer_idx
  on public.measurement_records (customer_id, measurement_date desc, created_at desc);
create index if not exists measurement_records_user_idx on public.measurement_records (user_id);

-- ---------------------------------------------------------------------------------------------
-- shop_settings (one row per user)
-- ---------------------------------------------------------------------------------------------

create table if not exists public.shop_settings (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique default auth.uid() references auth.users (id) on delete cascade,
  shop_name text not null default '' check (char_length(shop_name) <= 120),
  phone text check (phone ~ '^\+?[0-9]{7,15}$'),
  address text check (char_length(address) <= 500),
  -- The logo as a small PNG/JPEG data URL (the app shrinks it before saving), so no Storage
  -- bucket is needed and the logo always works in the PDF, image and Word exports.
  logo_url text check (logo_url ~ '^data:image/(png|jpeg);base64,' and char_length(logo_url) <= 400000),
  default_unit text not null default 'in' check (default_unit in ('in', 'cm')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------------------------
-- updated_at triggers
-- ---------------------------------------------------------------------------------------------

drop trigger if exists customers_set_updated_at on public.customers;
create trigger customers_set_updated_at
  before update on public.customers
  for each row execute function public.set_updated_at();

drop trigger if exists measurement_records_set_updated_at on public.measurement_records;
create trigger measurement_records_set_updated_at
  before update on public.measurement_records
  for each row execute function public.set_updated_at();

drop trigger if exists shop_settings_set_updated_at on public.shop_settings;
create trigger shop_settings_set_updated_at
  before update on public.shop_settings
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------------------------
-- Row Level Security: each user sees and changes only their own rows
-- ---------------------------------------------------------------------------------------------

alter table public.customers enable row level security;
alter table public.measurement_records enable row level security;
alter table public.shop_settings enable row level security;

-- Only signed-in users get table access at all; the policies below then narrow it to their rows.
revoke all on public.customers, public.measurement_records, public.shop_settings from anon;
grant select, insert, update, delete
  on public.customers, public.measurement_records, public.shop_settings
  to authenticated;

drop policy if exists "customers: read own" on public.customers;
create policy "customers: read own" on public.customers
  for select to authenticated using (user_id = (select auth.uid()));

drop policy if exists "customers: add own" on public.customers;
create policy "customers: add own" on public.customers
  for insert to authenticated with check (user_id = (select auth.uid()));

drop policy if exists "customers: change own" on public.customers;
create policy "customers: change own" on public.customers
  for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

drop policy if exists "customers: delete own" on public.customers;
create policy "customers: delete own" on public.customers
  for delete to authenticated using (user_id = (select auth.uid()));

drop policy if exists "measurement_records: read own" on public.measurement_records;
create policy "measurement_records: read own" on public.measurement_records
  for select to authenticated using (user_id = (select auth.uid()));

drop policy if exists "measurement_records: add own" on public.measurement_records;
create policy "measurement_records: add own" on public.measurement_records
  for insert to authenticated with check (user_id = (select auth.uid()));

drop policy if exists "measurement_records: change own" on public.measurement_records;
create policy "measurement_records: change own" on public.measurement_records
  for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

drop policy if exists "measurement_records: delete own" on public.measurement_records;
create policy "measurement_records: delete own" on public.measurement_records
  for delete to authenticated using (user_id = (select auth.uid()));

drop policy if exists "shop_settings: read own" on public.shop_settings;
create policy "shop_settings: read own" on public.shop_settings
  for select to authenticated using (user_id = (select auth.uid()));

drop policy if exists "shop_settings: add own" on public.shop_settings;
create policy "shop_settings: add own" on public.shop_settings
  for insert to authenticated with check (user_id = (select auth.uid()));

drop policy if exists "shop_settings: change own" on public.shop_settings;
create policy "shop_settings: change own" on public.shop_settings
  for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

drop policy if exists "shop_settings: delete own" on public.shop_settings;
create policy "shop_settings: delete own" on public.shop_settings
  for delete to authenticated using (user_id = (select auth.uid()));
