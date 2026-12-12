<template>
  <q-page class="tm-page">
    <div class="row items-center q-col-gutter-md q-mb-lg">
      <div class="col">
        <h1 class="tm-title">Customers</h1>
        <p class="tm-subtitle">{{ loading && total === null ? ' ' : countLabel }}</p>
      </div>
      <div class="col-auto">
        <q-btn unelevated color="primary" icon="o_person_add" label="Add customer" @click="openForm(null)" />
      </div>
    </div>

    <q-input v-model="query" outlined clearable debounce="300" label="Search by name or mobile number" class="q-mb-md" @update:model-value="onSearch">
      <template #prepend><q-icon name="o_search" /></template>
    </q-input>

    <q-banner v-if="error" rounded class="bg-red-1 text-negative q-mb-md" role="alert">
      {{ error }}
      <template #action><q-btn flat label="Try again" @click="load" /></template>
    </q-banner>

    <q-card>
      <div v-if="loading && !customers.length" class="q-pa-md"><q-skeleton v-for="n in 5" :key="n" type="text" height="44px" /></div>

      <div v-else-if="!customers.length && !error" class="tm-empty">
        <q-icon :name="search ? 'o_search_off' : 'o_group'" size="44px" />
        <template v-if="search">
          <p class="q-mt-sm q-mb-none">No customers match “{{ search }}”.</p>
        </template>
        <template v-else>
          <p class="q-mt-sm q-mb-md">No customers yet.</p>
          <q-btn outline color="primary" icon="o_person_add" label="Add customer" @click="openForm(null)" />
        </template>
      </div>

      <q-list v-else separator>
        <q-item v-for="customer in customers" :key="customer.id" :to="{ name: 'customer', params: { customerId: customer.id } }">
          <q-item-section avatar style="min-width: 54px"><div class="tm-avatar">{{ initial(customer.name) }}</div></q-item-section>
          <q-item-section>
            <q-item-label class="text-weight-medium text-dark">{{ customer.name }}</q-item-label>
            <q-item-label caption class="tm-num">
              {{ customer.phone }}<template v-if="customer.alternate_phone"> · {{ customer.alternate_phone }}</template>
            </q-item-label>
          </q-item-section>
          <q-item-section side class="gt-xs">
            <q-item-label caption>{{ customer.records_count }} {{ customer.records_count === 1 ? 'measurement' : 'measurements' }}</q-item-label>
          </q-item-section>
          <q-item-section side>
            <q-btn flat round dense icon="o_more_vert" color="secondary" :aria-label="`Actions for ${customer.name}`" @click.prevent.stop>
              <q-menu anchor="bottom right" self="top right">
                <q-list style="min-width: 160px">
                  <q-item v-close-popup clickable @click="openForm(customer)">
                    <q-item-section avatar style="min-width: 36px"><q-icon name="o_edit" size="20px" /></q-item-section>
                    <q-item-section>Edit</q-item-section>
                  </q-item>
                  <q-item v-close-popup clickable class="text-negative" @click="remove(customer)">
                    <q-item-section avatar style="min-width: 36px"><q-icon name="o_delete" size="20px" /></q-item-section>
                    <q-item-section>Delete</q-item-section>
                  </q-item>
                </q-list>
              </q-menu>
            </q-btn>
          </q-item-section>
        </q-item>
      </q-list>
    </q-card>

    <div v-if="pages > 1" class="row justify-center q-mt-md">
      <q-pagination v-model="page" :max="pages" :max-pages="6" direction-links flat color="secondary" active-color="primary" active-design="unelevated" @update:model-value="load" />
    </div>

    <CustomerFormDialog v-model="formOpen" :customer="editing" @saved="load" />
  </q-page>
</template>

<script setup>
import { computed, onMounted, ref } from 'vue'
import { useQuasar } from 'quasar'
import CustomerFormDialog from '../components/customers/CustomerFormDialog.vue'
import { deleteCustomer, listCustomers } from '../services/customerService'
import { initial } from '../utils/format'

const PER_PAGE = 20

const $q = useQuasar()
const customers = ref([])
const total = ref(null)
const page = ref(1)
const query = ref('')
const search = ref('') // the query the list on screen was loaded with
const loading = ref(true)
const error = ref('')
const formOpen = ref(false)
const editing = ref(null)

const pages = computed(() => Math.ceil((total.value || 0) / PER_PAGE))
const countLabel = computed(() => {
  const count = total.value ?? 0
  const noun = count === 1 ? 'customer' : 'customers'
  return search.value ? `${count} ${noun} found` : `${count} ${noun}`
})

let latest = 0
async function load() {
  const request = ++latest
  const q = (query.value || '').trim()
  loading.value = true
  error.value = ''
  try {
    const data = await listCustomers({ q, page: page.value, perPage: PER_PAGE })
    if (request !== latest) return // a newer search has started
    // Deleting the last row of the last page leaves an empty page; step back one.
    if (!data.items.length && page.value > 1) {
      page.value -= 1
      return load()
    }
    customers.value = data.items
    total.value = data.total
    search.value = q
  } catch (e) {
    if (request === latest) error.value = e.message
  } finally {
    if (request === latest) loading.value = false
  }
}

function onSearch() {
  page.value = 1
  load()
}

function openForm(customer) {
  editing.value = customer
  formOpen.value = true
}

function remove(customer) {
  const records = customer.records_count
  $q.dialog({
    title: `Delete ${customer.name}?`,
    message: records
      ? `This also deletes their ${records} measurement ${records === 1 ? 'record' : 'records'}. This cannot be undone.`
      : 'This cannot be undone.',
    cancel: { flat: true, color: 'secondary', label: 'Cancel' },
    ok: { unelevated: true, color: 'negative', label: 'Delete' },
  }).onOk(async () => {
    try {
      await deleteCustomer(customer.id)
      $q.notify({ type: 'positive', message: 'Customer deleted' })
      load()
    } catch (e) {
      $q.notify({ type: 'negative', message: e.message })
    }
  })
}

onMounted(load)
</script>
