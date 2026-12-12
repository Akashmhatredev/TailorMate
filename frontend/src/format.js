const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
const pad = (n) => String(n).padStart(2, '0')

/** "2026-12-01" -> "01 Dec 2026". Plain dates are not shifted by the time zone. */
export function formatDate(isoDate) {
  if (!isoDate) return ''
  const [year, month, day] = isoDate.split('-')
  return `${day} ${MONTHS[Number(month) - 1]} ${year}`
}

/** A full timestamp from the server, shown as a date in the device's time zone. */
export function formatStamp(iso) {
  if (!iso) return ''
  const d = new Date(iso)
  return `${pad(d.getDate())} ${MONTHS[d.getMonth()]} ${d.getFullYear()}`
}

export function today() {
  const d = new Date()
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

/** 14.5 -> "14.5", 14 -> "14", empty -> a dash. */
export function formatValue(value) {
  return value === null || value === undefined || value === '' ? '—' : String(Number(value))
}

export function unitName(unit) {
  return unit === 'cm' ? 'Centimetres' : 'Inches'
}

/** Same naming as the Word file the server builds: Priya-Sharma-Blouse-2026-12-01 */
export function fileName(record, customer) {
  return `${customer.name} ${record.garment_name} ${record.measured_on}`
    .replace(/[\\/:*?"<>|\u0000-\u001f]/g, '')
    .trim()
    .replace(/\s+/g, '-')
}

export function initial(name) {
  return (name || '?').trim().charAt(0).toUpperCase()
}
