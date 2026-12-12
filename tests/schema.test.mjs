// Applies supabase/schema.sql to an in-memory Postgres (PGlite) and checks the rules that protect
// the data: Row Level Security, ownership, history snapshots, cascades and constraints.
// Run with `npm test`. No Supabase project or network is needed.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { before, test } from 'node:test'
import { PGlite } from '@electric-sql/pglite'

const schema = readFileSync(new URL('../supabase/schema.sql', import.meta.url), 'utf8')

// The parts of Supabase the schema relies on: the two API roles, auth.users and auth.uid().
const SUPABASE = `
  create role anon nologin;
  create role authenticated nologin;
  create schema auth;
  create table auth.users (id uuid primary key default gen_random_uuid(), email text);
  create function auth.uid() returns uuid language sql stable as $$
    select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid
  $$;
  grant usage on schema auth, public to anon, authenticated;
`

const TABLES = ['customers', 'measurement_records', 'shop_settings']
const BLOUSE = {
  garment_name: 'Blouse',
  unit: 'in',
  values: [
    { label: 'Length', value: 14.5 },
    { label: 'Upper Bust', value: null },
    { label: 'Dart point', value: 9.125 },
  ],
}

let db
let asha // two shop owners
let meera

/** Runs one statement the way the Supabase API would for that user (or for a signed-out visitor). */
function as(user, sql, params = []) {
  return db.transaction(async (tx) => {
    await tx.exec(`set local role ${user ? 'authenticated' : 'anon'}`)
    await tx.query(`select set_config('request.jwt.claim.sub', $1, true)`, [user ?? ''])
    return (await tx.query(sql, params)).rows
  })
}

const addCustomer = async (user, name = 'Priya Sharma', phone = '9876543210') =>
  (await as(user, `insert into customers (name, phone) values ($1, $2) returning *`, [name, phone]))[0]

const addRecord = async (user, customerId, measurements = BLOUSE, type = 'blouse') =>
  (
    await as(user, `insert into measurement_records (customer_id, garment_type, measurement_date, measurements) values ($1, $2, '2026-12-01', $3) returning *`, [
      customerId,
      type,
      JSON.stringify(measurements),
    ])
  )[0]

before(async () => {
  db = new PGlite()
  await db.exec(SUPABASE)
  await db.exec(schema)
  const users = await db.query(`insert into auth.users (email) values ('asha@example.com'), ('meera@example.com') returning id`)
  ;[asha, meera] = users.rows.map((row) => row.id)
})

test('the schema can be run again without losing data', async () => {
  const customer = await addCustomer(asha, 'Kept Customer')
  await db.exec(schema)
  const rows = await as(asha, `select name from customers where id = $1`, [customer.id])
  assert.deepEqual(rows, [{ name: 'Kept Customer' }])
  await as(asha, `delete from customers where id = $1`, [customer.id])
})

test('every table has RLS on, with a policy for each of select, insert, update and delete', async () => {
  for (const table of TABLES) {
    const { rows } = await db.query(`select relrowsecurity from pg_class where oid = $1::regclass`, [`public.${table}`])
    assert.equal(rows[0].relrowsecurity, true, `${table} has RLS enabled`)
    const policies = await db.query(`select cmd, roles::text from pg_policies where schemaname = 'public' and tablename = $1 order by cmd`, [table])
    assert.deepEqual(
      policies.rows.map((p) => p.cmd),
      ['DELETE', 'INSERT', 'SELECT', 'UPDATE'],
      `${table} policies`,
    )
    for (const policy of policies.rows) assert.equal(policy.roles, '{authenticated}')
  }
})

test('a signed-out visitor can read and write nothing', async () => {
  await addCustomer(asha)
  for (const table of TABLES) {
    await assert.rejects(as(null, `select * from ${table}`), /permission denied/)
    await assert.rejects(as(null, `delete from ${table}`), /permission denied/)
  }
  await assert.rejects(as(null, `insert into customers (name, phone) values ('X', '9999999999')`), /permission denied/)
  await as(asha, `delete from customers`)
})

test('customers belong to the user who added them, and nobody else can see or change them', async () => {
  const customer = await addCustomer(asha)
  assert.equal(customer.user_id, asha, 'user_id is filled in from the signed-in user')

  assert.equal((await as(asha, `select * from customers`)).length, 1)
  assert.deepEqual(await as(meera, `select * from customers`), [])
  assert.deepEqual(await as(meera, `update customers set name = 'Hacked' where id = $1 returning id`, [customer.id]), [])
  assert.deepEqual(await as(meera, `delete from customers where id = $1 returning id`, [customer.id]), [])
  assert.equal((await as(asha, `select name from customers where id = $1`, [customer.id]))[0].name, 'Priya Sharma')

  // Nobody can create a row for someone else, or hand their row to someone else.
  await assert.rejects(as(meera, `insert into customers (user_id, name, phone) values ($1, 'Planted', '9999999999')`, [asha]), /row-level security/)
  await assert.rejects(as(asha, `update customers set user_id = $1 where id = $2`, [meera, customer.id]), /row-level security/)
  await as(asha, `delete from customers`)
})

test('measurement records can only be attached to your own customers', async () => {
  const customer = await addCustomer(asha)
  const record = await addRecord(asha, customer.id)
  assert.equal(record.user_id, asha)

  // Meera can neither read the record nor add one to Asha's customer, under her own name or Asha's.
  assert.deepEqual(await as(meera, `select * from measurement_records`), [])
  await assert.rejects(addRecord(meera, customer.id), /violates foreign key constraint/)
  await assert.rejects(
    as(meera, `insert into measurement_records (customer_id, user_id, garment_type, measurements) values ($1, $2, 'blouse', $3)`, [customer.id, asha, JSON.stringify(BLOUSE)]),
    /row-level security/,
  )
  assert.deepEqual(await as(meera, `update measurement_records set notes = 'x' where id = $1 returning id`, [record.id]), [])
  assert.deepEqual(await as(meera, `delete from measurement_records where id = $1 returning id`, [record.id]), [])

  // A record cannot be moved onto another user's customer either.
  const hers = await addCustomer(meera, 'Anita Desai', '9123456780')
  await assert.rejects(as(asha, `update measurement_records set customer_id = $1 where id = $2`, [hers.id, record.id]), /violates foreign key constraint/)

  assert.equal((await as(asha, `select * from measurement_records`)).length, 1)
  await as(asha, `delete from customers`)
  await as(meera, `delete from customers`)
})

test('each save is a separate record and the snapshot comes back exactly as stored', async () => {
  const customer = await addCustomer(asha)
  const first = await addRecord(asha, customer.id)
  const second = await addRecord(asha, customer.id, { ...BLOUSE, values: [{ label: 'Length', value: 15 }] })
  assert.notEqual(first.id, second.id)
  assert.deepEqual(first.measurements, BLOUSE)

  // Editing the newer record leaves the older one untouched.
  await as(asha, `update measurement_records set measurements = $1 where id = $2`, [JSON.stringify({ ...BLOUSE, unit: 'cm' }), second.id])
  const [kept] = await as(asha, `select measurements, updated_at, created_at from measurement_records where id = $1`, [first.id])
  assert.deepEqual(kept.measurements, BLOUSE)
  assert.deepEqual(kept.updated_at, kept.created_at)
  assert.equal((await as(asha, `select * from measurement_records where customer_id = $1`, [customer.id])).length, 2)
  await as(asha, `delete from customers`)
})

test('deleting a customer deletes their records; deleting a user deletes everything of theirs', async () => {
  const customer = await addCustomer(asha)
  const other = await addCustomer(asha, 'Anita Desai', '9123456780')
  await addRecord(asha, customer.id)
  await addRecord(asha, other.id)

  await as(asha, `delete from customers where id = $1`, [customer.id])
  const left = await as(asha, `select customer_id from measurement_records`)
  assert.deepEqual(left, [{ customer_id: other.id }])

  const { rows } = await db.query(`insert into auth.users (email) values ('gone@example.com') returning id`)
  const gone = rows[0].id
  const theirs = await addCustomer(gone, 'Temp', '9000000000')
  await addRecord(gone, theirs.id)
  await as(gone, `insert into shop_settings (shop_name) values ('Temp shop')`)
  await db.query(`delete from auth.users where id = $1`, [gone])
  for (const table of TABLES) {
    const count = await db.query(`select count(*)::int as n from ${table} where user_id = $1`, [gone])
    assert.equal(count.rows[0].n, 0, `${table} rows of a deleted user`)
  }
  await as(asha, `delete from customers`)
})

test('updated_at moves forward when a row changes', async () => {
  const customer = await addCustomer(asha)
  await new Promise((resolve) => setTimeout(resolve, 15))
  const [changed] = await as(asha, `update customers set notes = 'Prefers cotton lining' where id = $1 returning created_at, updated_at`, [customer.id])
  assert.ok(changed.updated_at > changed.created_at)
  await as(asha, `delete from customers`)
})

test('each user has one shop_settings row that only they can read', async () => {
  await as(asha, `insert into shop_settings (shop_name, default_unit) values ('Asha Boutique', 'cm')`)
  await assert.rejects(as(asha, `insert into shop_settings (shop_name) values ('Second')`), /duplicate key/)
  assert.deepEqual(await as(meera, `select * from shop_settings`), [])
  assert.deepEqual(await as(meera, `update shop_settings set shop_name = 'Hacked' returning id`), [])
  assert.equal((await as(asha, `select shop_name from shop_settings`))[0].shop_name, 'Asha Boutique')
  await as(asha, `delete from shop_settings`)
})

test('customers can be listed A to Z regardless of capital letters', async () => {
  for (const [name, phone] of [['zara', '9000000001'], ['Anita', '9000000002'], ['meena', '9000000003'], ['Bela', '9000000004']]) {
    await addCustomer(asha, name, phone)
  }
  const rows = await as(asha, `select name from customers order by sort_name`)
  assert.deepEqual(rows.map((row) => row.name), ['Anita', 'Bela', 'meena', 'zara'])
  await as(asha, `delete from customers`)
})

test('the database refuses bad data even if the app is bypassed', async () => {
  const customer = await addCustomer(asha)
  const bad = (sql, params) => assert.rejects(as(asha, sql, params), /violates check constraint|invalid input|null value/, sql)

  await bad(`insert into customers (name, phone) values ('   ', '9876543210')`)
  await bad(`insert into customers (name, phone) values ('Priya', '98765 43210')`)
  await bad(`insert into customers (name, phone) values ('Priya', '12345')`)
  await bad(`insert into customers (name, phone, alternate_phone) values ('Priya', '9876543210', 'nope')`)
  await bad(`insert into customers (name, phone) values ($1, '9876543210')`, ['P'.repeat(121)])

  const record = (measurements, type = 'blouse') =>
    bad(`insert into measurement_records (customer_id, garment_type, measurements) values ($1, $2, $3)`, [customer.id, type, JSON.stringify(measurements)])
  await record(BLOUSE, 'saree')
  await record({ ...BLOUSE, unit: 'mm' })
  await record({ ...BLOUSE, garment_name: '' })
  await record({ ...BLOUSE, values: [] })
  await record({ ...BLOUSE, values: 'none' })
  await record({ ...BLOUSE, values: Array.from({ length: 41 }, (_, i) => ({ label: `M${i}`, value: 1 })) })
  await record([1, 2, 3])

  await bad(`insert into shop_settings (default_unit) values ('ft')`)
  await bad(`insert into shop_settings (logo_url) values ('https://example.com/logo.svg')`)
  await bad(`insert into shop_settings (phone) values ('abc')`)
  await as(asha, `delete from customers`)
})
