<template>
  <q-dialog :model-value="modelValue" persistent @update:model-value="$emit('update:modelValue', $event)" @before-show="reset">
    <q-card style="width: 520px; max-width: 96vw">
      <q-form greedy @submit="save">
        <q-card-section class="row items-center q-pb-sm">
          <h2 class="tm-section-title" style="font-size: 18px">{{ customer ? 'Edit customer' : 'Add customer' }}</h2>
          <q-space />
          <q-btn v-close-popup flat round dense icon="o_close" color="secondary" aria-label="Close" />
        </q-card-section>

        <q-card-section class="tm-stack q-pt-sm">
          <q-input v-model="form.name" outlined label="Customer name *" maxlength="120" autofocus :rules="[(v) => !!v.trim() || 'Enter the customer name']" hide-bottom-space lazy-rules />
          <div class="tm-pair">
            <q-input v-model="form.phone" outlined type="tel" label="Mobile number *" maxlength="20" :rules="[isPhone]" hide-bottom-space lazy-rules />
            <q-input v-model="form.alternate_phone" outlined type="tel" label="Alternate number" maxlength="20" :rules="[(v) => !v.trim() || isPhone(v)]" hide-bottom-space lazy-rules />
          </div>
          <q-input v-model="form.address" outlined autogrow label="Address" maxlength="500" />
          <q-input v-model="form.notes" outlined autogrow label="Notes" maxlength="2000" hint="Preferences, fitting remarks, anything worth remembering" />
        </q-card-section>

        <q-card-actions align="right" class="q-px-md q-pb-md">
          <q-btn v-close-popup flat color="secondary" label="Cancel" />
          <q-btn type="submit" unelevated color="primary" :loading="saving" :label="customer ? 'Save changes' : 'Add customer'" />
        </q-card-actions>
      </q-form>
    </q-card>
  </q-dialog>
</template>

<script setup>
import { reactive, ref } from 'vue'
import { useQuasar } from 'quasar'
import { createCustomer, updateCustomer } from '../../services/customerService'

const props = defineProps({
  modelValue: { type: Boolean, default: false },
  customer: { type: Object, default: null }, // null adds a new customer
})
const emit = defineEmits(['update:modelValue', 'saved'])

const $q = useQuasar()
const saving = ref(false)
const form = reactive({ name: '', phone: '', alternate_phone: '', address: '', notes: '' })

const isPhone = (value) => /^\+?\d{7,15}$/.test(value.replace(/[\s\-().]/g, '')) || 'Enter 7 to 15 digits'

function reset() {
  for (const key of Object.keys(form)) form[key] = props.customer?.[key] ?? ''
}

async function save() {
  saving.value = true
  try {
    const data = props.customer ? await updateCustomer(props.customer.id, form) : await createCustomer(form)
    $q.notify({ type: 'positive', message: props.customer ? 'Customer updated' : 'Customer added' })
    emit('saved', data)
    emit('update:modelValue', false)
  } catch (error) {
    $q.notify({ type: 'negative', message: error.message })
  } finally {
    saving.value = false
  }
}
</script>
