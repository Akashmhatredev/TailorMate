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

        <!-- Shown until the Supabase project URL and key have been added (see README). -->
        <q-banner v-if="!isConfigured" rounded class="bg-orange-1 text-dark" role="alert">
          TailorMate is not connected to Supabase yet. Set <code>VITE_SUPABASE_URL</code> and
          <code>VITE_SUPABASE_ANON_KEY</code> (in <code>.env</code> locally, or in the Vercel project settings),
          then restart or redeploy.
        </q-banner>

        <template v-else>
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
            <q-banner v-if="notice" dense rounded class="bg-green-1 text-positive" role="status">{{ notice }}</q-banner>

            <q-btn type="submit" color="primary" unelevated size="lg" class="full-width" :loading="busy" :label="registering ? 'Create account' : 'Sign in'" />
          </q-form>

          <div v-if="signUpAllowed" class="text-center q-mt-lg tm-muted">
            {{ registering ? 'Already have an account?' : 'New to TailorMate?' }}
            <a href="#" class="text-weight-medium" @click.prevent="toggle">{{ registering ? 'Sign in' : 'Create an account' }}</a>
          </div>
        </template>
      </q-card-section>
    </q-card>
  </main>
</template>

<script setup>
import { onMounted, reactive, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { signIn, signUp, signUpOpen } from '../services/authService'
import { isConfigured } from '../services/supabase'

const route = useRoute()
const router = useRouter()

const registering = ref(false)
const signUpAllowed = ref(false)
const showPassword = ref(false)
const busy = ref(false)
const error = ref('')
const notice = ref('')
const form = reactive({ name: '', shop_name: '', email: '', password: '' })

const required = (value) => !!value?.trim() || 'Required'

onMounted(async () => {
  if (isConfigured) signUpAllowed.value = await signUpOpen()
})

function toggle() {
  registering.value = !registering.value
  error.value = ''
  notice.value = ''
}

async function submit() {
  busy.value = true
  error.value = ''
  notice.value = ''
  try {
    if (registering.value) {
      const signedIn = await signUp(form)
      if (!signedIn) {
        // The Supabase project asks new users to confirm their email before the first sign-in.
        registering.value = false
        form.password = ''
        notice.value = 'Account created. Open the confirmation link sent to your email, then sign in.'
        return
      }
    } else {
      await signIn(form.email, form.password)
    }
    // Only ever return to a screen inside the app.
    const redirect = route.query.redirect
    router.replace(typeof redirect === 'string' && /^\/(?!\/)/.test(redirect) ? redirect : '/')
  } catch (e) {
    error.value = e.message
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
