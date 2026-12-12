import api from './api'
import { session } from './session'

// Shop settings are read on most screens (default unit, sheet header), so they are fetched once.
export async function loadShop() {
  if (!session.shop) session.shop = (await api.get('/settings')).data
  return session.shop
}

export async function saveShop(settings) {
  session.shop = (await api.put('/settings', settings)).data
  return session.shop
}
