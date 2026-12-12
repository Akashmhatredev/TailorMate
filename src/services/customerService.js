import { cleanCustomer } from '../utils/validation'
import { friendly, supabase, unwrap } from './supabase'

// Each customer comes back with how many measurement records they have.
const WITH_COUNT = '*, measurement_records(count)'
const withCount = ({ measurement_records, ...customer }) => ({
  ...customer,
  records_count: measurement_records?.[0]?.count ?? 0,
})

/**
 * Search filter in PostgREST's or=() syntax: the name, or either phone number when the text
 * looks like one. The text is matched literally: LIKE wildcards are escaped and the value is
 * quoted, so commas, brackets or quotes typed by the user cannot change the filter.
 */
function searchFilter(text) {
  const contains = (value) => `"%${value.replace(/[\\%_]/g, '\\$&').replace(/[\\"]/g, '\\$&')}%"`
  const parts = [`name.ilike.${contains(text)}`]
  const digits = text.replace(/\D/g, '')
  if (digits && /^[\d\s\-+().]+$/.test(text)) {
    parts.push(`phone.like.${contains(digits)}`, `alternate_phone.like.${contains(digits)}`)
  }
  return parts.join(',')
}

/** One page of customers, A to Z (or newest first with sort: 'recent'), with the total count. */
export async function listCustomers({ q = '', page = 1, perPage = 20, sort = 'name' } = {}) {
  let query = supabase.from('customers').select(WITH_COUNT, { count: 'exact' })
  if (q.trim()) query = query.or(searchFilter(q.trim()))
  query = sort === 'recent' ? query.order('created_at', { ascending: false }) : query.order('sort_name')

  const from = (page - 1) * perPage
  const { data, error, count } = await query.order('id').range(from, from + perPage - 1)
  // Asking for a page past the end (the last row of the last page was just deleted) is not an error.
  if (error?.code === 'PGRST103') return { items: [], total: 0 }
  if (error) throw friendly(error)
  return { items: data.map(withCount), total: count }
}

export async function getCustomer(id) {
  return unwrap(await supabase.from('customers').select('*').eq('id', id).single(), 'Customer not found.')
}

export async function createCustomer(fields) {
  return unwrap(await supabase.from('customers').insert(cleanCustomer(fields)).select().single(), 'Could not save the customer. Please try again.')
}

export async function updateCustomer(id, fields) {
  return unwrap(
    await supabase.from('customers').update(cleanCustomer(fields)).eq('id', id).select().single(),
    'Could not save the customer. Please try again.',
  )
}

/** Deletes the customer and, through the database, all of their measurement records. */
export async function deleteCustomer(id) {
  unwrap(await supabase.from('customers').delete().eq('id', id), 'Could not delete the customer. Please try again.')
}

export async function getDashboard() {
  const [customers, measurements, recent] = await Promise.all([
    supabase.from('customers').select('id', { count: 'exact', head: true }),
    supabase.from('measurement_records').select('id', { count: 'exact', head: true }),
    supabase.from('customers').select(WITH_COUNT).order('created_at', { ascending: false }).limit(5),
  ])
  for (const result of [customers, measurements, recent]) if (result.error) throw friendly(result.error)
  return {
    total_customers: customers.count,
    total_measurements: measurements.count,
    recent_customers: recent.data.map(withCount),
  }
}
