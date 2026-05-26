<script setup>
import { computed, nextTick, ref, watch } from 'vue'
import { RESET_STEPS, runReset } from '../../services/reset/importResetService'

// ─── État ──────────────────────────────────────────────────────────────────────
// phase : 'idle' | 'confirm' | 'running' | 'done'
const phase = ref('idle')
const currentStep = ref(null)       // { key, label } de l'étape en cours
const currentStepIndex = ref(-1)
const currentProgress = ref({ done: 0, total: 0 })
const stepHistory = ref([])         // résultats des étapes terminées
const logs = ref([])
const logContainer = ref(null)

let cancelFn = null

// ─── Calculés ──────────────────────────────────────────────────────────────────
const totalDeleted = computed(() => stepHistory.value.reduce((s, r) => s + (r.deleted || 0), 0))
const totalErrors  = computed(() => stepHistory.value.reduce((s, r) => s + (r.errors  || 0), 0))

const globalPercent = computed(() => {
  const done = currentStepIndex.value + 1
  return Math.min(100, Math.round((done / RESET_STEPS.length) * 100))
})

const stepProgressPercent = computed(() => {
  const { done, total } = currentProgress.value
  return total > 0 ? Math.min(100, Math.round((done / total) * 100)) : 0
})

// ─── Logs ──────────────────────────────────────────────────────────────────────
const addLog = (message, level = 'info') => {
  logs.value.push({ message, level, time: new Date().toISOString() })
  if (logs.value.length > 500) logs.value.shift()
}

watch(logs, async () => {
  await nextTick()
  if (logContainer.value) logContainer.value.scrollTop = logContainer.value.scrollHeight
}, { deep: true })

// ─── Transitions ───────────────────────────────────────────────────────────────
const handleStart = () => {
  phase.value = 'confirm'
}

const handleConfirmCancel = () => {
  phase.value = 'idle'
}

const handleRunReset = async () => {
  phase.value = 'running'
  currentStep.value = null
  currentStepIndex.value = -1
  currentProgress.value = { done: 0, total: 0 }
  stepHistory.value = []
  logs.value = []

  const { execute, cancel } = await runReset({
    onStepStart: (step, index) => {
      currentStep.value = step
      currentStepIndex.value = index
      currentProgress.value = { done: 0, total: 0 }
    },
    onStepProgress: (_step, done, total) => {
      currentProgress.value = { done, total }
    },
    onStepDone: (result) => {
      stepHistory.value.push(result)
    },
    onLog: addLog,
  })

  cancelFn = cancel

  await execute()
  phase.value = 'done'
}

const handleCancel = () => {
  cancelFn?.()
}

const handleBack = () => {
  phase.value = 'idle'
}
</script>

<template>
  <div class="reset-page animate-fade-in">

    <!-- ── IDLE ──────────────────────────────────────────────────────────── -->
    <template v-if="phase === 'idle'">
      <div class="idle-layout">

        <!-- Colonne gauche : description -->
        <div class="idle-info">
          <div class="idle-badge">
            <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
              <path d="M8 2L1.5 14h13L8 2z" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/>
              <path d="M8 6.5v3.5M8 11.5h.01" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/>
            </svg>
            Maintenance
          </div>
          <h1 class="idle-title">Réinitialisation<br>des données</h1>
          <p class="idle-desc">
            Supprime toutes les données transactionnelles de la boutique PrestaShop dans un ordre sécurisé,
            sans toucher aux configurations système (langues, devises, taxes, transporteurs, catégories racines).
          </p>
          <div class="idle-stats">
            <div class="idle-stat">
              <span class="idle-stat-value">{{ RESET_STEPS.length }}</span>
              <span class="idle-stat-label">étapes</span>
            </div>
            <div class="idle-stat-sep"></div>
            <div class="idle-stat">
              <span class="idle-stat-value">0</span>
              <span class="idle-stat-label">données conservées</span>
            </div>
            <div class="idle-stat-sep"></div>
            <div class="idle-stat">
              <span class="idle-stat-value idle-stat-value--danger">irréversible</span>
              <span class="idle-stat-label">opération</span>
            </div>
          </div>
        </div>

        <!-- Colonne droite : zone de danger -->
        <div class="danger-zone">
          <div class="danger-zone-top">
            <div class="danger-badge">
              <svg width="14" height="14" viewBox="0 0 14 14" fill="none">
                <path d="M7 1.5L1 13h12L7 1.5z" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round"/>
                <path d="M7 5.5v3M7 10h.01" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"/>
              </svg>
              Zone de danger
            </div>
            <p class="danger-desc">
              Les entités ci-dessous seront <strong>définitivement supprimées</strong>.
              Cette action ne peut pas être annulée.
            </p>
          </div>

          <div class="entity-grid">
            <div v-for="step in RESET_STEPS" :key="step.key" class="entity-tag">
              <span class="entity-dot"></span>
              {{ step.label }}
            </div>
          </div>

          <div class="danger-zone-footer">
            <button class="btn-danger" @click="handleStart">
              <svg width="14" height="14" viewBox="0 0 14 14" fill="none">
                <path d="M7 1.5L1 13h12L7 1.5z" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/>
                <path d="M7 5.5v3M7 10h.01" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/>
              </svg>
              Réinitialiser toutes les données
            </button>
          </div>
        </div>

      </div>
    </template>

    <!-- ── CONFIRM ───────────────────────────────────────────────────────── -->
    <template v-else-if="phase === 'confirm'">
      <div class="confirm-overlay">
        <div class="confirm-box">
          <h2 class="confirm-title">Êtes-vous sûr ?</h2>
          <p class="confirm-message">
            Cette action supprimera <strong>toutes les commandes, produits, clients et données associées</strong>.
            Elle est <strong>irréversible</strong> et ne peut pas être annulée.
          </p>
          <div class="confirm-actions">
            <button class="btn btn--ghost" @click="handleConfirmCancel">Annuler</button>
            <button class="btn-danger" @click="handleRunReset">Oui, tout supprimer</button>
          </div>
        </div>
      </div>
    </template>

    <!-- ── RUNNING ───────────────────────────────────────────────────────── -->
    <template v-else-if="phase === 'running'">
      <div class="reset-hero">
        <div class="reset-hero-text">
          <span class="reset-eyebrow">En cours</span>
          <h1 class="reset-title">Réinitialisation en cours…</h1>
          <p class="reset-subtitle" v-if="currentStep">
            Étape {{ currentStepIndex + 1 }} / {{ RESET_STEPS.length }} — {{ currentStep.label }}
          </p>
        </div>
        <button class="btn btn--ghost" @click="handleCancel">Annuler</button>
      </div>

      <div class="running-grid">
        <!-- Progression globale -->
        <section class="panel">
          <div class="panel-header">
            <h2>Progression globale</h2>
          </div>
          <div class="panel-body">
            <div class="progress-block">
              <div class="progress-bar">
                <div class="progress-fill" :style="{ width: globalPercent + '%' }"></div>
              </div>
              <div class="progress-meta">
                <span>{{ currentStepIndex + 1 }} / {{ RESET_STEPS.length }} étapes</span>
                <span>{{ globalPercent }}%</span>
              </div>
            </div>

            <div class="progress-block" v-if="currentStep">
              <p class="progress-label">{{ currentStep.label }}</p>
              <div class="progress-bar">
                <div class="progress-fill progress-fill--step" :style="{ width: stepProgressPercent + '%' }"></div>
              </div>
              <div class="progress-meta">
                <span>{{ currentProgress.done }} / {{ currentProgress.total }}</span>
                <span>{{ stepProgressPercent }}%</span>
              </div>
            </div>
          </div>
        </section>

        <!-- Historique des étapes -->
        <section class="panel">
          <div class="panel-header">
            <h2>Étapes terminées</h2>
          </div>
          <div class="panel-body">
            <div v-if="!stepHistory.length" class="empty-state">
              <p>En attente des premières étapes…</p>
            </div>
            <div class="step-history">
              <div
                v-for="result in stepHistory"
                :key="result.key"
                class="step-result"
                :class="'step-result--' + result.status"
              >
                <span class="step-result-icon" :class="'sri--' + result.status">
                  <svg v-if="result.status === 'ok'" width="14" height="14" viewBox="0 0 14 14" fill="none">
                    <circle cx="7" cy="7" r="6" stroke="currentColor" stroke-width="1.4"/>
                    <path d="M4.5 7l2 2 3-3" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"/>
                  </svg>
                  <svg v-else-if="result.status === 'partial'" width="14" height="14" viewBox="0 0 14 14" fill="none">
                    <path d="M7 1.5L1 13h12L7 1.5z" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round"/>
                    <path d="M7 5.5v3M7 10v.5" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"/>
                  </svg>
                  <svg v-else width="14" height="14" viewBox="0 0 14 14" fill="none">
                    <circle cx="7" cy="7" r="6" stroke="currentColor" stroke-width="1.4"/>
                    <path d="M5 5l4 4M9 5l-4 4" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"/>
                  </svg>
                </span>
                <div class="step-result-info">
                  <span class="step-result-label">{{ result.label }}</span>
                  <span class="step-result-detail">
                    {{ result.deleted }} supprimé(s)
                    <span v-if="result.errors"> · {{ result.errors }} erreur(s)</span>
                  </span>
                </div>
              </div>
            </div>
          </div>
        </section>

        <!-- Logs -->
        <section class="panel panel--logs">
          <div class="panel-header">
            <h2>Journal temps réel</h2>
          </div>
          <div class="panel-body">
            <div ref="logContainer" class="log-terminal">
              <div v-if="!logs.length" class="log-empty">En attente des logs…</div>
              <div v-for="(item, idx) in logs" :key="idx" class="log-row" :class="'log-' + item.level">
                <span class="log-time">{{ item.time.slice(11, 19) }}</span>
                <span class="log-message">{{ item.message }}</span>
              </div>
            </div>
          </div>
        </section>
      </div>
    </template>

    <!-- ── DONE ──────────────────────────────────────────────────────────── -->
    <template v-else-if="phase === 'done'">
      <div class="reset-hero" :class="totalErrors ? 'reset-hero--warn' : 'reset-hero--success'">
        <div class="reset-hero-text">
          <span class="reset-eyebrow">Terminé</span>
          <h1 class="reset-title">
            {{ totalErrors ? 'Réinitialisation partielle' : 'Réinitialisation terminée' }}
          </h1>
          <p class="reset-subtitle">
            {{ totalDeleted }} élément(s) supprimé(s) au total
            <span v-if="totalErrors"> · {{ totalErrors }} erreur(s)</span>
          </p>
        </div>
        <button class="btn btn--outline" @click="handleBack">Retour</button>
      </div>

      <!-- Résumé par étape -->
      <section class="panel">
        <div class="panel-header">
          <h2>Résultat par étape</h2>
        </div>
        <div class="panel-body">
          <div class="summary-table">
            <div class="summary-row summary-row--header">
              <span>Étape</span>
              <span>Total</span>
              <span>Supprimés</span>
              <span>Erreurs</span>
              <span>Statut</span>
            </div>
            <div
              v-for="result in stepHistory"
              :key="result.key"
              class="summary-row"
              :class="'summary-row--' + result.status"
            >
              <span>{{ result.label }}</span>
              <span>{{ result.total }}</span>
              <span>{{ result.deleted }}</span>
              <span>{{ result.errors }}</span>
              <span class="status-badge" :class="'status-badge--' + result.status">
                {{ result.status === 'ok' ? 'OK' : result.status === 'partial' ? 'Partiel' : 'Erreur' }}
              </span>
            </div>
          </div>

          <!-- Message d'erreur si présent -->
          <div v-for="result in stepHistory.filter(r => r.message)" :key="result.key + '-msg'" class="error-block">
            <strong>{{ result.label }}</strong> : {{ result.message }}
          </div>
        </div>
      </section>

      <!-- Logs -->
      <section class="panel panel--logs">
        <div class="panel-header">
          <h2>Journal complet</h2>
        </div>
        <div class="panel-body">
          <div ref="logContainer" class="log-terminal">
            <div v-for="(item, idx) in logs" :key="idx" class="log-row" :class="'log-' + item.level">
              <span class="log-time">{{ item.time.slice(11, 19) }}</span>
              <span class="log-message">{{ item.message }}</span>
            </div>
          </div>
        </div>
      </section>
    </template>

  </div>
</template>

<style scoped>
/* ── Page ─────────────────────────────────────────── */
.reset-page {
  max-width: 1100px;
  display: flex;
  flex-direction: column;
  gap: 18px;
}

/* ── Idle layout ─────────────────────────────────── */
.idle-layout {
  display: grid;
  grid-template-columns: 1fr 1.4fr;
  gap: 20px;
  align-items: start;
}

/* Colonne gauche */
.idle-info {
  display: flex;
  flex-direction: column;
  gap: 20px;
  padding: 28px 24px;
  background: var(--surface);
  border: 1.5px solid var(--border);
  border-radius: var(--radius-md);
}

.idle-badge {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 4px 10px;
  background: var(--accent-light);
  border: 1px solid var(--accent-border);
  border-radius: 999px;
  font-size: 10.5px;
  font-weight: 800;
  text-transform: uppercase;
  letter-spacing: 0.1em;
  color: var(--accent);
  width: fit-content;
}

.idle-title {
  font-size: 28px;
  font-weight: 900;
  letter-spacing: -0.03em;
  color: var(--text);
  margin: 0;
  line-height: 1.15;
}

.idle-desc {
  font-size: 13.5px;
  color: var(--text-muted);
  line-height: 1.65;
  margin: 0;
}

.idle-stats {
  display: flex;
  align-items: center;
  gap: 16px;
  padding-top: 4px;
  border-top: 1px solid var(--border-light);
}

.idle-stat {
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.idle-stat-value {
  font-size: 18px;
  font-weight: 900;
  letter-spacing: -0.02em;
  color: var(--text);
}

.idle-stat-value--danger {
  font-size: 12px;
  font-weight: 800;
  color: var(--danger);
  text-transform: uppercase;
  letter-spacing: 0.06em;
}

.idle-stat-label {
  font-size: 10.5px;
  font-weight: 600;
  text-transform: uppercase;
  letter-spacing: 0.08em;
  color: var(--text-muted);
}

.idle-stat-sep {
  width: 1px;
  height: 32px;
  background: var(--border);
  flex-shrink: 0;
}

/* Colonne droite : zone de danger */
.danger-zone {
  background: #1c0808;
  border: 1.5px solid rgba(239,68,68,.3);
  border-radius: var(--radius-md);
  overflow: hidden;
}

.danger-zone-top {
  padding: 20px 22px 16px;
  border-bottom: 1px solid rgba(239,68,68,.12);
}

.danger-badge {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 4px 10px;
  background: rgba(239,68,68,.15);
  border: 1px solid rgba(239,68,68,.35);
  border-radius: 999px;
  font-size: 10.5px;
  font-weight: 800;
  text-transform: uppercase;
  letter-spacing: 0.1em;
  color: #f87171;
  margin-bottom: 12px;
  width: fit-content;
}

.danger-desc {
  font-size: 13px;
  color: #fca5a5;
  line-height: 1.6;
  margin: 0;
}

.danger-desc strong {
  color: #f87171;
  font-weight: 700;
}

.entity-grid {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  padding: 16px 22px;
  border-bottom: 1px solid rgba(239,68,68,.1);
}

.entity-tag {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 4px 10px;
  background: rgba(239,68,68,.08);
  border: 1px solid rgba(239,68,68,.2);
  border-radius: 4px;
  font-size: 11.5px;
  font-weight: 600;
  color: #fca5a5;
}

.entity-dot {
  width: 4px;
  height: 4px;
  border-radius: 50%;
  background: #f87171;
  flex-shrink: 0;
}

.danger-zone-footer {
  display: flex;
  justify-content: flex-end;
  padding: 16px 22px;
}

.btn-danger {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  padding: 0 20px;
  height: 42px;
  background: var(--danger);
  color: #fff;
  border: none;
  border-radius: var(--radius-sm);
  font-size: 12px;
  font-weight: 800;
  text-transform: uppercase;
  letter-spacing: 0.08em;
  cursor: pointer;
  font-family: inherit;
  transition: filter 120ms ease, transform 80ms ease;
}

.btn-danger:hover {
  filter: brightness(1.12);
}

.btn-danger:active {
  transform: translateY(1px);
}

/* ── Hero (running/done) ─────────────────────────── */
.reset-hero {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 18px;
  padding: 22px 24px;
  background: var(--surface);
  border: 1.5px solid var(--border);
  border-radius: var(--radius-md);
  border-left: 4px solid var(--accent);
}

.reset-hero--success {
  border-left-color: var(--success);
}

.reset-hero--warn {
  border-left-color: var(--warning);
}

.reset-hero-text {
  max-width: 720px;
}

.reset-eyebrow {
  display: block;
  text-transform: uppercase;
  font-size: 10px;
  font-weight: 800;
  letter-spacing: .14em;
  color: var(--accent);
  margin-bottom: 4px;
}

.reset-title {
  font-size: 22px;
  font-weight: 900;
  letter-spacing: -0.02em;
  margin: 0 0 4px;
  color: var(--text);
}

.reset-subtitle {
  font-size: 13.5px;
  color: var(--text-muted);
  line-height: 1.55;
  margin: 0;
}

/* ── Confirmation ─────────────────────────────────── */
.confirm-overlay {
  display: flex;
  justify-content: center;
  align-items: flex-start;
  padding-top: 32px;
}

.confirm-box {
  background: var(--surface);
  border: 1.5px solid var(--border);
  border-radius: var(--radius-md);
  border-left: 4px solid var(--danger);
  padding: 28px 28px 24px;
  max-width: 520px;
  width: 100%;
}

.confirm-title {
  font-size: 22px;
  font-weight: 700;
  letter-spacing: -0.01em;
  margin-bottom: 12px;
  color: var(--text);
}

.confirm-message {
  font-size: 14px;
  color: var(--text-secondary);
  line-height: 1.65;
  margin-bottom: 28px;
}

.confirm-actions {
  display: flex;
  gap: 12px;
  justify-content: flex-end;
}

/* ── Grille running ────────────────────────────────── */
.running-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 16px;
}

.running-grid .panel--logs {
  grid-column: span 2;
}

/* ── Panels ────────────────────────────────────────── */
.panel {
  background: var(--surface);
  border: 1.5px solid var(--border);
  border-radius: var(--radius-md);
  overflow: hidden;
}

.panel-header {
  padding: 12px 18px;
  border-bottom: 1px solid var(--border);
  background: var(--bg);
}

.panel-header h2 {
  font-size: 11px;
  font-weight: 800;
  text-transform: uppercase;
  letter-spacing: 0.1em;
  color: var(--text-muted);
  margin: 0;
}

.panel-body {
  padding: 16px 20px;
  display: flex;
  flex-direction: column;
  gap: 14px;
}

/* ── Progress ──────────────────────────────────────── */
.progress-block {
  display: flex;
  flex-direction: column;
  gap: 7px;
}

.progress-label {
  font-size: 13px;
  font-weight: 600;
  color: var(--text-secondary);
}

.progress-bar {
  height: 6px;
  background: var(--border);
  border-radius: 0;
  overflow: hidden;
}

.progress-fill {
  height: 100%;
  background: var(--accent);
  border-radius: 0;
  transition: width 220ms ease;
}

.progress-fill--step {
  background: var(--success);
}

.progress-meta {
  display: flex;
  justify-content: space-between;
  font-size: 12px;
  color: var(--text-muted);
}

/* ── Historique étapes ─────────────────────────────── */
.step-history {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.step-result {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 9px 14px;
  background: var(--bg);
  border: 1px solid var(--border);
  border-radius: var(--radius-sm);
  font-size: 13px;
  border-left: 3px solid transparent;
}

.step-result--ok      { border-left-color: var(--success); }
.step-result--partial { border-left-color: var(--warning); }
.step-result--error   { border-left-color: var(--danger); }

.step-result-icon {
  width: 20px;
  height: 20px;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  border-radius: 2px;
}

.sri--ok      { color: var(--success); }
.sri--partial { color: var(--warning); }
.sri--error   { color: var(--danger); }

.step-result-info {
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.step-result-label  { font-weight: 600; font-size: 13px; }
.step-result-detail { font-size: 11.5px; color: var(--text-muted); }

/* ── Tableau résumé ────────────────────────────────── */
.summary-table {
  display: flex;
  flex-direction: column;
  gap: 3px;
}

.summary-row {
  display: grid;
  grid-template-columns: 1fr 80px 100px 80px 120px;
  gap: 12px;
  align-items: center;
  padding: 10px 14px;
  border-radius: var(--radius-md);
  font-size: 13px;
}

.summary-row--header {
  background: var(--bg);
  font-weight: 700;
  font-size: 10.5px;
  text-transform: uppercase;
  letter-spacing: .07em;
  color: var(--text-muted);
}

.summary-row--ok      { background: rgba(16,185,129,.05); }
.summary-row--partial { background: rgba(245,158,11,.05); }
.summary-row--error   { background: rgba(239,68,68,.05); }

.status-badge {
  font-size: 10px;
  font-weight: 800;
  padding: 2px 8px;
  border-radius: 2px;
  text-transform: uppercase;
  letter-spacing: 0.08em;
}

.status-badge--ok      { background: var(--success-light); color: var(--success); }
.status-badge--partial { background: var(--warning-light); color: var(--warning); }
.status-badge--error   { background: var(--danger-light);  color: var(--danger); }

.error-block {
  padding: 10px 14px;
  background: rgba(239,68,68,.05);
  border: 1px solid rgba(239,68,68,.15);
  border-radius: var(--radius-md);
  font-size: 13px;
  color: var(--danger);
}

/* ── Boutons ───────────────────────────────────────── */
.btn {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  padding: 0 18px;
  height: 38px;
  border-radius: var(--radius-sm);
  font-size: 12px;
  font-weight: 800;
  text-transform: uppercase;
  letter-spacing: 0.07em;
  cursor: pointer;
  transition: all 100ms ease;
  border: 1.5px solid var(--border);
  background: var(--surface);
  color: var(--text-muted);
  font-family: inherit;
  white-space: nowrap;
}

.btn--danger {
  background: var(--danger);
  color: #fff;
  border-color: transparent;
}

.btn--danger:hover:not(:disabled) {
  filter: brightness(1.1);
}

.btn--ghost {
  background: var(--bg);
  border-color: var(--border);
  color: var(--text-muted);
}

.btn--ghost:hover:not(:disabled) {
  border-color: var(--border);
  color: var(--text);
}

.btn--outline {
  background: var(--surface);
  border-color: var(--border);
  color: var(--text-muted);
}

.btn--outline:hover:not(:disabled) {
  border-color: var(--accent);
  color: var(--accent);
}

.btn:disabled {
  opacity: .45;
  cursor: not-allowed;
}

/* ── Terminal logs ─────────────────────────────────── */
.log-terminal {
  background: #0f172a;
  color: #e2e8f0;
  border-radius: var(--radius-md);
  padding: 14px;
  max-height: 320px;
  overflow: auto;
  font-family: 'SF Mono', 'Cascadia Code', 'Consolas', monospace;
  font-size: 12px;
  line-height: 1.65;
}

.log-row {
  display: grid;
  grid-template-columns: 72px 1fr;
  gap: 10px;
  padding: 2px 0;
}

.log-time { color: #475569; }
.log-info  .log-message { color: #cbd5e1; }
.log-warn  .log-message { color: #fbbf24; }
.log-error .log-message { color: #f87171; }

.log-empty {
  text-align: center;
  color: #475569;
  padding: 20px 0;
  font-style: italic;
}

/* ── Misc ──────────────────────────────────────────── */
.empty-state {
  text-align: center;
  color: var(--text-muted);
  font-size: 13px;
  padding: 20px 0;
}

@media (max-width: 900px) {
  .idle-layout { grid-template-columns: 1fr; }
}

@media (max-width: 800px) {
  .running-grid { grid-template-columns: 1fr; }
  .running-grid .panel--logs { grid-column: span 1; }
  .summary-row { grid-template-columns: 1fr 60px 70px 60px 90px; }
  .reset-hero { padding: 20px; }
}
</style>
