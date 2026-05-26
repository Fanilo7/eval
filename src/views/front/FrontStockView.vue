<script setup>
import { ref, onMounted } from 'vue'
import { fetchCategoriesForFront, reduceStockByCategory } from '../../api/frontStock'
import { readEnv } from '../../config/runtimeEnv'

// ─── Password gate ────────────────────────────────────────────────────────────
const FRONT_STOCK_PASSWORD = readEnv('VITE_FRONT_STOCK_PASSWORD')
const unlocked = ref(false)
const passwordInput = ref('')
const passwordError = ref('')

function submitPassword() {
  if (passwordInput.value === FRONT_STOCK_PASSWORD) {
    unlocked.value = true
    passwordError.value = ''
    sessionStorage.setItem('frontStockUnlocked', '1')
  } else {
    passwordError.value = 'Mot de passe incorrect.'
    passwordInput.value = ''
  }
}

// ─── Categories ───────────────────────────────────────────────────────────────
const categories = ref([])
const categoriesLoading = ref(false)
const categoriesError = ref('')

async function loadCategories() {
  categoriesLoading.value = true
  categoriesError.value = ''
  try {
    categories.value = await fetchCategoriesForFront()
  } catch (e) {
    categoriesError.value = 'Impossible de charger les catégories.'
  } finally {
    categoriesLoading.value = false
  }
}

// ─── Form ─────────────────────────────────────────────────────────────────────
const selectedCategoryId = ref('')
const selectedCategoryName = ref('')
const quantity = ref('')
const formError = ref('')

function onCategoryChange() {
  const cat = categories.value.find((c) => c.id === selectedCategoryId.value)
  selectedCategoryName.value = cat?.name ?? ''
}

function validateForm() {
  if (!selectedCategoryId.value) return 'Veuillez sélectionner une catégorie.'
  const q = Number(quantity.value)
  if (!quantity.value || isNaN(q) || !Number.isInteger(q) || q <= 0) {
    return 'La quantité doit être un entier strictement positif.'
  }
  return null
}

// ─── Submission ───────────────────────────────────────────────────────────────
const submitting = ref(false)
const report = ref(null)
const successMessage = ref('')
const submitError = ref('')

async function handleSubmit() {
  formError.value = ''
  submitError.value = ''
  successMessage.value = ''
  report.value = null

  const err = validateForm()
  if (err) { formError.value = err; return }

  submitting.value = true
  try {
    const result = await reduceStockByCategory({
      categoryId: selectedCategoryId.value,
      categoryName: selectedCategoryName.value,
      qty: Number(quantity.value),
    })
    report.value = result
    successMessage.value = `Opération terminée — ${result.actualTotal} unité(s) déduites sur ${result.productCount} produit(s).`
  } catch (e) {
    submitError.value = e?.message || 'Une erreur est survenue.'
  } finally {
    submitting.value = false
  }
}

function resetForm() {
  selectedCategoryId.value = ''
  selectedCategoryName.value = ''
  quantity.value = ''
  formError.value = ''
  submitError.value = ''
  successMessage.value = ''
  report.value = null
}

// ─── Init ─────────────────────────────────────────────────────────────────────
onMounted(() => {
  if (sessionStorage.getItem('frontStockUnlocked') === '1') {
    unlocked.value = true
  }
  loadCategories()
})
</script>

<template>
  <div class="page-root">
  <!-- ── PASSWORD GATE ─────────────────────────────────────────────────────── -->
  <div v-if="!unlocked" class="gate-wrap">
    <div class="gate-card">
      <div class="gate-icon">
        <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
          <rect x="3" y="11" width="18" height="11" rx="2" ry="2"/>
          <path d="M7 11V7a5 5 0 0 1 10 0v4"/>
        </svg>
      </div>
      <h1>Accès restreint</h1>
      <p>Cette page est réservée au front office. Veuillez saisir le mot de passe administrateur.</p>
      <form @submit.prevent="submitPassword" class="gate-form">
        <label>
          <span>Mot de passe</span>
          <input
            v-model="passwordInput"
            type="password"
            placeholder="••••••••"
            autocomplete="current-password"
            autofocus
          />
        </label>
        <p v-if="passwordError" class="msg-error">{{ passwordError }}</p>
        <button type="submit" class="btn-primary">Déverrouiller</button>
      </form>
    </div>
  </div>

  <!-- ── MAIN PAGE ─────────────────────────────────────────────────────────── -->
  <div v-else class="stock-wrap">
    <header class="page-header">
      <div class="header-label">Front Office</div>
      <h1>Gestion du stock disponible</h1>
      <p>Réduisez le stock de tous les produits d'une catégorie en une seule opération.</p>
    </header>

    <div class="content-grid">
      <!-- ── Form card ─────────────────────────────────────────────────────── -->
      <section class="card form-card">
        <h2 class="card-title">Nouvelle réduction</h2>

        <p v-if="categoriesError" class="msg-error">{{ categoriesError }}</p>

        <form @submit.prevent="handleSubmit" novalidate>
          <!-- Category -->
          <div class="field">
            <label for="category">Catégorie</label>
            <div class="select-wrap">
              <select
                id="category"
                v-model="selectedCategoryId"
                @change="onCategoryChange"
                :disabled="categoriesLoading || submitting"
                required
              >
                <option value="" disabled>
                  {{ categoriesLoading ? 'Chargement…' : 'Sélectionner une catégorie' }}
                </option>
                <option v-for="cat in categories" :key="cat.id" :value="cat.id">
                  {{ cat.name }}
                </option>
              </select>
              <svg class="select-arrow" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5">
                <polyline points="6 9 12 15 18 9"/>
              </svg>
            </div>
          </div>

          <!-- Quantity -->
          <div class="field">
            <label for="qty">Quantité à déduire</label>
            <input
              id="qty"
              v-model.number="quantity"
              type="number"
              min="1"
              step="1"
              placeholder="Ex : 10"
              :disabled="submitting"
              required
            />
          </div>

          <!-- Validation errors -->
          <p v-if="formError" class="msg-error">{{ formError }}</p>
          <p v-if="submitError" class="msg-error">{{ submitError }}</p>

          <!-- Actions -->
          <div class="form-actions">
            <button type="button" class="btn-ghost" @click="resetForm" :disabled="submitting">
              Réinitialiser
            </button>
            <button type="submit" class="btn-primary" :disabled="submitting || categoriesLoading">
              <span v-if="submitting" class="spinner" aria-hidden="true"></span>
              <span>{{ submitting ? 'Traitement…' : 'Valider' }}</span>
            </button>
          </div>
        </form>
      </section>

      <!-- ── Report card ────────────────────────────────────────────────────── -->
      <section v-if="report" class="card report-card">
        <div class="report-header">
          <h2 class="card-title">Rapport d'opération</h2>
          <span class="badge-success">Terminé</span>
        </div>

        <p v-if="successMessage" class="msg-success">{{ successMessage }}</p>

        <!-- Summary KPIs -->
        <div class="kpi-grid">
          <div class="kpi">
            <span class="kpi-label">Catégorie</span>
            <span class="kpi-value">{{ report.categoryName }}</span>
          </div>
          <div class="kpi">
            <span class="kpi-label">Qté demandée</span>
            <span class="kpi-value">{{ report.requestedQty }}</span>
          </div>
          <div class="kpi">
            <span class="kpi-label">Produits concernés</span>
            <span class="kpi-value">{{ report.productCount }}</span>
          </div>
          <div class="kpi kpi-theory">
            <span class="kpi-label">Total théorique</span>
            <span class="kpi-value">{{ report.theoreticalTotal }}</span>
            <span class="kpi-hint">qté × nb produits</span>
          </div>
          <div class="kpi kpi-actual">
            <span class="kpi-label">Total réellement déduit</span>
            <span class="kpi-value accent">{{ report.actualTotal }}</span>
            <span class="kpi-hint">stocks disponibles réels</span>
          </div>
        </div>

        <!-- Detail table -->
        <div class="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Produit</th>
                <th class="num">Stock avant</th>
                <th class="num">Déduit</th>
                <th class="num">Stock après</th>
                <th class="center">Statut</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="line in report.lines" :key="line.productId" :class="{ 'row-warn': line.stockBefore < report.requestedQty && !line.skipped, 'row-skip': line.skipped }">
                <td class="product-name">
                  <span class="pid">#{{ line.productId }}</span>
                  {{ line.productName }}
                </td>
                <td class="num">{{ line.stockBefore }}</td>
                <td class="num">{{ line.deducted }}</td>
                <td class="num">{{ line.stockAfter }}</td>
                <td class="center">
                  <span v-if="line.skipped" class="badge badge-skip">Ignoré</span>
                  <span v-else-if="line.stockBefore < report.requestedQty" class="badge badge-warn">Clamped à 0</span>
                  <span v-else class="badge badge-ok">OK</span>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      <!-- ── Empty state (before first submit) ─────────────────────────────── -->
      <section v-else class="card empty-card">
        <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" class="empty-icon">
          <rect x="2" y="3" width="20" height="14" rx="2"/>
          <path d="M8 21h8M12 17v4"/>
          <path d="M7 8h10M7 12h6"/>
        </svg>
        <p>Le rapport s'affichera ici après validation du formulaire.</p>
      </section>
    </div>
  </div>
  </div>
</template>

<style scoped>
/* ─── Layout ─────────────────────────────────────────────────────────────── */
.page-root {
  display: contents;
}

.gate-wrap,
.stock-wrap {
  min-height: calc(100vh - 68px);
  padding: 40px 20px 60px;
  background: linear-gradient(160deg, var(--front-bg) 0%, #e8e3f4 100%);
}

.gate-wrap {
  display: grid;
  place-items: center;
}

.stock-wrap {
  max-width: 1140px;
  margin: 0 auto;
}

/* ─── Gate card ──────────────────────────────────────────────────────────── */
.gate-card {
  width: min(440px, 100%);
  background: var(--front-surface);
  border-radius: 20px;
  padding: 40px 36px;
  box-shadow: var(--shadow-xl);
  border: 1px solid var(--front-border);
  display: grid;
  gap: 20px;
  text-align: center;
}

.gate-icon {
  width: 64px;
  height: 64px;
  border-radius: 50%;
  background: var(--front-accent-light);
  color: var(--front-accent);
  display: grid;
  place-items: center;
  margin: 0 auto;
  border: 1.5px solid rgba(217,119,6,.2);
}

.gate-card h1 {
  font-size: 22px;
  font-weight: 800;
  letter-spacing: -0.02em;
  color: var(--front-text);
  margin: 0;
}

.gate-card p {
  color: var(--front-muted);
  font-size: 14px;
  line-height: 1.6;
  margin: 0;
}

.gate-form {
  display: grid;
  gap: 14px;
  text-align: left;
}

/* ─── Page header ────────────────────────────────────────────────────────── */
.page-header {
  margin-bottom: 32px;
  display: grid;
  gap: 8px;
}

.header-label {
  font-size: 11px;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.12em;
  color: var(--front-accent);
  background: var(--front-accent-light);
  border: 1px solid rgba(217,119,6,.18);
  border-radius: 999px;
  padding: 4px 12px;
  width: fit-content;
}

.page-header h1 {
  font-size: 30px;
  font-weight: 800;
  letter-spacing: -0.03em;
  color: var(--front-text);
  margin: 0;
}

.page-header p {
  color: var(--front-muted);
  font-size: 15px;
  line-height: 1.6;
  margin: 0;
}

/* ─── Content grid ───────────────────────────────────────────────────────── */
.content-grid {
  display: grid;
  grid-template-columns: 360px 1fr;
  gap: 24px;
  align-items: start;
}

@media (max-width: 820px) {
  .content-grid {
    grid-template-columns: 1fr;
  }
}

/* ─── Cards ──────────────────────────────────────────────────────────────── */
.card {
  background: var(--front-surface);
  border-radius: 16px;
  padding: 28px;
  border: 1px solid var(--front-border);
  box-shadow: var(--shadow-md);
}

.card-title {
  font-size: 16px;
  font-weight: 700;
  color: var(--front-text);
  margin: 0 0 20px;
  letter-spacing: -0.01em;
}

/* ─── Form fields ────────────────────────────────────────────────────────── */
.field {
  display: grid;
  gap: 6px;
  margin-bottom: 16px;
}

.field label {
  font-size: 11px;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.08em;
  color: var(--front-muted);
}

.select-wrap {
  position: relative;
}

.select-wrap select {
  width: 100%;
  appearance: none;
  height: 44px;
  border-radius: 10px;
  border: 1.5px solid var(--front-border);
  padding: 0 40px 0 14px;
  font-size: 14px;
  font-family: inherit;
  background: var(--front-surface-muted);
  color: var(--front-text);
  cursor: pointer;
  transition: border-color 150ms ease, box-shadow 150ms ease;
}

.select-wrap select:focus {
  outline: none;
  border-color: var(--front-accent);
  box-shadow: 0 0 0 3px var(--front-accent-light);
  background: var(--front-surface);
}

.select-arrow {
  position: absolute;
  right: 12px;
  top: 50%;
  transform: translateY(-50%);
  pointer-events: none;
  color: var(--front-muted);
}

input[type="number"] {
  width: 100%;
  height: 44px;
  border-radius: 10px;
  border: 1.5px solid var(--front-border);
  padding: 0 14px;
  font-size: 14px;
  font-family: inherit;
  background: var(--front-surface-muted);
  color: var(--front-text);
  transition: border-color 150ms ease, box-shadow 150ms ease;
  box-sizing: border-box;
}

input[type="number"]:focus,
input[type="password"]:focus {
  outline: none;
  border-color: var(--front-accent);
  box-shadow: 0 0 0 3px var(--front-accent-light);
  background: var(--front-surface);
}

input[type="password"] {
  width: 100%;
  height: 44px;
  border-radius: 10px;
  border: 1.5px solid var(--front-border);
  padding: 0 14px;
  font-size: 14px;
  font-family: inherit;
  background: var(--front-surface-muted);
  color: var(--front-text);
  transition: border-color 150ms ease, box-shadow 150ms ease;
  box-sizing: border-box;
}

/* ─── Buttons ────────────────────────────────────────────────────────────── */
.form-actions {
  display: flex;
  gap: 10px;
  justify-content: flex-end;
  margin-top: 4px;
}

.btn-primary {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  height: 44px;
  padding: 0 24px;
  border-radius: 999px;
  border: none;
  background: linear-gradient(135deg, #d97706 0%, #b45309 100%);
  color: white;
  font-weight: 700;
  font-size: 14px;
  font-family: inherit;
  cursor: pointer;
  transition: all 150ms ease;
  box-shadow: 0 4px 14px rgba(217,119,6,.35);
}

.btn-primary:disabled {
  opacity: 0.6;
  cursor: wait;
}

.btn-primary:hover:not(:disabled) {
  transform: translateY(-1px);
  box-shadow: 0 6px 20px rgba(217,119,6,.45);
}

.btn-ghost {
  height: 44px;
  padding: 0 18px;
  border-radius: 999px;
  border: 1.5px solid var(--front-border);
  background: transparent;
  color: var(--front-muted);
  font-weight: 600;
  font-size: 14px;
  font-family: inherit;
  cursor: pointer;
  transition: all 150ms ease;
}

.btn-ghost:hover:not(:disabled) {
  border-color: var(--front-accent);
  color: var(--front-accent);
}

/* ─── Spinner ────────────────────────────────────────────────────────────── */
.spinner {
  width: 14px;
  height: 14px;
  border: 2px solid rgba(255,255,255,.4);
  border-top-color: white;
  border-radius: 50%;
  animation: spin 0.7s linear infinite;
  flex-shrink: 0;
}

@keyframes spin { to { transform: rotate(360deg); } }

/* ─── Messages ───────────────────────────────────────────────────────────── */
.msg-error {
  font-size: 13px;
  margin: 0 0 12px;
  padding: 10px 14px;
  background: var(--danger-light);
  color: var(--danger);
  border-radius: 8px;
  border-left: 3px solid var(--danger);
}

.msg-success {
  font-size: 13px;
  margin: 0 0 20px;
  padding: 10px 14px;
  background: var(--success-light);
  color: var(--success);
  border-radius: 8px;
  border-left: 3px solid var(--success);
}

/* ─── Report card ────────────────────────────────────────────────────────── */
.report-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 20px;
}

.report-header .card-title {
  margin: 0;
}

.badge-success {
  font-size: 11px;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.08em;
  padding: 4px 10px;
  border-radius: 999px;
  background: var(--success-light);
  color: var(--success);
  border: 1px solid rgba(21,128,61,.15);
}

/* ─── KPIs ───────────────────────────────────────────────────────────────── */
.kpi-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(140px, 1fr));
  gap: 12px;
  margin-bottom: 24px;
}

.kpi {
  background: var(--front-surface-muted);
  border-radius: 10px;
  padding: 12px 14px;
  border: 1px solid var(--front-border);
  display: grid;
  gap: 2px;
}

.kpi-label {
  font-size: 10px;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.08em;
  color: var(--front-muted);
}

.kpi-value {
  font-size: 22px;
  font-weight: 800;
  letter-spacing: -0.02em;
  color: var(--front-text);
  word-break: break-word;
}

.kpi-value.accent {
  color: var(--front-accent);
}

.kpi-hint {
  font-size: 10px;
  color: var(--front-muted);
}

.kpi-theory {
  border-color: rgba(99,102,241,.2);
  background: rgba(99,102,241,.04);
}

.kpi-actual {
  border-color: rgba(217,119,6,.2);
  background: var(--front-accent-light);
}

/* ─── Detail table ───────────────────────────────────────────────────────── */
.table-wrap {
  overflow-x: auto;
  border-radius: 10px;
  border: 1px solid var(--front-border);
}

table {
  width: 100%;
  border-collapse: collapse;
  font-size: 13px;
}

thead th {
  background: var(--front-surface-muted);
  padding: 10px 14px;
  text-align: left;
  font-size: 10px;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.07em;
  color: var(--front-muted);
  white-space: nowrap;
}

thead th.num,
thead th.center {
  text-align: right;
}

thead th.center {
  text-align: center;
}

tbody tr {
  border-top: 1px solid var(--front-border);
  transition: background 120ms ease;
}

tbody tr:hover {
  background: var(--front-surface-muted);
}

tbody td {
  padding: 10px 14px;
  color: var(--front-text);
  vertical-align: middle;
}

td.num {
  text-align: right;
  font-variant-numeric: tabular-nums;
  font-weight: 600;
}

td.center {
  text-align: center;
}

td.product-name {
  max-width: 240px;
}

.pid {
  display: inline-block;
  font-size: 10px;
  color: var(--front-muted);
  margin-right: 6px;
  font-variant-numeric: tabular-nums;
}

/* Row states */
.row-warn {
  background: rgba(217,119,6,.04);
}

.row-skip {
  opacity: 0.55;
}

/* Badges */
.badge {
  display: inline-block;
  font-size: 10px;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.06em;
  padding: 2px 8px;
  border-radius: 999px;
  white-space: nowrap;
}

.badge-ok {
  background: var(--success-light);
  color: var(--success);
  border: 1px solid rgba(21,128,61,.12);
}

.badge-warn {
  background: var(--warning-light);
  color: var(--warning);
  border: 1px solid rgba(217,119,6,.2);
}

.badge-skip {
  background: var(--front-surface-muted);
  color: var(--front-muted);
  border: 1px solid var(--front-border);
}

/* ─── Empty state ────────────────────────────────────────────────────────── */
.empty-card {
  display: grid;
  place-items: center;
  gap: 14px;
  text-align: center;
  padding: 48px 28px;
  color: var(--front-muted);
}

.empty-icon {
  opacity: 0.35;
}

.empty-card p {
  font-size: 14px;
  margin: 0;
}
</style>
