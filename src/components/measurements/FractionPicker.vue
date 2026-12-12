<template>
  <!-- Sits inside a measurement field: picks the fraction (½, ⅓, ¾ …) without typing "/". -->
  <q-btn flat dense no-caps padding="2px 4px 2px 6px" class="fraction-btn" :aria-label="`Fraction for ${label}`" aria-haspopup="menu">
    <span aria-hidden="true">½</span><q-icon name="o_arrow_drop_down" size="18px" class="gt-xs" />
    <q-menu anchor="bottom right" self="top right" :offset="[0, 4]">
      <div class="fraction-grid" role="menu" :aria-label="`Fraction for ${label}`">
        <q-btn
          v-for="fraction in FRACTIONS"
          :key="fraction"
          v-close-popup
          role="menuitem"
          no-caps
          :unelevated="fraction === current"
          :flat="fraction !== current"
          :color="fraction === current ? 'primary' : 'dark'"
          :label="fraction"
          @click="$emit('pick', fraction)"
        />
        <q-btn v-close-popup role="menuitem" flat no-caps color="secondary" label="None" class="fraction-grid__none" @click="$emit('pick', '')" />
      </div>
    </q-menu>
  </q-btn>
</template>

<script setup>
import { FRACTIONS } from '../../utils/measure'

defineProps({
  label: { type: String, default: 'this measurement' },
  current: { type: String, default: '' }, // the fraction already in the field, if any
})
defineEmits(['pick'])
</script>

<style scoped>
.fraction-btn {
  margin-right: -6px;
  color: var(--tm-muted);
  font-size: 15px;
}

/* Phones: just the ½, so the field's name keeps its room. */
@media (max-width: 599px) {
  .fraction-btn {
    margin-right: -8px;
  }
}

.fraction-grid {
  display: grid;
  grid-template-columns: repeat(3, 60px);
  gap: 4px;
  padding: 8px;
}

.fraction-grid .q-btn {
  min-height: 40px;
  font-size: 15px;
  font-variant-numeric: tabular-nums;
}

.fraction-grid__none {
  grid-column: 1 / -1;
}
</style>
