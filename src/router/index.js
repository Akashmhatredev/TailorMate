import { createRouter, createWebHistory } from 'vue-router'
import { session } from '../stores/session'

// meta.nav says which navigation item is highlighted on that screen.
const routes = [
  { path: '/login', name: 'login', component: () => import('../pages/Login.vue'), meta: { public: true } },
  {
    path: '/',
    component: () => import('../layouts/MainLayout.vue'),
    children: [
      { path: '', name: 'dashboard', component: () => import('../pages/Dashboard.vue'), meta: { nav: 'dashboard' } },
      { path: 'customers', name: 'customers', component: () => import('../pages/Customers.vue'), meta: { nav: 'customers' } },
      {
        path: 'customers/:customerId',
        name: 'customer',
        component: () => import('../pages/CustomerDetails.vue'),
        meta: { nav: 'customers' },
      },
      {
        path: 'customers/:customerId/measurements/new',
        name: 'measurement-new',
        component: () => import('../pages/MeasurementForm.vue'),
        meta: { nav: 'customers' },
      },
      {
        path: 'measurements/:recordId',
        name: 'measurement',
        component: () => import('../pages/MeasurementView.vue'),
        meta: { nav: 'customers' },
      },
      {
        path: 'measurements/:recordId/edit',
        name: 'measurement-edit',
        component: () => import('../pages/MeasurementForm.vue'),
        meta: { nav: 'customers' },
      },
      { path: 'settings', name: 'settings', component: () => import('../pages/Settings.vue'), meta: { nav: 'settings' } },
    ],
  },
  { path: '/:rest(.*)*', redirect: '/' },
]

const router = createRouter({
  history: createWebHistory(),
  routes,
  scrollBehavior: (to, from, saved) => saved || { top: 0 },
})

// Every screen except sign-in needs a signed-in user. (The data itself is protected by the
// database's Row Level Security, not by this check.)
router.beforeEach((to) => {
  if (to.meta.public) return session.user ? { name: 'dashboard' } : true
  if (!session.user) return { name: 'login', query: to.fullPath === '/' ? {} : { redirect: to.fullPath } }
  return true
})

export default router
