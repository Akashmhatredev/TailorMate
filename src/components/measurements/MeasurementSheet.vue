<template>
  <!-- A4 at 96 dpi (794 x 1123 px). Used for the on-screen preview, PDF/PNG/JPG and printing. -->
  <article class="sheet">
    <header class="sheet__head">
      <img v-if="shop.logo_url" :src="shop.logo_url" class="sheet__logo" alt="" />
      <div class="sheet__shop">
        <div class="sheet__name">{{ shop.shop_name || 'Measurement Sheet' }}</div>
        <div v-if="contact" class="sheet__contact">{{ contact }}</div>
      </div>
      <div v-if="shop.shop_name" class="sheet__doc">Measurement Sheet</div>
    </header>

    <section class="sheet__details">
      <div>
        <div class="sheet__row"><span>Customer</span><strong>{{ customer.name }}</strong></div>
        <div class="sheet__row"><span>Mobile</span><b>{{ customer.phone }}</b></div>
        <div v-if="customer.address" class="sheet__row"><span>Address</span><b>{{ customer.address }}</b></div>
      </div>
      <div>
        <div class="sheet__row"><span>Date</span><b>{{ formatDate(record.measurement_date) }}</b></div>
        <div class="sheet__row"><span>Garment</span><b>{{ record.garment_name }}</b></div>
        <div class="sheet__row"><span>Unit</span><b>{{ unitName(record.unit) }}</b></div>
      </div>
    </section>

    <section class="sheet__values">
      <table v-for="(column, index) in columns" :key="index">
        <tbody>
          <tr v-for="item in column" :key="item.label">
            <th scope="row">{{ item.label }}</th>
            <td v-if="item.value === null">—</td>
            <td v-else><MeasureValue :item="item" /> <small>{{ record.unit }}</small></td>
          </tr>
        </tbody>
      </table>
    </section>

    <section v-if="record.notes" class="sheet__notes">
      <h2>Special notes</h2>
      <p>{{ record.notes }}</p>
    </section>
  </article>
</template>

<script setup>
import { computed } from 'vue'
import { formatDate, unitName } from '../../utils/format'
import MeasureValue from './MeasureValue.vue'

const props = defineProps({
  record: { type: Object, required: true },
  customer: { type: Object, required: true },
  shop: { type: Object, required: true },
})

const contact = computed(() => [props.shop.address, props.shop.phone].filter(Boolean).join(' · '))

// Two columns, filled top to bottom, so a full record still fits one page.
const columns = computed(() => {
  const values = props.record.values
  const half = Math.ceil(values.length / 2)
  return values.length > 6 ? [values.slice(0, half), values.slice(half)] : [values]
})
</script>

<style>
.sheet {
  box-sizing: border-box;
  width: 794px;
  min-height: 1123px;
  padding: 60px 64px;
  background: #fff;
  color: #2b2326;
  font-family: 'DM Sans Variable', system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif;
  font-size: 15px;
  line-height: 1.45;
  text-align: left;
}

.sheet__head {
  display: flex;
  align-items: center;
  gap: 18px;
  padding-bottom: 22px;
  border-bottom: 2px solid #a8526c;
}

.sheet__logo {
  max-width: 120px;
  max-height: 76px;
  object-fit: contain;
}

.sheet__shop {
  flex: 1;
  min-width: 0;
}

.sheet__name {
  font-family: 'Cormorant Garamond', Georgia, serif;
  font-weight: 600;
  font-size: 36px;
  line-height: 1.1;
  color: #a8526c;
  overflow-wrap: anywhere;
}

.sheet__contact {
  margin-top: 6px;
  font-size: 13px;
  color: #6f6468;
  white-space: pre-line;
}

.sheet__doc {
  align-self: flex-end;
  font-size: 12px;
  font-weight: 600;
  letter-spacing: 1.6px;
  text-transform: uppercase;
  color: #6f6468;
  white-space: nowrap;
}

.sheet__details {
  display: grid;
  grid-template-columns: 1.35fr 1fr;
  gap: 8px 40px;
  padding: 24px 0 26px;
}

.sheet__row {
  display: flex;
  gap: 12px;
  padding: 4px 0;
}

.sheet__row span {
  flex: none;
  width: 78px;
  color: #6f6468;
}

.sheet__row b,
.sheet__row strong {
  min-width: 0;
  font-weight: 500;
  white-space: pre-line;
  overflow-wrap: anywhere;
}

.sheet__row strong {
  font-size: 17px;
  font-weight: 600;
}

.sheet__values {
  display: flex;
  align-items: flex-start;
  gap: 48px;
}

.sheet__values table {
  flex: 1;
  min-width: 0;
  border-collapse: collapse;
  border-top: 1px solid #e3dad5;
}

.sheet__values tr {
  break-inside: avoid;
}

.sheet__values th,
.sheet__values td {
  padding: 11px 2px;
  border-bottom: 1px solid #e3dad5;
  vertical-align: baseline;
}

.sheet__values th {
  font-weight: 400;
  text-align: left;
  overflow-wrap: anywhere;
}

.sheet__values td {
  width: 1%;
  padding-left: 16px;
  font-size: 18px;
  font-weight: 600;
  text-align: right;
  white-space: nowrap;
  font-variant-numeric: tabular-nums;
}

.sheet__values small {
  font-size: 12px;
  font-weight: 400;
  color: #6f6468;
}

.sheet__notes {
  margin-top: 30px;
  padding: 16px 18px;
  border: 1px solid #e3dad5;
  border-radius: 8px;
  break-inside: avoid;
}

.sheet__notes h2 {
  margin: 0 0 6px;
  font-size: 12px;
  line-height: 1.4;
  font-weight: 600;
  letter-spacing: 1.2px;
  text-transform: uppercase;
  color: #6f6468;
}

.sheet__notes p {
  margin: 0;
  white-space: pre-line;
  overflow-wrap: anywhere;
}
</style>
