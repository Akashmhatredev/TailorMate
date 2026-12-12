import { createClient } from '@supabase/supabase-js'

export const supabaseUrl = import.meta.env.VITE_SUPABASE_URL
export const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY

// False until both values are set (.env locally, project settings on Vercel).
// The sign-in screen then explains what to add instead of failing.
export const isConfigured = Boolean(supabaseUrl && supabaseAnonKey)

// Only the public anon key is used in the browser. What each user can reach is decided by the
// Row Level Security policies in supabase/schema.sql.
export const supabase = isConfigured ? createClient(supabaseUrl, supabaseAnonKey) : null

const OFFLINE = /failed to fetch|fetch failed|load failed|networkerror/i

/** An Error whose message is fit to show: `message`, or a connection hint when the network failed. */
export function friendly(error, message = 'Something went wrong. Please try again.') {
  if (OFFLINE.test(error?.message || '')) return new Error('Cannot reach the server. Check your connection and try again.')
  return new Error(message)
}

/** Unwraps a Supabase result: returns its data, or throws a readable error. */
export function unwrap({ data, error }, message) {
  if (error) throw friendly(error, message)
  return data
}
