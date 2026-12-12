<template>
  <q-page class="tm-page">
    <q-btn flat dense no-wrap color="secondary" icon="o_arrow_back" :label="record?.customer.name || 'Back'" :to="backTo" class="q-mb-md" />

    <q-banner v-if="error" rounded class="bg-red-1 text-negative" role="alert">
      {{ error }}
      <template #action><q-btn flat label="Try again" @click="load" /></template>
    </q-banner>

    <div v-else-if="!record || !session.shop" class="row justify-center q-pa-xl"><q-spinner color="primary" size="32px" /></div>

    <template v-else>
      <div class="q-mb-lg">
        <h1 class="tm-title">{{ record.garment_name }} measurement</h1>
        <p class="tm-subtitle">{{ record.customer.name }} · {{ formatDate(record.measurement_date) }}</p>
      </div>

      <div class="row q-col-gutter-lg">
        <div class="col-12 col-md-auto view-actions">
          <q-card>
            <q-card-section>
              <div class="actions-title">Download or print</div>
              <div class="actions-grid">
                <q-btn
                  v-for="action in EXPORTS"
                  :key="action.kind"
                  outline
                  no-wrap
                  color="primary"
                  align="left"
                  :icon="action.icon"
                  :label="$q.screen.lt.sm ? action.short : action.label"
                  :aria-label="action.label"
                  :loading="isBusy(record, action.kind)"
                  :disable="!!exportState.busy"
                  @click="exportRecord(action.kind, record, record.customer)"
                />
              </div>

              <div class="actions-title q-mt-lg">This record</div>
              <div class="actions-grid">
                <q-btn outline no-wrap color="secondary" align="left" icon="o_edit" label="Edit" :to="{ name: 'measurement-edit', params: { recordId: record.id } }" />
                <q-btn
                  outline
                  no-wrap
                  color="secondary"
                  align="left"
                  icon="o_content_copy"
                  label="Duplicate"
                  :to="{ name: 'measurement-new', params: { customerId: record.customer_id }, query: { from: record.id } }"
                />
                <q-btn outline no-wrap color="negative" align="left" icon="o_delete" label="Delete" @click="remove" />
              </div>
            </q-card-section>
          </q-card>
        </div>

        <div class="col-12 col-md">
          <!-- The sheet is always laid out at A4 size and scaled down to fit the screen. -->
          <div class="preview" :style="{ height: `${sheetHeight * scale}px` }">
            <q-resize-observer @resize="frameWidth = $event.width" />
            <div class="preview__paper" :style="{ transform: `scale(${scale})` }">
              <q-resize-observer @resize="sheetHeight = $event.height" />
              <MeasurementSheet :record="record" :customer="record.customer" :shop="session.shop" />
            </div>
          </div>
        </div>
      </div>
    </template>
  </q-page>
</template>

<script setup>
import { computed, onMounted, ref } from 'vue'
import { useQuasar } from 'quasar'
import { useRoute, useRouter } from 'vue-router'
import MeasurementSheet from '../components/measurements/MeasurementSheet.vue'
import { EXPORTS, exportRecord, exportState, isBusy } from '../services/exportService'
import { deleteRecord, getRecord } from '../services/measurementService'
import { loadShop } from '../services/settingsService'
import { session } from '../stores/session'
import { formatDate } from '../utils/format'

const SHEET_WIDTH = 794

const $q = useQuasar()
const route = useRoute()
const router = useRouter()

const record = ref(null)
const error = ref('')
const frameWidth = ref(SHEET_WIDTH)
const sheetHeight = ref(1123)

const scale = computed(() => Math.min(1, frameWidth.value / SHEET_WIDTH))
const backTo = computed(() => (record.value ? { name: 'customer', params: { customerId: record.value.customer_id } } : '/customers'))

async function load() {
  error.value = ''
  try {
    ;[record.value] = await Promise.all([getRecord(route.params.recordId), loadShop()])
  } catch (e) {
    error.value = e.message
  }
}

function remove() {
  $q.dialog({
    title: `Delete this ${record.value.garment_name} measurement?`,
    message: `Taken on ${formatDate(record.value.measurement_date)}. This cannot be undone.`,
    cancel: { flat: true, color: 'secondary', label: 'Cancel' },
    ok: { unelevated: true, color: 'negative', label: 'Delete' },
  }).onOk(async () => {
    try {
      await deleteRecord(record.value.id)
      $q.notify({ type: 'positive', message: 'Measurement deleted' })
      router.replace(backTo.value)
    } catch (e) {
      $q.notify({ type: 'negative', message: e.message })
    }
  })
}

onMounted(load)
</script>

<style scoped>
.view-actions {
  width: 100%;
}

.actions-title {
  margin-bottom: 10px;
  font-size: 13.5px;
  font-weight: 500;
  color: var(--tm-muted);
}

.actions-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(160px, 1fr));
  gap: 8px;
}

/* Phones: three short buttons per row. */
@media (max-width: 599px) {
  .actions-grid {
    grid-template-columns: repeat(3, 1fr);
  }

  .actions-grid .q-btn {
    padding: 6px 8px;
  }
}

@media (min-width: 1024px) {
  .view-actions {
    width: 250px;
    order: 2;
  }

  .actions-grid {
    grid-template-columns: 1fr;
  }
}

.preview {
  position: relative;
  overflow: hidden;
  border: 1px solid var(--tm-border);
  border-radius: 6px;
  background: #fff;
}

.preview__paper {
  position: relative;
  width: 794px;
  transform-origin: top left;
}
</style>
