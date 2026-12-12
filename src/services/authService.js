import { friendly, supabase, supabaseAnonKey, supabaseUrl } from './supabase'

// Supabase Auth error codes, in words a shop owner can act on.
const MESSAGES = {
  invalid_credentials: 'Wrong email or password.',
  user_already_exists: 'An account with this email already exists.',
  email_exists: 'An account with this email already exists.',
  email_not_confirmed: 'Confirm your email first: open the link that was sent to you, then sign in.',
  email_address_invalid: 'Enter a valid email address.',
  validation_failed: 'Enter a valid email address and password.',
  signup_disabled: 'Sign-up is closed.',
  weak_password: 'Choose a stronger password.',
  over_request_rate_limit: 'Too many attempts. Wait a minute and try again.',
  over_email_send_rate_limit: 'Too many attempts. Wait a minute and try again.',
}

const authError = (error) => friendly(error, MESSAGES[error.code] || error.message)

export async function signIn(email, password) {
  const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password })
  if (error) throw authError(error)
}

/**
 * Creates the account. Returns true when the user is signed in straight away, or false when
 * the Supabase project asks for the email to be confirmed first.
 */
export async function signUp({ name, shop_name, email, password }) {
  const { data, error } = await supabase.auth.signUp({
    email: email.trim(),
    password,
    // Kept on the account; the shop name seeds shop_settings on first sign-in.
    options: { data: { name: name.trim(), shop_name: (shop_name || '').trim() } },
  })
  if (error) throw authError(error)
  return Boolean(data.session)
}

/** Signs this device out. The saved session is removed even when the network is down. */
export async function signOut() {
  await supabase.auth.signOut({ scope: 'local' })
}

/** Whether new accounts can be created ("Allow new users to sign up" in the Supabase dashboard). */
export async function signUpOpen() {
  try {
    const response = await fetch(`${supabaseUrl}/auth/v1/settings`, { headers: { apikey: supabaseAnonKey } })
    return (await response.json()).disable_signup !== true
  } catch {
    return true
  }
}
