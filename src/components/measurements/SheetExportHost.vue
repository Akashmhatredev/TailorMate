<template>
  <div ref="host" class="sheet-host" aria-hidden="true">
    <MeasurementSheet
      v-if="exportState.record && session.shop"
      :record="exportState.record"
      :customer="exportState.customer"
      :shop="session.shop"
    />
  </div>
</template>

<script setup>
import { onMounted, ref } from 'vue'
import { exportState, setExportHost } from '../../services/exportService'
import { session } from '../../stores/session'
import MeasurementSheet from './MeasurementSheet.vue'

const host = ref(null)
onMounted(() => setExportHost(host.value))
</script>
