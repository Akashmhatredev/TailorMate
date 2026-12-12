import { reactive } from 'vue'

const TOKEN_KEY = 'tailormate:token'

// Who is signed in, plus their shop settings once loaded (see shop.js).
export const session = reactive({
  token: localStorage.getItem(TOKEN_KEY),
  user: null,
  shop: null,
})

export function setSession({ token, user }) {
  session.token = token
  session.user = user
  session.shop = null
  localStorage.setItem(TOKEN_KEY, token)
}

export function clearSession() {
  session.token = null
  session.user = null
  session.shop = null
  localStorage.removeItem(TOKEN_KEY)
}
