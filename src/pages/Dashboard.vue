<template>
  <q-page class="tm-page">
    <div class="row items-center q-col-gutter-md q-mb-lg">
      <div class="col">
        <h1 class="tm-title">Dashboard</h1>
        <p class="tm-subtitle">Welcome back{{ session.user ? `, ${session.user.name}` : '' }}</p>
      </div>
      <div class="col-auto">
        <q-btn unelevated color="primary" icon="o_person_add" label="Add customer" @click="adding = true" />
      </div>
    </div>

    <CustomerSearch class="q-mb-lg" />

    <q-banner v-if="error" rounded class="bg-red-1 text-negative q-mb-lg" role="alert">
      {{ error }}
      <template #action><q-btn flat label="Try again" @click="load" /></template>
    </q-banner>

    <div class="row q-col-gutter-md q-mb-lg">
      <div v-for="stat in stats" :key="stat.label" class="col-6 col-sm-4">
        <q-card>
          <q-card-section>
            <div class="tm-muted" style="font-size: 13.5px">{{ stat.label }}</div>
            <div class="tm-num text-weight-medium" style="font-size: 32px; line-height: 1.25">
              <q-skeleton v-if="loading" type="text" width="56px" />
              <template v-else>{{ stat.value }}</template>
            </div>
          </q-card-section>
        </q-card>
      </div>
    </div>

    <q-card>
      <q-card-section class="row items-center q-pb-sm">
        <h2 class="tm-section-title">Recently added customers</h2>
        <q-space />
        <q-btn flat dense color="primary" label="View all" to="/customers" />
      </q-card-section>

      <div v-if="loading" class="q-px-md q-pb-md"><q-skeleton v-for="n in 3" :key="n" type="text" height="40px" /></div>

      <div v-else-if="!data.recent_customers.length" class="tm-empty">
        <q-icon name="o_group" size="44px" />
        <p class="q-mt-sm q-mb-md">No customers yet. Add your first customer to start recording measurements.</p>
        <q-btn outline color="primary" icon="o_person_add" label="Add customer" @click="adding = true" />
      </div>

      <q-list v-else separator class="q-pb-xs">
        <q-item v-for="customer in data.recent_customers" :key="customer.id" :to="{ name: 'customer', params: { customerId: customer.id } }">
          <q-item-section avatar style="min-width: 54px"><div class="tm-avatar">{{ initial(customer.name) }}</div></q-item-section>
          <q-item-section>
            <q-item-label class="text-weight-medium text-dark">{{ customer.name }}</q-item-label>
            <q-item-label caption class="tm-num">{{ customer.phone }}</q-item-label>
          </q-item-section>
          <q-item-section side class="gt-xs">
            <q-item-label caption>Added {{ formatStamp(customer.created_at) }}</q-item-label>
          </q-item-section>
          <q-item-section side><q-icon name="o_chevron_right" color="grey-5" /></q-item-section>
        </q-item>
      </q-list>
    </q-card>

    <CustomerFormDialog v-model="adding" @saved="openCustomer" />
  </q-page>
</template>

<script setup>
import { computed, onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import CustomerFormDialog from '../components/customers/CustomerFormDialog.vue'
import CustomerSearch from '../components/customers/CustomerSearch.vue'
import { getDashboard } from '../services/customerService'
import { session } from '../stores/session'
import { formatStamp, initial } from '../utils/format'

const router = useRouter()
const loading = ref(true)
const error = ref('')
const adding = ref(false)
const data = ref({ total_customers: 0, total_measurements: 0, recent_customers: [] })

const stats = computed(() => [
  { label: 'Total customers', value: data.value.total_customers },
  { label: 'Measurements recorded', value: data.value.total_measurements },
])

async function load() {
  loading.value = true
  error.value = ''
  try {
    data.value = await getDashboard()
  } catch (e) {
    error.value = e.message
  } finally {
    loading.value = false
  }
}

// A new customer usually gets measured straight away, so go to their profile.
function openCustomer(customer) {
  router.push({ name: 'customer', params: { customerId: customer.id } })
}

onMounted(load)
</script>
