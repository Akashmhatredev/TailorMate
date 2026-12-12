<template>
  <main class="login">
    <q-card class="login__card">
      <q-card-section class="q-pa-lg">
        <div class="text-center q-mb-lg">
          <div class="tm-wordmark" style="font-size: 36px">Tailor<span>Mate</span></div>
          <p class="tm-subtitle" style="margin-top: 8px">
            {{ registering ? 'Create your shop account' : 'Customers and measurements, in one place' }}
          </p>
        </div>

        <q-form greedy class="tm-stack" @submit="submit">
          <template v-if="registering">
            <q-input v-model="form.name" outlined label="Your name" autocomplete="name" maxlength="120" :rules="[required]" hide-bottom-space lazy-rules />
            <q-input v-model="form.shop_name" outlined label="Shop name (optional)" autocomplete="organization" maxlength="120" />
          </template>
          <q-input v-model="form.email" outlined type="email" label="Email" autocomplete="email" :rules="[required]" hide-bottom-space lazy-rules />
          <q-input
            v-model="form.password"
            outlined
            :type="showPassword ? 'text' : 'password'"
            label="Password"
            :autocomplete="registering ? 'new-password' : 'current-password'"
            :hint="registering ? 'At least 8 characters' : undefined"
            :rules="[required, (v) => !registering || v.length >= 8 || 'Use at least 8 characters']"
            hide-bottom-space
            lazy-rules
          >
            <template #append>
              <q-icon
                :name="showPassword ? 'o_visibility_off' : 'o_visibility'"
                class="cursor-pointer"
                role="button"
                :aria-label="showPassword ? 'Hide password' : 'Show password'"
                @click="showPassword = !showPassword"
              />
            </template>
          </q-input>

          <q-banner v-if="error" dense rounded class="bg-red-1 text-negative" role="alert">{{ error }}</q-banner>

          <q-btn type="submit" color="primary" unelevated size="lg" class="full-width" :loading="busy" :label="registering ? 'Create account' : 'Sign in'" />
        </q-form>

        <div v-if="registrationOpen" class="text-center q-mt-lg tm-muted">
          {{ registering ? 'Already have an account?' : 'New to TailorMate?' }}
          <a href="#" class="text-weight-medium" @click.prevent="toggle">{{ registering ? 'Sign in' : 'Create an account' }}</a>
        </div>
      </q-card-section>
    </q-card>
  </main>
</template>

<script setup>
import { onMounted, reactive, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import api, { errorMessage } from '../api'
import { setSession } from '../session'

const route = useRoute()
const router = useRouter()

const registering = ref(false)
const registrationOpen = ref(false)
const showPassword = ref(false)
const busy = ref(false)
const error = ref('')
const form = reactive({ name: '', shop_name: '', email: '', password: '' })

const required = (value) => !!value?.trim() || 'Required'

onMounted(async () => {
  try {
    registrationOpen.value = (await api.get('/auth/status')).data.registration_open
  } catch {
    registrationOpen.value = false
  }
})

function toggle() {
  registering.value = !registering.value
  error.value = ''
}

async function submit() {
  busy.value = true
  error.value = ''
  try {
    const { data } = registering.value
      ? await api.post('/auth/register', form)
      : await api.post('/auth/login', { email: form.email, password: form.password })
    setSession(data)
    // Only ever return to a screen inside the app.
    const redirect = route.query.redirect
    router.replace(typeof redirect === 'string' && /^\/(?!\/)/.test(redirect) ? redirect : '/')
  } catch (e) {
    error.value = errorMessage(e)
  } finally {
    busy.value = false
  }
}
</script>

<style scoped>
.login {
  min-height: 100vh;
  min-height: 100dvh;
  display: grid;
  place-items: center;
  padding: 24px 16px;
}

.login__card {
  width: 100%;
  max-width: 420px;
}
</style>
