<template>
  <q-page class="tm-page">
    <q-btn flat dense no-wrap color="secondary" icon="o_arrow_back" label="Customers" to="/customers" class="q-mb-md" />

    <q-banner v-if="error" rounded class="bg-red-1 text-negative" role="alert">
      {{ error }}
      <template #action><q-btn flat label="Try again" @click="load" /></template>
    </q-banner>

    <div v-else-if="!customer" class="row justify-center q-pa-xl"><q-spinner color="primary" size="32px" /></div>

    <template v-else>
      <!-- Customer details -->
      <q-card class="q-mb-lg">
        <q-card-section>
          <div class="row items-start no-wrap q-gutter-x-md">
            <div class="tm-avatar" style="width: 52px; height: 52px; font-size: 21px">{{ initial(customer.name) }}</div>
            <div class="col" style="min-width: 0">
              <h1 class="tm-title" style="overflow-wrap: anywhere">{{ customer.name }}</h1>
              <div class="tm-muted" style="font-size: 13.5px">Customer since {{ formatStamp(customer.created_at) }}</div>
            </div>
            <div class="row no-wrap q-gutter-x-xs">
              <q-btn flat round dense icon="o_edit" color="secondary" aria-label="Edit customer" @click="editing = true">
                <q-tooltip>Edit customer</q-tooltip>
              </q-btn>
              <q-btn flat round dense icon="o_delete" color="negative" aria-label="Delete customer" @click="removeCustomer">
                <q-tooltip>Delete customer</q-tooltip>
              </q-btn>
            </div>
          </div>

          <div class="profile-facts q-mt-md">
            <div>
              <q-icon name="o_call" size="18px" />
              <span>
                <a :href="`tel:${customer.phone}`" class="tm-num">{{ customer.phone }}</a>
                <template v-if="customer.alternate_phone">
                  <span class="tm-muted"> · Alt </span><a :href="`tel:${customer.alternate_phone}`" class="tm-num">{{ customer.alternate_phone }}</a>
                </template>
              </span>
            </div>
            <div v-if="customer.address"><q-icon name="o_place" size="18px" /><span class="tm-pre">{{ customer.address }}</span></div>
            <div v-if="customer.notes"><q-icon name="o_sticky_note_2" size="18px" /><span class="tm-pre">{{ customer.notes }}</span></div>
          </div>
        </q-card-section>
      </q-card>

      <!-- Measurement history -->
      <div class="row items-center q-col-gutter-sm q-mb-md">
        <div class="col">
          <h2 class="tm-section-title" style="font-size: 18px">Measurements</h2>
        </div>
        <div class="col-auto">
          <q-btn unelevated color="primary" icon="o_add" label="New measurement" :to="{ name: 'measurement-new', params: { customerId: customer.id } }" />
        </div>
      </div>

      <q-card v-if="!records.length">
        <div class="tm-empty">
          <q-icon name="o_straighten" size="44px" />
          <p class="q-mt-sm q-mb-none">No measurements yet for {{ customer.name }}.</p>
        </div>
      </q-card>

      <template v-else>
        <div class="row items-center q-gutter-sm q-mb-md">
          <q-btn
            v-for="option in filters"
            :key="option.key"
            :outline="filter !== option.key"
            :unelevated="filter === option.key"
            :color="filter === option.key ? 'primary' : 'secondary'"
            rounded
            dense
            padding="4px 14px"
            :aria-pressed="filter === option.key"
            :label="`${option.label} (${option.count})`"
            @click="filter = option.key"
          />
        </div>

        <div class="compare-bar row items-center q-gutter-x-sm q-mb-md">
          <q-icon name="o_compare_arrows" size="20px" />
          <span class="col">{{ compareHint }}</span>
          <q-btn v-if="selected.length" flat dense color="secondary" label="Clear" @click="selected = []" />
          <q-btn unelevated dense padding="4px 14px" color="primary" label="Compare" :disable="selected.length !== 2" @click="comparing = true" />
        </div>

        <q-card>
          <div v-if="!visible.length" class="tm-empty">No {{ activeFilter.label.toLowerCase() }} measurements.</div>
          <q-list v-else separator>
            <q-item v-for="record in visible" :key="record.id" :to="{ name: 'measurement', params: { recordId: record.id } }" class="q-py-sm">
              <q-item-section side class="q-pr-sm" @click.prevent.stop>
                <q-checkbox :model-value="selected.includes(record.id)" dense :aria-label="`Select ${record.garment_name} of ${formatDate(record.measurement_date)} to compare`" @update:model-value="toggle(record.id)" />
              </q-item-section>
              <q-item-section>
                <q-item-label class="text-dark">
                  <span class="text-weight-medium">{{ record.garment_name }}</span>
                  <span class="tm-muted"> · {{ formatDate(record.measurement_date) }}</span>
                </q-item-label>
                <q-item-label caption lines="2" class="tm-num">{{ summary(record) }}</q-item-label>
              </q-item-section>
              <q-item-section side>
                <q-btn flat round dense icon="o_more_vert" color="secondary" :aria-label="`Actions for ${record.garment_name} of ${formatDate(record.measurement_date)}`" @click.prevent.stop>
                  <q-menu anchor="bottom right" self="top right">
                    <q-list style="min-width: 200px">
                      <q-item v-close-popup clickable :to="{ name: 'measurement', params: { recordId: record.id } }">
                        <q-item-section avatar style="min-width: 36px"><q-icon name="o_visibility" size="20px" /></q-item-section>
                        <q-item-section>View sheet</q-item-section>
                      </q-item>
                      <q-item v-close-popup clickable :to="{ name: 'measurement-edit', params: { recordId: record.id } }">
                        <q-item-section avatar style="min-width: 36px"><q-icon name="o_edit" size="20px" /></q-item-section>
                        <q-item-section>Edit</q-item-section>
                      </q-item>
                      <q-item v-close-popup clickable :to="{ name: 'measurement-new', params: { customerId: customer.id }, query: { from: record.id } }">
                        <q-item-section avatar style="min-width: 36px"><q-icon name="o_content_copy" size="20px" /></q-item-section>
                        <q-item-section>Duplicate</q-item-section>
                      </q-item>
                      <q-separator />
                      <q-item v-for="action in EXPORTS" :key="action.kind" v-close-popup clickable @click="exportRecord(action.kind, record, customer)">
                        <q-item-section avatar style="min-width: 36px"><q-icon :name="action.icon" size="20px" /></q-item-section>
                        <q-item-section>{{ action.label }}</q-item-section>
                      </q-item>
                      <q-separator />
                      <q-item v-close-popup clickable class="text-negative" @click="removeRecord(record)">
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
      </template>

      <CustomerFormDialog v-model="editing" :customer="customer" @saved="customer = $event" />
      <CompareDialog v-model="comparing" :records="selectedRecords" />
    </template>
  </q-page>
</template>

<script setup>
import { computed, onMounted, ref } from 'vue'
import { useQuasar } from 'quasar'
import { useRoute, useRouter } from 'vue-router'
import CustomerFormDialog from '../components/customers/CustomerFormDialog.vue'
import CompareDialog from '../components/measurements/CompareDialog.vue'
import { deleteCustomer, getCustomer } from '../services/customerService'
import { EXPORTS, exportRecord } from '../services/exportService'
import { deleteRecord, listRecords } from '../services/measurementService'
import { formatDate, formatStamp, initial } from '../utils/format'
import { formatMeasure } from '../utils/measure'
import { GARMENTS } from '../utils/garments'

const $q = useQuasar()
const route = useRoute()
const router = useRouter()
const customerId = route.params.customerId

const customer = ref(null)
const records = ref([])
const error = ref('')
const editing = ref(false)
const comparing = ref(false)
const filter = ref('all')
const selected = ref([]) // up to two record ids, for comparing

const filters = computed(() => [
  { key: 'all', label: 'All', count: records.value.length },
  ...GARMENTS.map((g) => ({ key: g.key, label: g.label, count: records.value.filter((r) => r.garment_type === g.key).length })).filter(
    (option) => option.count,
  ),
])
const activeFilter = computed(() => filters.value.find((option) => option.key === filter.value) ?? filters.value[0])
const visible = computed(() => (activeFilter.value.key === 'all' ? records.value : records.value.filter((r) => r.garment_type === activeFilter.value.key)))
const selectedRecords = computed(() => records.value.filter((r) => selected.value.includes(r.id)))
const compareHint = computed(
  () => ['Tick two records to compare them', 'Tick one more record to compare', 'Two records selected'][selected.value.length],
)

async function load() {
  error.value = ''
  try {
    ;[customer.value, records.value] = await Promise.all([getCustomer(customerId), listRecords(customerId)])
  } catch (e) {
    error.value = e.message
  }
}

function summary(record) {
  const filled = record.values.filter((v) => v.value !== null)
  return filled.map((v) => `${v.label} ${formatMeasure(v)}`).join(' · ') + ` (${record.unit})`
}

// Ticking a third record replaces the earliest tick, so two stay selected.
function toggle(id) {
  selected.value = selected.value.includes(id) ? selected.value.filter((x) => x !== id) : [...selected.value, id].slice(-2)
}

function confirmDelete(title, message, action) {
  $q.dialog({
    title,
    message,
    cancel: { flat: true, color: 'secondary', label: 'Cancel' },
    ok: { unelevated: true, color: 'negative', label: 'Delete' },
  }).onOk(async () => {
    try {
      await action()
    } catch (e) {
      $q.notify({ type: 'negative', message: e.message })
    }
  })
}

function removeCustomer() {
  const count = records.value.length
  confirmDelete(
    `Delete ${customer.value.name}?`,
    count ? `This also deletes their ${count} measurement ${count === 1 ? 'record' : 'records'}. This cannot be undone.` : 'This cannot be undone.',
    async () => {
      await deleteCustomer(customerId)
      $q.notify({ type: 'positive', message: 'Customer deleted' })
      router.replace('/customers')
    },
  )
}

function removeRecord(record) {
  confirmDelete(`Delete this ${record.garment_name} measurement?`, `Taken on ${formatDate(record.measurement_date)}. This cannot be undone.`, async () => {
    await deleteRecord(record.id)
    records.value = records.value.filter((r) => r.id !== record.id)
    selected.value = selected.value.filter((id) => id !== record.id)
    $q.notify({ type: 'positive', message: 'Measurement deleted' })
  })
}

onMounted(load)
</script>

<style scoped>
.profile-facts {
  display: grid;
  gap: 8px;
}

.profile-facts > div {
  display: flex;
  gap: 10px;
  align-items: flex-start;
}

.profile-facts .q-icon {
  margin-top: 2px;
  color: var(--tm-muted);
}

.profile-facts a {
  text-decoration: none;
}

.compare-bar {
  padding: 8px 12px;
  border: 1px dashed #dcd3cd;
  border-radius: 10px;
  color: var(--tm-muted);
  font-size: 14px;
}
</style>
