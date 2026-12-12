<template>
  <!-- A measurement such as 14½, drawn with a small raised fraction so it reads like handwriting. -->
  <span v-if="!parts">—</span>
  <span v-else class="mv">
    <template v-if="parts.whole">{{ parts.whole }}</template>
    <span v-if="parts.fraction" class="mv__frac" :class="{ 'mv__frac--alone': !parts.whole }" :aria-label="parts.fraction"
      ><sup>{{ numerator }}</sup>/<sub>{{ denominator }}</sub></span
    >
  </span>
</template>

<script setup>
import { computed } from 'vue'
import { measureParts } from '../../utils/measure'

const props = defineProps({
  item: { type: Object, default: null }, // { value, fraction? }
})

const parts = computed(() => measureParts(props.item))
const numerator = computed(() => parts.value?.fraction.split('/')[0])
const denominator = computed(() => parts.value?.fraction.split('/')[1])
</script>

<style scoped>
.mv {
  white-space: nowrap;
}

.mv__frac {
  margin-left: 0.08em;
  font-size: 0.68em;
}

.mv__frac--alone {
  margin-left: 0;
}

.mv__frac sup,
.mv__frac sub {
  position: relative;
  font-size: 1em;
  line-height: 0;
  vertical-align: baseline;
}

.mv__frac sup {
  top: -0.55em;
}

.mv__frac sub {
  top: 0.15em;
}
</style>
