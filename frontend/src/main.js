import { createApp } from 'vue'
import { Quasar, Notify, Dialog } from 'quasar'
import iconSet from 'quasar/icon-set/material-icons-outlined'

import '@quasar/extras/material-icons-outlined/material-icons-outlined.css'
import '@fontsource-variable/dm-sans'
import '@fontsource/cormorant-garamond/600.css'
import 'quasar/dist/quasar.css'
import './css/app.css'

import App from './App.vue'
import api from './api'
import router from './router'
import { clearSession, session } from './session'

// An expired or revoked token sends the user back to the sign-in screen.
api.interceptors.response.use(null, (error) => {
  const fromAuthForm = error.config?.url?.startsWith('/auth/')
  if (error.response?.status === 401 && session.token && !fromAuthForm) {
    clearSession()
    router.replace({ name: 'login', query: { redirect: router.currentRoute.value.fullPath } })
  }
  return Promise.reject(error)
})

createApp(App)
  .use(Quasar, {
    plugins: { Notify, Dialog },
    iconSet,
    config: {
      brand: {
        primary: '#a8526c',
        secondary: '#6f6468',
        accent: '#a8526c',
        dark: '#2b2326',
        positive: '#3f7d5a',
        negative: '#b3403a',
        warning: '#b7791f',
        info: '#6f6468',
      },
      notify: { position: 'top', timeout: 2800 },
    },
  })
  .use(router)
  .mount('#q-app')
