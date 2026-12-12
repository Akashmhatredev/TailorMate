<template>
  <q-layout view="lHh Lpr lFf">
    <!-- Desktop: sidebar -->
    <q-drawer v-if="!compact" :model-value="true" :breakpoint="0" :width="236" bordered persistent class="bg-white column no-wrap">
      <div class="q-px-lg q-pt-lg q-pb-md">
        <router-link to="/" class="tm-wordmark">Tailor<span>Mate</span></router-link>
        <div v-if="session.shop?.shop_name" class="tm-muted ellipsis q-mt-xs" style="font-size: 13px">
          {{ session.shop.shop_name }}
        </div>
      </div>

      <q-list class="tm-nav col">
        <q-item v-for="item in NAV" :key="item.key" :to="item.to" :active="route.meta.nav === item.key" active-class="tm-nav--active">
          <q-item-section avatar style="min-width: 36px"><q-icon :name="item.icon" size="22px" /></q-item-section>
          <q-item-section>{{ item.label }}</q-item-section>
        </q-item>
      </q-list>

      <q-separator />
      <div class="q-pa-md row items-center no-wrap q-gutter-x-sm">
        <div class="col" style="min-width: 0">
          <div class="ellipsis text-weight-medium">{{ session.user?.name }}</div>
          <div class="ellipsis tm-muted" style="font-size: 12.5px">{{ session.user?.email }}</div>
        </div>
        <q-btn flat round dense icon="o_logout" color="secondary" aria-label="Sign out" @click="signOut">
          <q-tooltip>Sign out</q-tooltip>
        </q-btn>
      </div>
    </q-drawer>

    <!-- Phone and small tablet: slim header and bottom navigation -->
    <q-header v-if="compact" bordered class="bg-white text-dark">
      <q-toolbar>
        <router-link to="/" class="tm-wordmark" style="font-size: 24px">Tailor<span>Mate</span></router-link>
        <q-space />
        <q-btn flat round dense icon="o_account_circle" color="secondary" aria-label="Account">
          <q-menu anchor="bottom right" self="top right">
            <div class="q-pa-md" style="min-width: 220px">
              <div class="text-weight-medium ellipsis">{{ session.user?.name }}</div>
              <div class="tm-muted ellipsis" style="font-size: 13px">{{ session.user?.email }}</div>
            </div>
            <q-separator />
            <q-list>
              <q-item v-close-popup clickable @click="signOut">
                <q-item-section avatar style="min-width: 36px"><q-icon name="o_logout" size="20px" /></q-item-section>
                <q-item-section>Sign out</q-item-section>
              </q-item>
            </q-list>
          </q-menu>
        </q-btn>
      </q-toolbar>
    </q-header>

    <q-footer v-if="compact" bordered class="bg-white">
      <nav class="tm-bottom-nav" aria-label="Main">
        <router-link v-for="item in NAV" :key="item.key" :to="item.to" :class="{ 'tm-nav--active': route.meta.nav === item.key }">
          <q-icon :name="item.icon" size="24px" />
          {{ item.label }}
        </router-link>
      </nav>
    </q-footer>

    <q-page-container>
      <router-view :key="route.path" />
    </q-page-container>
  </q-layout>
</template>

<script setup>
import { computed, onMounted } from 'vue'
import { useQuasar } from 'quasar'
import { useRoute, useRouter } from 'vue-router'
import { signOut as endSession } from '../services/authService'
import { loadShop } from '../services/settingsService'
import { session } from '../stores/session'

const NAV = [
  { key: 'dashboard', label: 'Dashboard', icon: 'o_dashboard', to: '/' },
  { key: 'customers', label: 'Customers', icon: 'o_group', to: '/customers' },
  { key: 'settings', label: 'Settings', icon: 'o_settings', to: '/settings' },
]

const $q = useQuasar()
const route = useRoute()
const router = useRouter()
const compact = computed(() => $q.screen.lt.md)

onMounted(() => loadShop().catch(() => {}))

async function signOut() {
  await endSession()
  router.replace({ name: 'login' })
}
</script>
