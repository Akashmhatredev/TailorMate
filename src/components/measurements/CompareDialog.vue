<template>
  <q-dialog :model-value="modelValue" @update:model-value="$emit('update:modelValue', $event)">
    <q-card v-if="older && newer" style="width: 680px; max-width: 96vw">
      <q-card-section class="row items-center q-pb-sm">
        <h2 class="tm-section-title" style="font-size: 18px">Compare measurements</h2>
        <q-space />
        <q-btn v-close-popup flat round dense icon="o_close" color="secondary" aria-label="Close" />
      </q-card-section>

      <q-card-section class="q-pt-none">
        <q-markup-table flat bordered dense wrap-cells class="compare">
          <thead>
            <tr>
              <th class="text-left">Measurement</th>
              <th v-for="record in [older, newer]" :key="record.id" class="text-right">
                <div class="text-dark text-weight-medium">{{ record.garment_name }}</div>
                <div>{{ formatDate(record.measurement_date) }} · {{ record.unit }}</div>
              </th>
              <th class="text-right">Change</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="row in rows" :key="row.label" :class="{ 'compare--changed': row.changed }">
              <td>{{ row.label }}</td>
              <td class="text-right tm-num">{{ formatValue(row.before) }}</td>
              <td class="text-right tm-num">{{ formatValue(row.after) }}</td>
              <td class="text-right tm-num text-weight-medium">{{ row.change }}</td>
            </tr>
          </tbody>
        </q-markup-table>

        <p class="tm-muted q-mt-md q-mb-none" style="font-size: 13.5px">
          Change is the newer record minus the older one, in {{ unitName(newer.unit).toLowerCase() }}.
          <template v-if="older.unit !== newer.unit">The older record was converted from {{ unitName(older.unit).toLowerCase() }}.</template>
        </p>
      </q-card-section>
    </q-card>
  </q-dialog>
</template>

<script setup>
import { computed } from 'vue'
import { formatDate, formatValue, unitName } from '../../utils/format'

const props = defineProps({
  modelValue: { type: Boolean, default: false },
  records: { type: Array, default: () => [] }, // exactly two records of one customer
})
defineEmits(['update:modelValue'])

const CM_PER_INCH = 2.54

// Older record on the left, newer on the right.
const ordered = computed(() =>
  [...props.records].sort((a, b) => a.measurement_date.localeCompare(b.measurement_date) || a.created_at.localeCompare(b.created_at)),
)
const older = computed(() => ordered.value[0])
const newer = computed(() => ordered.value[1])

function inUnit(value, from, to) {
  if (from === to) return value
  return from === 'in' ? value * CM_PER_INCH : value / CM_PER_INCH
}

const rows = computed(() => {
  const key = (label) => label.trim().toLowerCase()
  const before = new Map(older.value.values.map((v) => [key(v.label), v]))
  const after = new Map(newer.value.values.map((v) => [key(v.label), v]))
  const labels = [...newer.value.values, ...older.value.values.filter((v) => !after.has(key(v.label)))].map((v) => v.label)

  return labels.map((label) => {
    const a = before.get(key(label))?.value ?? null
    const b = after.get(key(label))?.value ?? null
    let change = '—'
    let changed = a !== null || b !== null
    if (a !== null && b !== null) {
      const diff = Math.round((b - inUnit(a, older.value.unit, newer.value.unit)) * 100) / 100
      changed = diff !== 0
      change = diff === 0 ? 'Same' : `${diff > 0 ? '+' : '−'}${Math.abs(diff)}`
    } else if (a !== null) {
      change = 'Removed'
    } else if (b !== null) {
      change = 'New'
    } else {
      changed = false
    }
    return { label, before: a, after: b, change, changed }
  })
})
</script>

<style scoped>
.compare {
  border-color: var(--tm-border);
  border-radius: 8px;
}

.compare th {
  font-weight: 400;
  color: var(--tm-muted);
  vertical-align: bottom;
}

.compare td,
.compare th {
  font-size: 14.5px;
}

.compare--changed td {
  background: var(--tm-rose-soft);
}
</style>
