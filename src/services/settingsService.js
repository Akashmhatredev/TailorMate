import { session } from '../stores/session'
import { cleanShop } from '../utils/validation'
import { supabase, unwrap } from './supabase'

// Shop settings are read on most screens (default unit, sheet header), so they are fetched once
// per sign-in and kept in the session store.
export async function loadShop() {
  if (!session.shop) {
    const mine = () => supabase.from('shop_settings').select('*').eq('user_id', session.user.id).maybeSingle()
    let shop = unwrap(await mine())
    if (!shop) {
      // First visit: create the user's row, starting from the shop name given at sign-up.
      unwrap(
        await supabase
          .from('shop_settings')
          .upsert({ user_id: session.user.id, shop_name: session.user.signUpShopName.slice(0, 120) }, { onConflict: 'user_id', ignoreDuplicates: true }),
      )
      shop = unwrap(await mine())
    }
    session.shop = shop
  }
  return session.shop
}

export async function saveShop(form) {
  session.shop = unwrap(
    await supabase.from('shop_settings').update(cleanShop(form)).eq('user_id', session.user.id).select().single(),
    'Could not save the settings. Please try again.',
  )
  return session.shop
}
