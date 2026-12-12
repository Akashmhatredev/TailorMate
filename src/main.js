import { createApp, watch } from 'vue'
import { Quasar, Notify, Dialog } from 'quasar'
import iconSet from 'quasar/icon-set/material-icons-outlined'

import '@quasar/extras/material-icons-outlined/material-icons-outlined.css'
import '@fontsource-variable/dm-sans'
import '@fontsource/cormorant-garamond/600.css'
import 'quasar/dist/quasar.css'
import './assets/app.css'

import App from './App.vue'
import router from './router'
import { initSession, session } from './stores/session'

// When the session ends (sign-out here or in another tab, or a login that can no longer be
// refreshed), go back to the sign-in screen and remember where the user was.
watch(
  () => session.user,
  (user) => {
    const route = router.currentRoute.value
    if (!user && !route.meta.public) router.replace({ name: 'login', query: { redirect: route.fullPath } })
  },
)

const app = createApp(App).use(Quasar, {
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

// The router's first navigation needs to know whether someone is already signed in.
initSession().finally(() => app.use(router).mount('#q-app'))
