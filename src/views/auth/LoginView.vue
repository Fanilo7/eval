<script setup>
import { ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useAuth } from '../../composables/auth/useAuth'

const route = useRoute()
const router = useRouter()
const { login } = useAuth()

const email = ref('')
const password = ref('')
const loading = ref(false)
const errorMessage = ref('')

const formatError = (error) => {
  if (error?.code === 'INVALID_CREDENTIALS') {
    return 'Identifiants invalides.'
  }
  if (error?.code === 'MISSING_API_KEY') {
    return 'Cle API manquante dans .env.local.'
  }
  if (error?.code === 'MISSING_ADMIN_ENV') {
    return 'Configuration admin manquante dans .env.local.'
  }
  if (error?.code === 'MISSING_ENV') {
    return 'Configuration manquante dans .env.local.'
  }
  if (error?.code === 'TOKEN_MISSING') {
    return 'Token admin introuvable dans la reponse.'
  }
  if (error?.code === 'NETWORK_ERROR') {
    return 'Connexion impossible au Back Office.'
  }
  return error?.message || 'Erreur inconnue.'
}

const handleSubmit = async () => {
  errorMessage.value = ''
  loading.value = true

  try {
    const cleanEmail = email.value.trim()
    const cleanPassword = password.value

    if (!cleanEmail || !cleanPassword) {
      throw new Error('Email et mot de passe requis.')
    }

    await login({ email: cleanEmail, password: cleanPassword })

    const redirectTarget =
      typeof route.query.redirect === 'string'
        ? route.query.redirect
        : '/dashboard'

    router.replace(redirectTarget)
  } catch (error) {
    errorMessage.value = formatError(error)
  } finally {
    loading.value = false
  }
}
</script>

<template>
  <div class="auth-root">
    <div class="auth-pattern" aria-hidden="true"></div>

    <main class="auth-center">
      <div class="auth-brand">
        <div class="auth-brand-mark">
          <svg width="20" height="20" viewBox="0 0 20 20" fill="none">
            <path d="M3 5h14M3 10h10M3 15h12" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>
          </svg>
        </div>
        <span class="auth-brand-name">PrestaShop</span>
        <span class="auth-brand-sub">Back Office</span>
      </div>

      <section class="auth-card">
        <div class="auth-card-top">
          <h1 class="auth-title">Connexion</h1>
          <p class="auth-subtitle">Accédez à l'espace d'administration.</p>
        </div>

        <form class="auth-form" @submit.prevent="handleSubmit">
          <div class="auth-field">
            <label class="auth-label" for="email">Email</label>
            <input
              id="email"
              v-model="email"
              class="auth-input"
              type="email"
              autocomplete="username"
              placeholder="admin@example.com"
            />
          </div>

          <div class="auth-field">
            <label class="auth-label" for="password">Mot de passe</label>
            <input
              id="password"
              v-model="password"
              class="auth-input"
              type="password"
              autocomplete="current-password"
              placeholder="••••••••"
            />
          </div>

          <div v-if="errorMessage" class="auth-error" role="alert">
            <svg width="14" height="14" viewBox="0 0 14 14" fill="none" style="flex-shrink:0">
              <circle cx="7" cy="7" r="6" stroke="currentColor" stroke-width="1.5"/>
              <path d="M7 4v3.5M7 10h.01" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/>
            </svg>
            {{ errorMessage }}
          </div>

          <button class="auth-submit" type="submit" :disabled="loading">
            <span v-if="loading" class="auth-spinner"></span>
            <span>{{ loading ? 'Connexion...' : 'Se connecter' }}</span>
          </button>
        </form>

        <details class="auth-help">
          <summary class="auth-help-toggle">Besoin d'aide ?</summary>
          <div class="auth-help-body">
            <p>L'auth admin passe par <code>/ps/adminps...</code> via le proxy Vite. En prod, configurez le proxy Nginx.</p>
            <p>La clé WebService (dans <code>.env.local</code>) doit avoir accès aux ressources utilisées.</p>
          </div>
        </details>
      </section>

      <p class="auth-footer">PrestaShop · Administration interne</p>
    </main>
  </div>
</template>

<style scoped>
.auth-root {
  min-height: 100vh;
  background: #111010;
  display: flex;
  align-items: center;
  justify-content: center;
  position: relative;
  padding: 40px 16px;
}

.auth-pattern {
  position: fixed;
  inset: 0;
  pointer-events: none;
  z-index: 0;
  background-image: radial-gradient(circle, rgba(217,119,6,0.12) 1px, transparent 1px);
  background-size: 28px 28px;
  opacity: 1;
}

.auth-center {
  position: relative;
  z-index: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 24px;
  width: 100%;
  max-width: 420px;
}

/* Brand above card */
.auth-brand {
  display: flex;
  align-items: center;
  gap: 10px;
}

.auth-brand-mark {
  width: 34px;
  height: 34px;
  background: var(--accent);
  border-radius: var(--radius-sm);
  display: flex;
  align-items: center;
  justify-content: center;
  color: #fff;
  flex-shrink: 0;
}

.auth-brand-name {
  font-size: 17px;
  font-weight: 900;
  color: #f5f1ea;
  letter-spacing: -0.02em;
  text-transform: uppercase;
}

.auth-brand-sub {
  font-size: 10px;
  font-weight: 700;
  color: var(--text-muted);
  text-transform: uppercase;
  letter-spacing: 0.12em;
  padding: 2px 7px;
  border: 1px solid var(--border);
  border-radius: 2px;
  background: var(--surface);
}

/* Card */
.auth-card {
  width: 100%;
  background: var(--surface);
  border: 1.5px solid var(--border);
  border-radius: var(--radius-lg);
  padding: 36px 32px;
  box-shadow: 0 4px 24px rgba(0,0,0,0.06);
}

.auth-card-top {
  margin-bottom: 28px;
  padding-bottom: 20px;
  border-bottom: 1px solid var(--border-light);
}

.auth-title {
  font-size: 24px;
  font-weight: 900;
  color: var(--text);
  letter-spacing: -0.02em;
  margin: 0 0 6px;
}

.auth-subtitle {
  font-size: 13px;
  color: var(--text-muted);
  margin: 0;
  line-height: 1.5;
}

/* Form */
.auth-form {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.auth-field {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.auth-label {
  font-size: 11px;
  font-weight: 800;
  text-transform: uppercase;
  letter-spacing: 0.09em;
  color: var(--text-secondary);
}

.auth-input {
  height: 44px;
  border: 1.5px solid var(--border);
  border-radius: var(--radius-md);
  padding: 0 14px;
  font-size: 14px;
  font-family: inherit;
  background: var(--bg);
  color: var(--text);
  transition: border-color 120ms ease, box-shadow 120ms ease;
}

.auth-input::placeholder {
  color: var(--text-muted);
  opacity: 0.55;
}

.auth-input:focus {
  outline: none;
  border-color: var(--accent);
  box-shadow: 0 0 0 3px var(--accent-light);
  background: var(--surface);
}

.auth-error {
  display: flex;
  align-items: flex-start;
  gap: 8px;
  padding: 10px 14px;
  background: var(--danger-light);
  border-left: 3px solid var(--danger);
  border-radius: var(--radius-sm);
  color: var(--danger);
  font-size: 13px;
  line-height: 1.4;
}

.auth-submit {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  height: 46px;
  border: none;
  border-radius: var(--radius-md);
  background: var(--accent);
  color: #fff;
  font-size: 13px;
  font-weight: 800;
  text-transform: uppercase;
  letter-spacing: 0.08em;
  cursor: pointer;
  font-family: inherit;
  transition: background 120ms ease, transform 80ms ease;
  margin-top: 4px;
}

.auth-submit:hover:not(:disabled) {
  background: var(--accent-hover);
}

.auth-submit:active:not(:disabled) {
  transform: translateY(1px);
}

.auth-submit:disabled {
  opacity: 0.5;
  cursor: wait;
}

.auth-spinner {
  width: 14px;
  height: 14px;
  border: 2px solid rgba(255,255,255,0.35);
  border-top-color: #fff;
  border-radius: 50%;
  animation: spin 0.6s linear infinite;
}

@keyframes spin {
  to { transform: rotate(360deg); }
}

/* Help section */
.auth-help {
  margin-top: 20px;
  padding-top: 16px;
  border-top: 1px solid var(--border-light);
}

.auth-help-toggle {
  font-size: 12px;
  font-weight: 700;
  color: var(--text-muted);
  cursor: pointer;
  list-style: none;
  user-select: none;
  text-transform: uppercase;
  letter-spacing: 0.06em;
}

.auth-help-toggle::-webkit-details-marker {
  display: none;
}

.auth-help-body {
  margin-top: 12px;
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.auth-help-body p {
  font-size: 12px;
  color: var(--text-muted);
  line-height: 1.6;
  margin: 0;
}

.auth-help-body code {
  font-family: 'Courier New', monospace;
  font-size: 11px;
  background: var(--bg);
  border: 1px solid var(--border);
  padding: 1px 4px;
  border-radius: 2px;
}

/* Footer */
.auth-footer {
  font-size: 11px;
  color: rgba(245, 241, 234, 0.4);
  text-transform: uppercase;
  letter-spacing: 0.1em;
  margin: 0;
}

@media (max-width: 480px) {
  .auth-card {
    padding: 28px 20px;
  }
}
</style>
