import { reactive } from 'vue'
import { supabase } from '../services/supabase'

// Who is signed in, plus their shop settings once loaded (services/settingsService.js).
export const session = reactive({ user: null, shop: null })

function setUser(authUser) {
  const user = authUser
    ? {
        id: authUser.id,
        email: authUser.email,
        name: authUser.user_metadata?.name || authUser.email,
        signUpShopName: authUser.user_metadata?.shop_name || '',
      }
    : null
  if (user?.id !== session.user?.id) session.shop = null
  session.user = user
}

/**
 * Restores the session Supabase saved in this browser, then keeps `session.user` in step with
 * sign-ins, sign-outs and token refreshes (including ones made in another tab).
 */
export async function initSession() {
  if (!supabase) return
  const { data } = await supabase.auth.getSession()
  setUser(data.session?.user)
  supabase.auth.onAuthStateChange((event, current) => setUser(current?.user))
}
