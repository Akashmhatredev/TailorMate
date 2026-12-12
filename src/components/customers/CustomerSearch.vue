<template>
  <!-- Type-ahead search that opens the chosen customer's profile. -->
  <q-select
    :model-value="null"
    :options="options"
    outlined
    use-input
    hide-dropdown-icon
    input-debounce="250"
    option-value="id"
    option-label="name"
    label="Search customers by name or mobile"
    behavior="menu"
    @filter="search"
    @update:model-value="open"
  >
    <template #prepend><q-icon name="o_search" /></template>
    <template #option="scope">
      <q-item v-bind="scope.itemProps">
        <q-item-section avatar style="min-width: 50px"><div class="tm-avatar">{{ initial(scope.opt.name) }}</div></q-item-section>
        <q-item-section>
          <q-item-label>{{ scope.opt.name }}</q-item-label>
          <q-item-label caption class="tm-num">{{ scope.opt.phone }}</q-item-label>
        </q-item-section>
      </q-item>
    </template>
    <template #no-option>
      <q-item><q-item-section class="tm-muted">No customers found</q-item-section></q-item>
    </template>
  </q-select>
</template>

<script setup>
import { ref } from 'vue'
import { useRouter } from 'vue-router'
import { listCustomers } from '../../services/customerService'
import { initial } from '../../utils/format'

const router = useRouter()
const options = ref([])

async function search(text, update, abort) {
  const q = text.trim()
  if (!q) return abort()
  try {
    const data = await listCustomers({ q, perPage: 8 })
    update(() => {
      options.value = data.items
    })
  } catch {
    abort()
  }
}

function open(customer) {
  if (customer) router.push({ name: 'customer', params: { customerId: customer.id } })
}
</script>
