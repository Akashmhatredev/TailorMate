// Checks that run before anything is saved. They tidy the input into exactly what the database
// stores and throw an Error whose message can be shown to the user. The database repeats the
// important rules as constraints (supabase/schema.sql).
import { GARMENTS, MAX_VALUES } from './garments.js'

const UNITS = ['in', 'cm']
const MAX_LOGO_CHARS = 400000 // about 300 KB of image; logos are shrunk well below this before upload

function text(value, label, max, required = false) {
  const clean = String(value ?? '').trim()
  if (!clean) {
    if (required) throw new Error(`${label} is required.`)
    return null
  }
  if (clean.length > max) throw new Error(`${label} must be ${max} characters or fewer.`)
  return clean
}

/** Phone numbers are stored without spaces or dashes, so searching by digits always matches. */
function phone(value, label, required = false) {
  const clean = text(value, label, 30, required)
  if (clean === null) return null
  const digits = clean.replace(/[\s\-().]/g, '')
  if (!/^\+?\d{7,15}$/.test(digits)) throw new Error(`${label} must be 7 to 15 digits.`)
  return digits
}

function measure(raw, label) {
  if (raw === null || raw === undefined || raw === '') return null
  const typed = String(raw).trim().replace(',', '.')
  if (!/^\d+(\.\d+)?$/.test(typed)) throw new Error(`${label} must be a number.`)
  const value = Number(typed)
  if (value >= 1000) throw new Error(`${label} must be between 0 and 999.`)
  return Math.round(value * 1000) / 1000 // three decimals, so 1/8 inch (0.125) is kept exactly
}

export function cleanCustomer(fields) {
  return {
    name: text(fields.name, 'Customer name', 120, true),
    phone: phone(fields.phone, 'Mobile number', true),
    alternate_phone: phone(fields.alternate_phone, 'Alternate number'),
    address: text(fields.address, 'Address', 500),
    notes: text(fields.notes, 'Notes', 2000),
  }
}

/** Rows of { label, value }. Blank values are kept (optional fields); fully blank rows are dropped. */
export function cleanValues(raw) {
  if (!Array.isArray(raw)) throw new Error('Measurements must be a list.')
  if (raw.length > MAX_VALUES) throw new Error(`A record can hold at most ${MAX_VALUES} measurements.`)
  const rows = []
  const seen = new Set()
  for (const item of raw) {
    const label = text(item?.label, 'Measurement name', 80)
    if (label === null) {
      if (measure(item?.value, 'Measurement') !== null) throw new Error('Give every measurement a name.')
      continue
    }
    if (seen.has(label.toLowerCase())) throw new Error(`"${label}" is listed twice.`)
    seen.add(label.toLowerCase())
    rows.push({ label, value: measure(item.value, label) })
  }
  if (!rows.some((row) => row.value !== null)) throw new Error('Enter at least one measurement.')
  return rows
}

/** A measurement form turned into a measurement_records row (without ids). */
export function cleanRecord(form) {
  const garment = GARMENTS.find((g) => g.key === form.garment_type)
  if (!garment) throw new Error('Choose a garment type.')
  if (!UNITS.includes(form.unit)) throw new Error('Unit must be in or cm.')
  const date = String(form.measurement_date ?? '')
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || Number.isNaN(Date.parse(date))) throw new Error('Measurement date is not valid.')
  // A standard garment always takes its own label; only Custom is named by the user.
  const customName = garment.key === 'custom' ? text(form.garment_name, 'Garment name', 80) : null

  return {
    garment_type: garment.key,
    measurement_date: date,
    notes: text(form.notes, 'Notes', 2000),
    // Snapshot of the labels, values and unit as measured. It is stored whole, so later changes
    // to the garment lists never alter this record.
    measurements: { garment_name: customName || garment.label, unit: form.unit, values: cleanValues(form.values) },
  }
}

export function cleanShop(form) {
  if (!UNITS.includes(form.default_unit)) throw new Error('Unit must be in or cm.')
  const logo = form.logo_url || null
  if (logo !== null) {
    if (typeof logo !== 'string' || !/^data:image\/(png|jpeg);base64,/.test(logo)) throw new Error('Logo must be a PNG or JPG image.')
    if (logo.length > MAX_LOGO_CHARS) throw new Error('Logo is too large. Use an image under 300 KB.')
  }
  return {
    shop_name: text(form.shop_name, 'Shop name', 120) || '',
    phone: phone(form.phone, 'Phone'),
    address: text(form.address, 'Address', 500),
    logo_url: logo,
    default_unit: form.default_unit,
  }
}
