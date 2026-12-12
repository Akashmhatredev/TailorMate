import { cleanRecord } from '../utils/validation'
import { supabase, unwrap } from './supabase'

const SAVE_FAILED = 'Could not save the measurement. Please try again.'

// The database keeps the sheet as one JSON snapshot (garment name, unit, labelled values).
// The screens read those three as plain fields of the record.
const toRecord = ({ measurements, ...row }) => ({
  ...row,
  garment_name: measurements.garment_name,
  unit: measurements.unit,
  values: measurements.values,
})

/** A customer's records, newest first. */
export async function listRecords(customerId) {
  const rows = unwrap(
    await supabase
      .from('measurement_records')
      .select('*')
      .eq('customer_id', customerId)
      .order('measurement_date', { ascending: false })
      .order('created_at', { ascending: false }),
  )
  return rows.map(toRecord)
}

/** One record together with its customer (for the sheet and the edit form). */
export async function getRecord(id) {
  const row = unwrap(
    await supabase.from('measurement_records').select('*, customer:customers(*)').eq('id', id).single(),
    'Measurement not found.',
  )
  return toRecord(row)
}

/** Always inserts a new record; existing history is never touched. */
export async function createRecord(customerId, form) {
  const row = unwrap(
    await supabase.from('measurement_records').insert({ customer_id: customerId, ...cleanRecord(form) }).select().single(),
    SAVE_FAILED,
  )
  return toRecord(row)
}

/** Changes only the record being edited. */
export async function updateRecord(id, form) {
  const row = unwrap(await supabase.from('measurement_records').update(cleanRecord(form)).eq('id', id).select().single(), SAVE_FAILED)
  return toRecord(row)
}

export async function deleteRecord(id) {
  unwrap(await supabase.from('measurement_records').delete().eq('id', id), 'Could not delete the measurement. Please try again.')
}
