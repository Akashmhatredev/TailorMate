import { createRouter, createWebHistory } from 'vue-router'
import api from './api'
import { clearSession, session } from './session'

// meta.nav says which navigation item is highlighted on that screen.
const routes = [
  { path: '/login', name: 'login', component: () => import('./pages/LoginPage.vue'), meta: { public: true } },
  {
    path: '/',
    component: () => import('./layouts/MainLayout.vue'),
    children: [
      { path: '', name: 'dashboard', component: () => import('./pages/DashboardPage.vue'), meta: { nav: 'dashboard' } },
      { path: 'customers', name: 'customers', component: () => import('./pages/CustomersPage.vue'), meta: { nav: 'customers' } },
      {
        path: 'customers/:customerId(\\d+)',
        name: 'customer',
        component: () => import('./pages/CustomerProfilePage.vue'),
        meta: { nav: 'customers' },
      },
      {
        path: 'customers/:customerId(\\d+)/measurements/new',
        name: 'measurement-new',
        component: () => import('./pages/MeasurementFormPage.vue'),
        meta: { nav: 'customers' },
      },
      {
        path: 'measurements/:recordId(\\d+)',
        name: 'measurement',
        component: () => import('./pages/MeasurementViewPage.vue'),
        meta: { nav: 'customers' },
      },
      {
        path: 'measurements/:recordId(\\d+)/edit',
        name: 'measurement-edit',
        component: () => import('./pages/MeasurementFormPage.vue'),
        meta: { nav: 'customers' },
      },
      { path: 'settings', name: 'settings', component: () => import('./pages/SettingsPage.vue'), meta: { nav: 'settings' } },
    ],
  },
  { path: '/:rest(.*)*', redirect: '/' },
]

const router = createRouter({
  history: createWebHistory(),
  routes,
  scrollBehavior: (to, from, saved) => saved || { top: 0 },
})

router.beforeEach(async (to) => {
  if (to.meta.public) return session.token ? { name: 'dashboard' } : true
  if (!session.token) {
    return { name: 'login', query: to.fullPath === '/' ? {} : { redirect: to.fullPath } }
  }
  if (!session.user) {
    try {
      session.user = (await api.get('/auth/me')).data.user
    } catch (error) {
      if (error.response?.status === 401) {
        clearSession()
        return { name: 'login', query: { redirect: to.fullPath } }
      }
      // Server unreachable: let the screen load and show its own error.
    }
  }
  return true
})

export default router
