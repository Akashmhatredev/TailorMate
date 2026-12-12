// Measurement values as a tailor writes them: 14, 14.5, or a whole number and a fraction (14 1/2).
//
// A saved value is { value: 14.5, fraction: '1/2' }. `value` is the number (three decimals) used for
// comparing; `fraction` is present only when the value was entered with a fraction, so the sheet shows
// it the same way. Values entered as decimals, and all older records, have no `fraction`.

// Offered by the picker next to each measurement, smallest first.
export const FRACTIONS = ['1/8', '1/4', '1/3', '3/8', '1/2', '5/8', '2/3', '3/4', '7/8']

const GLYPHS = { '⅛': '1/8', '¼': '1/4', '⅓': '1/3', '⅜': '3/8', '½': '1/2', '⅝': '5/8', '⅔': '2/3', '¾': '3/4', '⅞': '7/8' }
const MAX = 1000 // values must stay below this
const round3 = (x) => Math.round(x * 1000) / 1000
const gcd = (a, b) => (b ? gcd(b, a % b) : a)

/**
 * Typed text (or a number) to a measurement.
 * Returns null when empty, { value } or { value, fraction } when valid,
 * and { error: 'format' | 'range' } when it is not a usable measurement.
 * Accepts 14, 14.5, 14,5, 14 1/2, 14-1/2, 14½ and 1/2.
 */
export function parseMeasure(raw) {
  if (raw === null || raw === undefined) return null
  if (typeof raw !== 'string' && typeof raw !== 'number') return { error: 'format' }
  let text = String(raw).trim()
  if (!text) return null
  for (const [glyph, ascii] of Object.entries(GLYPHS)) text = text.replaceAll(glyph, ` ${ascii}`)
  text = text.trim().replace(',', '.').replace(/\s*\/\s*/g, '/')

  if (/^\d+(\.\d+)?$/.test(text)) {
    const value = Number(text)
    return value < MAX ? { value: round3(value) } : { error: 'range' }
  }

  const match = text.match(/^(?:(\d+)[\s-]+)?(\d+)\/(\d+)$/)
  if (!match) return { error: 'format' }
  const whole = Number(match[1] || 0)
  let [n, d] = [Number(match[2]), Number(match[3])]
  if (n < 1 || d < 2 || d > 64 || n >= d) return { error: 'format' }
  const g = gcd(n, d)
  ;[n, d] = [n / g, d / g]
  const value = whole + n / d
  return value < MAX ? { value: round3(value), fraction: `${n}/${d}` } : { error: 'range' }
}

/** The whole-number part and the fraction of a saved item, for showing it: { whole: '14', fraction: '1/2' }. */
export function measureParts(item) {
  if (!item || item.value === null || item.value === undefined || item.value === '') return null
  const fraction = /^\d+\/\d+$/.test(item.fraction || '') ? item.fraction : ''
  if (!fraction) return { whole: String(Number(item.value)), fraction: '' }
  const [n, d] = fraction.split('/').map(Number)
  const whole = Math.round(Number(item.value) - n / d)
  return { whole: whole > 0 ? String(whole) : '', fraction }
}

/** A saved item as plain text: "14 1/2", "14.5", or a dash when empty. */
export function formatMeasure(item) {
  const parts = measureParts(item)
  if (!parts) return '—'
  return [parts.whole, parts.fraction].filter(Boolean).join(' ')
}

/** The text that puts a saved item back into an input box ('' when empty). */
export function measureInput(item) {
  return measureParts(item) ? formatMeasure(item) : ''
}

/**
 * The text for a field after a fraction is picked: keeps the whole number that is there and
 * replaces any fraction or decimal part. An empty `fraction` leaves just the whole number.
 */
export function withFraction(text, fraction) {
  const parsed = parseMeasure(text)
  let whole = 0
  if (parsed && !parsed.error) {
    const part = parsed.fraction ? parsed.fraction.split('/').map(Number) : null
    whole = part ? Math.round(parsed.value - part[0] / part[1]) : Math.floor(parsed.value)
  } else {
    whole = parseInt(String(text ?? ''), 10) || 0
  }
  if (!fraction) return whole || (parsed && !parsed.error) ? String(whole) : ''
  return whole ? `${whole} ${fraction}` : fraction
}

/**
 * A difference such as +0.75, written as a fraction (+3/4, -1 1/2) when it is one and `asFraction`
 * is set; otherwise as a decimal with up to three places.
 */
export function formatChange(diff, asFraction) {
  const sign = diff > 0 ? '+' : '−'
  const size = Math.abs(diff)
  if (asFraction) {
    const whole = Math.floor(size + 0.0015)
    const rest = size - whole
    if (rest < 0.0015) return `${sign}${whole}`
    for (const d of [2, 3, 4, 6, 8, 16]) {
      const n = Math.round(rest * d)
      if (n > 0 && n < d && Math.abs(rest - n / d) < 0.0015) {
        const g = gcd(n, d)
        const fraction = `${n / g}/${d / g}`
        return `${sign}${whole ? `${whole} ${fraction}` : fraction}`
      }
    }
  }
  return `${sign}${round3(size)}`
}
