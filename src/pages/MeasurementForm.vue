<template>
  <q-page class="tm-page" style="max-width: 860px">
    <q-btn flat dense no-wrap color="secondary" icon="o_arrow_back" :label="customer?.name || 'Back'" :to="backTo" class="q-mb-md" />

    <q-banner v-if="error" rounded class="bg-red-1 text-negative" role="alert">
      {{ error }}
      <template #action><q-btn flat label="Try again" @click="load" /></template>
    </q-banner>

    <div v-else-if="!customer" class="row justify-center q-pa-xl"><q-spinner color="primary" size="32px" /></div>

    <q-form v-else greedy @submit="save">
      <header class="q-mb-lg">
        <h1 class="tm-title">{{ isEdit ? 'Edit measurement' : 'New measurement' }}</h1>
        <p class="tm-subtitle">For {{ customer.name }}</p>
      </header>

      <q-banner v-if="copiedFrom" dense rounded class="q-mb-md copied">
        <template #avatar><q-icon name="o_content_copy" color="primary" size="22px" /></template>
        Copied from {{ copiedFrom.garment_name }} of {{ formatDate(copiedFrom.measurement_date) }}. Saving creates a new record; the original stays as it is.
      </q-banner>

      <q-card class="q-mb-md">
        <q-card-section>
          <div class="field-label">Garment</div>
          <div class="row q-gutter-sm q-mb-md">
            <q-btn
              v-for="garment in GARMENTS"
              :key="garment.key"
              :outline="form.garment_type !== garment.key"
              :unelevated="form.garment_type === garment.key"
              :color="form.garment_type === garment.key ? 'primary' : 'secondary'"
              :aria-pressed="form.garment_type === garment.key"
              :label="garment.label"
              @click="setGarment(garment.key)"
            />
          </div>

          <div class="row q-col-gutter-md">
            <div v-if="form.garment_type === 'custom'" class="col-12 col-sm-5">
              <q-input v-model="form.garment_name" outlined label="Garment name" maxlength="80" placeholder="e.g. Lehenga" />
            </div>
            <div class="col-7 col-sm-4">
              <q-input v-model="form.measurement_date" outlined type="date" label="Date" stack-label :rules="[(v) => !!v || 'Choose a date']" hide-bottom-space />
            </div>
            <div class="col-5 col-sm-3">
              <q-btn-toggle v-model="form.unit" :options="unitOptions" spread unelevated toggle-color="primary" color="white" text-color="secondary" class="unit-toggle" aria-label="Unit" />
            </div>
          </div>
        </q-card-section>
      </q-card>

      <q-card class="q-mb-md">
        <q-card-section>
          <h2 class="tm-section-title">Measurements</h2>
          <p class="tm-muted" style="font-size: 13.5px; margin: 2px 0 16px">In {{ unitName(form.unit).toLowerCase() }}. Leave a field empty if it is not needed. Use decimals (14.5) or pick a fraction with ½.</p>

          <div v-if="fixedRows.length" class="row q-col-gutter-md">
            <div v-for="row in fixedRows" :key="row.label" class="col-6 col-sm-4 col-md-3">
              <q-input v-model="row.value" outlined inputmode="decimal" autocomplete="off" maxlength="10" :label="row.label" :suffix="form.unit" :rules="[isMeasure]" hide-bottom-space class="measure-field">
                <template #append><FractionPicker :label="row.label" :current="fractionIn(row)" @pick="row.value = withFraction(row.value, $event)" /></template>
              </q-input>
            </div>
          </div>

          <div v-if="extraRows.length" :class="{ 'q-mt-lg': fixedRows.length }">
            <div v-if="fixedRows.length" class="field-label">Additional measurements</div>
            <div v-for="row in extraRows" :key="row.id" class="row items-start no-wrap q-col-gutter-sm q-mb-sm">
              <div class="col">
                <q-input v-model="row.label" outlined dense label="Name" maxlength="80" />
              </div>
              <div style="width: 168px">
                <q-input v-model="row.value" outlined dense inputmode="decimal" autocomplete="off" maxlength="10" label="Value" :suffix="form.unit" :rules="[isMeasure]" hide-bottom-space>
                  <template #append><FractionPicker :label="row.label || 'this measurement'" :current="fractionIn(row)" @pick="row.value = withFraction(row.value, $event)" /></template>
                </q-input>
              </div>
              <div class="col-auto">
                <q-btn flat round dense icon="o_close" color="secondary" class="q-mt-xs" :aria-label="`Remove ${row.label || 'this measurement'}`" @click="removeRow(row)" />
              </div>
            </div>
          </div>

          <q-btn flat dense color="primary" icon="o_add" label="Add measurement" class="q-mt-sm" :disable="rows.length >= MAX_VALUES" @click="addRow" />
        </q-card-section>
      </q-card>

      <q-card class="q-mb-lg">
        <q-card-section>
          <q-input v-model="form.notes" outlined autogrow label="Special notes" maxlength="2000" hint="Style details, fitting remarks, fabric, delivery reminders" />
        </q-card-section>
      </q-card>

      <div class="row justify-end q-gutter-sm">
        <q-btn flat color="secondary" label="Cancel" :to="backTo" />
        <q-btn type="submit" unelevated color="primary" :loading="saving" :label="isEdit ? 'Save changes' : 'Save measurement'" />
      </div>
    </q-form>
  </q-page>
</template>

<script setup>
import { computed, onMounted, reactive, ref } from 'vue'
import { useQuasar } from 'quasar'
import { useRoute, useRouter } from 'vue-router'
import { getCustomer } from '../services/customerService'
import { createRecord, getRecord, updateRecord } from '../services/measurementService'
import { loadShop } from '../services/settingsService'
import { formatDate, today, unitName } from '../utils/format'
import { GARMENTS, MAX_VALUES, garmentFields } from '../utils/garments'
import { measureInput, parseMeasure, withFraction } from '../utils/measure'
import FractionPicker from '../components/measurements/FractionPicker.vue'

const $q = useQuasar()
const route = useRoute()
const router = useRouter()
const isEdit = route.name === 'measurement-edit'

const customer = ref(null)
const copiedFrom = ref(null)
const error = ref('')
const saving = ref(false)
const form = reactive({ garment_type: 'blouse', garment_name: '', unit: 'in', measurement_date: today(), notes: '' })
// One row per measurement. `fixed` rows come from the garment's standard list and keep their name.
const rows = ref([])
let nextRowId = 1

const unitOptions = [
  { value: 'in', label: 'in' },
  { value: 'cm', label: 'cm' },
]

const fixedRows = computed(() => rows.value.filter((row) => row.fixed))
const extraRows = computed(() => rows.value.filter((row) => !row.fixed))
const backTo = computed(() =>
  isEdit ? { name: 'measurement', params: { recordId: route.params.recordId } } : { name: 'customer', params: { customerId: route.params.customerId } },
)

// Plain text inputs with a decimal keypad: a number input silently changes when the page is scrolled over it.
// They take 14, 14.5 or 14 1/2; on phones the fraction comes from the ½ picker in the field.
const isMeasure = (value) => !parseMeasure(value)?.error || 'Use a number like 14.5 or 14 1/2'
const toText = (value) => (String(value ?? '').trim() === '' ? null : String(value).trim())
const fractionIn = (row) => parseMeasure(row.value)?.fraction || ''

function makeRow(label, value, fixed) {
  return { id: nextRowId++, label, value: value ?? '', fixed }
}

// Standard fields for the garment (keeping anything already typed under the same name),
// followed by the extra rows the user filled in.
function setGarment(type) {
  const typed = new Map(rows.value.map((row) => [row.label.trim().toLowerCase(), row.value]))
  const standard = garmentFields(type)
  const names = new Set(standard.map((label) => label.toLowerCase()))
  const extras = rows.value.filter((row) => !row.fixed && (row.label.trim() || toText(row.value) !== null) && !names.has(row.label.trim().toLowerCase()))
  form.garment_type = type
  rows.value = [...standard.map((label) => makeRow(label, typed.get(label.toLowerCase()), true)), ...extras]
  if (!rows.value.length) rows.value = [1, 2, 3].map(() => makeRow('', '', false))
}

// An existing record is shown with exactly the names it was saved with.
function fillFrom(record) {
  const standard = new Set(garmentFields(record.garment_type))
  form.garment_type = record.garment_type
  form.garment_name = record.garment_type === 'custom' && record.garment_name !== 'Custom' ? record.garment_name : ''
  form.unit = record.unit
  form.notes = record.notes || ''
  rows.value = record.values.map((v) => makeRow(v.label, measureInput(v), standard.has(v.label)))
}

function addRow() {
  rows.value.push(makeRow('', '', false))
}

function removeRow(row) {
  rows.value = rows.value.filter((r) => r !== row)
}

async function load() {
  error.value = ''
  try {
    if (isEdit) {
      const data = await getRecord(route.params.recordId)
      fillFrom(data)
      form.measurement_date = data.measurement_date
      customer.value = data.customer
      return
    }

    const [profile, shop] = await Promise.all([getCustomer(route.params.customerId), loadShop()])
    const fromId = route.query.from
    if (fromId) {
      const data = await getRecord(fromId)
      if (data.customer_id === profile.id) {
        fillFrom(data)
        copiedFrom.value = data
      }
    }
    if (!copiedFrom.value) {
      form.unit = shop.default_unit
      setGarment('blouse')
    }
    customer.value = profile
  } catch (e) {
    error.value = e.message
  }
}

async function save() {
  const values = rows.value
    .map((row) => ({ label: row.label.trim(), value: toText(row.value) }))
    .filter((v) => v.label || v.value !== null)
  if (values.some((v) => !v.label)) return $q.notify({ type: 'warning', message: 'Give every measurement a name.' })
  if (!values.some((v) => v.value !== null)) return $q.notify({ type: 'warning', message: 'Enter at least one measurement.' })

  saving.value = true
  try {
    const payload = { ...form, values }
    const data = isEdit ? await updateRecord(route.params.recordId, payload) : await createRecord(customer.value.id, payload)
    $q.notify({ type: 'positive', message: isEdit ? 'Measurement updated' : 'Measurement saved' })
    router.replace({ name: 'measurement', params: { recordId: data.id } })
  } catch (e) {
    $q.notify({ type: 'negative', message: e.message })
  } finally {
    saving.value = false
  }
}

onMounted(load)
</script>

<style scoped>
.field-label {
  margin-bottom: 8px;
  font-size: 13.5px;
  font-weight: 500;
  color: var(--tm-muted);
}

/* Small phones: a little less padding so names like "Sleeve Length" fit beside the ½ picker. */
@media (max-width: 380px) {
  .measure-field :deep(.q-field__control) {
    padding: 0 8px 0 10px;
  }

  .measure-field :deep(.q-field__label) {
    font-size: 14.5px;
  }
}

.unit-toggle {
  height: 56px;
  border: 1px solid #dcd3cd;
  border-radius: 8px;
}

.copied {
  background: var(--tm-rose-soft);
  color: var(--tm-text);
}
</style>
