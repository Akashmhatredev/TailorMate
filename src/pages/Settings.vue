<template>
  <q-page class="tm-page" style="max-width: 760px">
    <header class="q-mb-lg">
      <h1 class="tm-title">Settings</h1>
      <p class="tm-subtitle">Shop details appear at the top of every measurement sheet.</p>
    </header>

    <q-banner v-if="error" rounded class="bg-red-1 text-negative" role="alert">
      {{ error }}
      <template #action><q-btn flat label="Try again" @click="load" /></template>
    </q-banner>

    <div v-else-if="loading" class="row justify-center q-pa-xl"><q-spinner color="primary" size="32px" /></div>

    <template v-else>
      <q-card class="q-mb-lg">
        <q-form greedy @submit="save">
          <q-card-section class="tm-stack">
            <h2 class="tm-section-title">Shop</h2>
            <q-input v-model="form.shop_name" outlined label="Shop name" maxlength="120" />
            <q-input v-model="form.phone" outlined type="tel" label="Shop phone" maxlength="20" :rules="[(v) => !v.trim() || isPhone(v)]" hide-bottom-space lazy-rules />
            <q-input v-model="form.address" outlined autogrow label="Shop address" maxlength="500" />

            <div>
              <div class="field-label">Logo (optional)</div>
              <div class="row items-center q-gutter-md">
                <div class="logo-box">
                  <img v-if="form.logo_url" :src="form.logo_url" alt="Shop logo" />
                  <q-icon v-else name="o_image" size="28px" color="grey-5" />
                </div>
                <div class="row q-gutter-sm">
                  <q-btn outline color="primary" :label="form.logo_url ? 'Change logo' : 'Upload logo'" @click="fileInput.click()" />
                  <q-btn v-if="form.logo_url" flat color="secondary" label="Remove" @click="form.logo_url = null" />
                </div>
                <input ref="fileInput" type="file" accept="image/*" hidden @change="pickLogo" />
              </div>
            </div>

            <div>
              <div class="field-label">Default unit for new measurements</div>
              <q-btn-toggle v-model="form.default_unit" :options="UNITS" unelevated toggle-color="primary" color="white" text-color="secondary" class="unit-toggle" />
            </div>
          </q-card-section>

          <q-card-actions align="right" class="q-px-md q-pb-md">
            <q-btn type="submit" unelevated color="primary" label="Save settings" :loading="saving" />
          </q-card-actions>
        </q-form>
      </q-card>

      <q-card>
        <q-card-section>
          <h2 class="tm-section-title q-mb-sm">Account</h2>
          <div class="row items-center q-gutter-md">
            <div class="col" style="min-width: 0">
              <div class="text-weight-medium ellipsis">{{ session.user?.name }}</div>
              <div class="tm-muted ellipsis">{{ session.user?.email }}</div>
            </div>
            <q-btn outline color="secondary" icon="o_logout" label="Sign out" @click="signOut" />
          </div>
        </q-card-section>
      </q-card>
    </template>
  </q-page>
</template>

<script setup>
import { onMounted, reactive, ref } from 'vue'
import { useQuasar } from 'quasar'
import { useRouter } from 'vue-router'
import { signOut as endSession } from '../services/authService'
import { loadShop, saveShop } from '../services/settingsService'
import { session } from '../stores/session'
import { UNITS } from '../utils/garments'

const LOGO_MAX_PX = 400
const LOGO_MAX_CHARS = 380000 // the database accepts up to 400,000

const $q = useQuasar()
const router = useRouter()
const fileInput = ref(null)
const loading = ref(true)
const saving = ref(false)
const error = ref('')
const form = reactive({ shop_name: '', phone: '', address: '', logo_url: null, default_unit: 'in' })

const isPhone = (value) => /^\+?\d{7,15}$/.test(value.replace(/[\s\-().]/g, '')) || 'Enter 7 to 15 digits'

function fill(shop) {
  form.shop_name = shop.shop_name || ''
  form.phone = shop.phone || ''
  form.address = shop.address || ''
  form.logo_url = shop.logo_url
  form.default_unit = shop.default_unit
}

async function load() {
  loading.value = true
  error.value = ''
  try {
    fill(await loadShop())
  } catch (e) {
    error.value = e.message
  } finally {
    loading.value = false
  }
}

// Any picture the browser can open is shrunk and re-saved as PNG (or JPG when a PNG would be
// too heavy), so the logo is small and works in the Word export too.
async function pickLogo(event) {
  const file = event.target.files[0]
  event.target.value = ''
  if (!file) return
  try {
    const image = await createImageBitmap(file)
    const ratio = Math.min(1, LOGO_MAX_PX / Math.max(image.width, image.height))
    const canvas = document.createElement('canvas')
    canvas.width = Math.max(1, Math.round(image.width * ratio))
    canvas.height = Math.max(1, Math.round(image.height * ratio))
    const context = canvas.getContext('2d')
    context.drawImage(image, 0, 0, canvas.width, canvas.height)
    let logo = canvas.toDataURL('image/png')
    if (logo.length > LOGO_MAX_CHARS) {
      context.globalCompositeOperation = 'destination-over'
      context.fillStyle = '#ffffff'
      context.fillRect(0, 0, canvas.width, canvas.height)
      logo = canvas.toDataURL('image/jpeg', 0.85)
    }
    form.logo_url = logo
  } catch {
    $q.notify({ type: 'negative', message: 'That file could not be read as an image. Try a PNG or JPG.' })
  }
}

async function save() {
  saving.value = true
  try {
    fill(await saveShop(form))
    $q.notify({ type: 'positive', message: 'Settings saved' })
  } catch (e) {
    $q.notify({ type: 'negative', message: e.message })
  } finally {
    saving.value = false
  }
}

async function signOut() {
  await endSession()
  router.replace({ name: 'login' })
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

.logo-box {
  width: 96px;
  height: 72px;
  display: grid;
  place-items: center;
  border: 1px dashed #dcd3cd;
  border-radius: 8px;
  background: #fff;
  overflow: hidden;
}

.logo-box img {
  max-width: 100%;
  max-height: 100%;
  object-fit: contain;
}

.unit-toggle {
  border: 1px solid #dcd3cd;
  border-radius: 8px;
}
</style>
