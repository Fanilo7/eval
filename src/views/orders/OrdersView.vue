<script setup>
import { computed, onMounted, ref } from 'vue'
import OrdersList from '../../components/orders/OrdersList.vue'
import { getOrdersWithOpenCarts, getOrderStates, resolveOrderStateIdByLabel, updateOrderStatusViaModule } from '../../api/orders'

const orders = ref([])
const orderStates = ref([])
const loading = ref(false)
const error = ref('')
const actionMessage = ref('')
const actionError = ref('')
const updatingIds = ref([])

const statusOptions = [
  { value: 'livre', label: 'Livré' },
  { value: 'annule', label: 'Annulé' },
]

const normalize = (value) => {
  return String(value || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
}

const statusLabelById = computed(() => {
  const map = {}
  orderStates.value.forEach((state) => {
    if (state?.id) {
      map[state.id] = state.name || state.labels?.[0] || ''
    }
  })
  map.cart = 'Dans le panier'
  return map
})

const classifyStatus = (label) => {
  const text = normalize(label)
  const isRemote = text.includes('distance') || text.includes('remote')
  if (text.includes('livr') || text.includes('deliver')) return 'delivered'
  if (text.includes('annul')) return 'cancelled'
  if (text.includes('erreur') || text.includes('echec') || text.includes('refuse')) return 'failed'
  if (!isRemote && text.includes('paiement') && (text.includes('accepte') || text.includes('effectue'))) return 'paid'
  return 'other'
}

const stats = computed(() => {
  const summary = { total: 0, paid: 0, delivered: 0, cancelled: 0 }
  const items = orders.value
  summary.total = items.length

  items.forEach((order) => {
    const label = statusLabelById.value[order.statusId] || ''
    const bucket = classifyStatus(label)
    if (bucket === 'paid') summary.paid += 1
    if (bucket === 'delivered') summary.delivered += 1
    if (bucket === 'cancelled') summary.cancelled += 1
  })

  return summary
})

const loadOrders = async () => {
  loading.value = true
  error.value = ''
  actionMessage.value = ''
  actionError.value = ''

  try {
    const [ordersResult, states] = await Promise.all([
      getOrdersWithOpenCarts(80),
      getOrderStates(),
    ])
    orders.value = ordersResult
    orderStates.value = states
  } catch (err) {
    error.value = err instanceof Error ? err.message : String(err)
  } finally {
    loading.value = false
  }
}

const handleUpdateStatus = async ({ orderId, statusValue }) => {
  if (!orderId || !statusValue) return
  if (String(orderId).startsWith('cart-')) return

  actionMessage.value = ''
  actionError.value = ''
  updatingIds.value = [...new Set([...updatingIds.value, orderId])]

  try {
    const stateId = await resolveOrderStateIdByLabel(statusValue)
    if (!stateId) {
      throw new Error(`Etat introuvable pour "${statusValue}".`)
    }

    await updateOrderStatusViaModule(orderId, stateId)

    orders.value = orders.value.map((order) => {
      if (order.id === orderId) {
        return { ...order, statusId: stateId }
      }
      return order
    })

    actionMessage.value = `Etat de la commande #${orderId} mis a jour.`
  } catch (err) {
    actionError.value = err instanceof Error ? err.message : String(err)
  } finally {
    updatingIds.value = updatingIds.value.filter((id) => id !== orderId)
  }
}

onMounted(loadOrders)
</script>

<template>
  <div class="ov-root">

    <!-- Topbar -->
    <div class="ov-topbar">
      <div class="ov-topbar-left">
        <span class="ov-eyebrow">Ventes</span>
        <h1 class="ov-title">Commandes</h1>
      </div>
      <button class="ov-btn" @click="loadOrders" :disabled="loading" id="reload-orders-btn">
        <svg width="13" height="13" viewBox="0 0 14 14" fill="none" :class="{ 'is-spinning': loading }">
          <path d="M12 7A5 5 0 113.4 4" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/>
          <path d="M3.5 1.5l.2 2.8L6.5 4" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>
        </svg>
        {{ loading ? 'Chargement...' : 'Actualiser' }}
      </button>
    </div>

    <!-- Stat strip -->
    <div class="ov-strip">
      <div class="ov-stat">
        <span class="ov-stat-key">Total</span>
        <span class="ov-stat-num">{{ stats.total }}</span>
      </div>
      <div class="ov-vsep"></div>
      <div class="ov-stat">
        <span class="ov-stat-key">Paiements</span>
        <span class="ov-stat-num ov-stat-num--green">{{ stats.paid }}</span>
      </div>
      <div class="ov-vsep"></div>
      <div class="ov-stat">
        <span class="ov-stat-key">Livrées</span>
        <span class="ov-stat-num ov-stat-num--accent">{{ stats.delivered }}</span>
      </div>
      <div class="ov-vsep"></div>
      <div class="ov-stat">
        <span class="ov-stat-key">Annulées</span>
        <span class="ov-stat-num ov-stat-num--danger">{{ stats.cancelled }}</span>
      </div>
    </div>

    <!-- Notifications -->
    <div v-if="actionMessage" class="ov-banner ov-banner--ok">
      <svg width="14" height="14" viewBox="0 0 14 14" fill="none" style="flex-shrink:0">
        <circle cx="7" cy="7" r="5.5" stroke="currentColor" stroke-width="1.4"/>
        <path d="M4.5 7l2 2 3-3" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"/>
      </svg>
      {{ actionMessage }}
    </div>

    <div v-if="actionError" class="ov-banner ov-banner--err">
      <svg width="14" height="14" viewBox="0 0 14 14" fill="none" style="flex-shrink:0">
        <circle cx="7" cy="7" r="5.5" stroke="currentColor" stroke-width="1.4"/>
        <path d="M7 4.5v3M7 9.5v.5" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"/>
      </svg>
      {{ actionError }}
    </div>

    <!-- Liste -->
    <OrdersList
      :items="orders"
      :status-labels="statusLabelById"
      :status-options="statusOptions"
      :loading="loading"
      :error="error"
      :updating-ids="updatingIds"
      @reload="loadOrders"
      @update-status="handleUpdateStatus"
    />

  </div>
</template>

<style scoped>
.ov-root {
  display: flex;
  flex-direction: column;
  gap: 20px;
}

.ov-topbar {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: 16px;
  padding-bottom: 18px;
  border-bottom: 1.5px solid var(--border);
}

.ov-eyebrow {
  display: block;
  font-size: 10px;
  font-weight: 800;
  text-transform: uppercase;
  letter-spacing: 0.14em;
  color: var(--accent);
  margin-bottom: 4px;
}

.ov-title {
  font-size: 22px;
  font-weight: 900;
  color: var(--text);
  letter-spacing: -0.02em;
  margin: 0;
}

.ov-btn {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  height: 36px;
  padding: 0 14px;
  border-radius: var(--radius-sm);
  border: 1.5px solid var(--border);
  background: var(--surface);
  color: var(--text-muted);
  font-size: 12px;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.06em;
  font-family: inherit;
  cursor: pointer;
  transition: all 100ms ease;
}

.ov-btn:hover:not(:disabled) {
  border-color: var(--accent);
  color: var(--accent);
}

.ov-btn:disabled { opacity: 0.45; cursor: not-allowed; }

.is-spinning { animation: spin 0.7s linear infinite; }
@keyframes spin { to { transform: rotate(360deg); } }

/* Stat strip */
.ov-strip {
  display: flex;
  background: var(--surface);
  border: 1.5px solid var(--border);
  border-radius: var(--radius-md);
  overflow: hidden;
}

.ov-stat {
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 6px;
  padding: 18px 20px;
}

.ov-vsep {
  width: 1px;
  background: var(--border);
  flex-shrink: 0;
}

.ov-stat-key {
  font-size: 10px;
  font-weight: 800;
  text-transform: uppercase;
  letter-spacing: 0.1em;
  color: var(--text-muted);
}

.ov-stat-num {
  font-size: 26px;
  font-weight: 900;
  color: var(--text);
  letter-spacing: -0.03em;
  line-height: 1;
}

.ov-stat-num--green { color: var(--success); }
.ov-stat-num--accent { color: var(--accent); }
.ov-stat-num--danger { color: var(--danger); }

/* Banners */
.ov-banner {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 10px 14px;
  border-radius: var(--radius-sm);
  font-size: 13px;
  font-weight: 600;
  border-left: 3px solid currentColor;
}

.ov-banner--ok {
  background: var(--success-light);
  color: var(--success);
}

.ov-banner--err {
  background: var(--danger-light);
  color: var(--danger);
}
</style>
