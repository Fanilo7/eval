<script setup>
import { computed, onMounted, ref } from 'vue'
import { getCategories } from '../api/categories'
import { getOrderRows, getOrders, getOrdersByDateRangePage, getShippedOrPaidOrderStateIds } from '../api/orders'
import { getFrontProductById } from '../services/frontoffice/products'
import { computePriceTtc, getTaxRateForGroup } from '../services/frontoffice/taxService'
import { getXmlClient } from '../api/xmlClient'


const pad2 = (value) => String(value).padStart(2, '0')

const getTodayDate = () => {
  const now = new Date()
  return `${now.getFullYear()}-${pad2(now.getMonth() + 1)}-${pad2(now.getDate())}`
}

const parseAmount = (value) => {
  const normalized = String(value ?? '').replace(',', '.')
  const num = Number(normalized)
  return Number.isFinite(num) ? num : 0
}

const formatCurrency = (value) => {
  const amount = Number(value)
  if (!Number.isFinite(amount)) return '0,00 €'
  return amount.toLocaleString('fr-FR', { style: 'currency', currency: 'EUR' })
}

const summarizeOrders = (orders) => {
  const list = Array.isArray(orders) ? orders : []
  return list.reduce(
    (acc, order) => {
      acc.count += 1
      acc.total += parseAmount(order?.total)
      return acc
    },
    { count: 0, total: 0 }
  )
}

const dailyDate = ref(getTodayDate())
const dailyStats = ref({ count: 0, total: 0 })
const totalStats = ref({ count: 0, total: 0 })
const dailyLoading = ref(false)
const totalLoading = ref(false)
const dailyError = ref('')
const totalError = ref('')
const dailyDetailRows = ref([])
const dailyDetailLoading = ref(false)
const dailyDetailError = ref('')
const categories = ref([])
const paidOrShippedStateIds = ref(null)
const statesLoadError = ref('')

const categoryMap = computed(() => {
  const map = new Map()
  categories.value.forEach((category) => {
    const id = String(category.id || '').trim()
    if (id) {
      map.set(id, category.name || `Categorie #${id}`)
    }
  })
  return map
})

const getCategoryName = (categoryId) => {
  const key = String(categoryId || '').trim()
  if (!key) {
    return '-'
  }
  return categoryMap.value.get(key) || `Categorie #${key}`
}

const fetchSummary = async (fetchPage) => {
  const batchSize = 200
  let offset = 0
  let summary = { count: 0, total: 0 }

  while (true) {
    const result = (await fetchPage({ limit: batchSize, offset })) || {}
    const items = Array.isArray(result.items) ? result.items : []
    const partial = summarizeOrders(items)
    summary = {
      count: summary.count + partial.count,
      total: summary.total + partial.total,
    }

    if (result.shouldStop || items.length < batchSize) {
      break
    }

    offset += batchSize
  }

  return summary
}

const loadPaymentStates = async () => {
  try {
    const client = getXmlClient()
    paidOrShippedStateIds.value = await getShippedOrPaidOrderStateIds(client)
  } catch (err) {
    statesLoadError.value = err instanceof Error ? err.message : String(err)
    paidOrShippedStateIds.value = []
    console.error('Erreur chargement états paiement/livraison:', err)
  }
}

const loadDailyStats = async () => {
  if (!dailyDate.value) {
    dailyStats.value = { count: 0, total: 0 }
    return
  }

  dailyLoading.value = true
  dailyError.value = ''

  try {
    dailyStats.value = await fetchSummary(({ limit, offset }) =>
      getOrdersByDateRangePage(dailyDate.value, { limit, offset }, paidOrShippedStateIds.value)
    )
  } catch (err) {
    dailyError.value = err instanceof Error ? err.message : String(err)
    dailyStats.value = { count: 0, total: 0 }
  } finally {
    dailyLoading.value = false
  }
}

const loadTotalStats = async () => {
  totalLoading.value = true
  totalError.value = ''

  try {
    totalStats.value = await fetchSummary(async ({ limit, offset }) => {
      const items = await getOrders({ limit, offset })
      let filtered = items
      if (paidOrShippedStateIds.value && Array.isArray(paidOrShippedStateIds.value) && paidOrShippedStateIds.value.length > 0) {
        filtered = items.filter(order =>
          paidOrShippedStateIds.value.includes(String(order.statusId || '').trim())
        )
      }
      return { items: filtered, shouldStop: items.length < limit }
    })
  } catch (err) {
    totalError.value = err instanceof Error ? err.message : String(err)
    totalStats.value = { count: 0, total: 0 }
  } finally {
    totalLoading.value = false
  }
}

const fetchOrdersForDate = async () => {
  const batchSize = 120
  let offset = 0
  let orders = []

  while (true) {
    const result = await getOrdersByDateRangePage(dailyDate.value, { limit: batchSize, offset }, paidOrShippedStateIds.value)
    const items = Array.isArray(result.items) ? result.items : []
    orders = orders.concat(items)

    if (result.shouldStop || items.length < batchSize) {
      break
    }
    offset += batchSize
  }

  return orders
}

const loadDailyDetails = async () => {
  if (!dailyDate.value) {
    dailyDetailRows.value = []
    return
  }

  dailyDetailLoading.value = true
  dailyDetailError.value = ''

  try {
    const orders = await fetchOrdersForDate()
    
    const filteredOrders = orders.filter(order => {
      if (!paidOrShippedStateIds.value || paidOrShippedStateIds.value.length === 0) {
        return true
      }
      return paidOrShippedStateIds.value.includes(String(order.statusId || '').trim())
    })
    
    const productCache = new Map()
    const taxCache = new Map()

    const getProduct = async (productId) => {
      const key = String(productId || '').trim()
      if (!key) return null
      if (productCache.has(key)) return productCache.get(key)
      const product = await getFrontProductById(key)
      productCache.set(key, product || null)
      return product
    }

    const getTaxRate = async (taxRulesGroupId) => {
      const key = String(taxRulesGroupId || '').trim()
      if (!key) return 0
      if (taxCache.has(key)) return taxCache.get(key)
      const rate = await getTaxRateForGroup(key)
      taxCache.set(key, rate)
      return rate
    }

    const rows = []

    for (const order of filteredOrders) {
      const orderId = order?.id
      if (!orderId) {
        continue
      }
      const orderRows = await getOrderRows(orderId)

      for (const row of orderRows) {
        const product = await getProduct(row.productId)
        const taxRate = await getTaxRate(product?.taxRulesGroupId)
        const unitPriceHt = parseAmount(row.productPrice)
        const unitPriceTtc = computePriceTtc(unitPriceHt, taxRate)
        const quantity = Number(row.quantity || 0)

        rows.push({
          orderId: orderId,
          orderReference: row.orderReference || order.reference || '',
          productId: row.productId,
          productName: row.productName || product?.name || '',
          categoryId: product?.categoryId || '',
          quantity,
          unitPriceTtc,
          lineTotalTtc: Number((unitPriceTtc * quantity).toFixed(2)),
        })
      }
    }

    dailyDetailRows.value = rows
  } catch (err) {
    dailyDetailError.value = err instanceof Error ? err.message : String(err)
    dailyDetailRows.value = []
  } finally {
    dailyDetailLoading.value = false
  }
}

const detailSummary = computed(() => {
  const total = dailyDetailRows.value.reduce((sum, row) => sum + row.lineTotalTtc, 0)
  return {
    count: dailyDetailRows.value.length,
    total,
  }
})

const refreshAll = () => {
  loadDailyStats()
  loadDailyDetails()
  loadTotalStats()
}

const setToday = () => {
  dailyDate.value = getTodayDate()
  loadDailyStats()
  loadDailyDetails()
}

const handleDailyDateChange = () => {
  loadDailyStats()
  loadDailyDetails()
}

const loadCategories = async () => {
  try {
    categories.value = await getCategories()
  } catch {
    categories.value = []
  }
}

onMounted(async () => {
  await loadPaymentStates()
  loadDailyStats()
  loadDailyDetails()
  loadTotalStats()
  loadCategories()
})
</script>

<template>
  <div class="dash">

    <!-- Topbar -->
    <div class="dash-topbar">
      <div class="dash-topbar-left">
        <span class="dash-eyebrow">Back Office</span>
        <h1 class="dash-title">Ventes & Commandes</h1>
      </div>
      <div class="dash-topbar-right">
        <input
          type="date"
          class="dash-date-input"
          v-model="dailyDate"
          @change="handleDailyDateChange"
          :disabled="dailyLoading"
        />
        <button class="dash-btn dash-btn--ghost" @click="setToday" :disabled="dailyLoading">
          Aujourd'hui
        </button>
        <button class="dash-btn dash-btn--primary" @click="refreshAll" :disabled="dailyLoading || totalLoading">
          <svg width="14" height="14" viewBox="0 0 14 14" fill="none" :class="{ 'is-spinning': dailyLoading || totalLoading }">
            <path d="M12 7A5 5 0 113.4 4" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/>
            <path d="M3.5 1.5l.2 2.8L6.5 4" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>
          </svg>
          Actualiser
        </button>
      </div>
    </div>

    <!-- KPI strip -->
    <div class="kpi-strip">
      <div class="kpi-block">
        <span class="kpi-key">Commandes du jour</span>
        <span v-if="dailyLoading" class="kpi-skel"></span>
        <span v-else class="kpi-num">{{ dailyStats.count }}</span>
      </div>
      <div class="kpi-sep"></div>
      <div class="kpi-block">
        <span class="kpi-key">CA du jour (TTC)</span>
        <span v-if="dailyLoading" class="kpi-skel"></span>
        <span v-else class="kpi-num kpi-num--accent">{{ formatCurrency(dailyStats.total) }}</span>
      </div>
      <div class="kpi-sep"></div>
      <div class="kpi-block">
        <span class="kpi-key">Total commandes</span>
        <span v-if="totalLoading" class="kpi-skel"></span>
        <span v-else class="kpi-num">{{ totalStats.count }}</span>
      </div>
      <div class="kpi-sep"></div>
      <div class="kpi-block">
        <span class="kpi-key">CA global (TTC)</span>
        <span v-if="totalLoading" class="kpi-skel"></span>
        <span v-else class="kpi-num kpi-num--accent">{{ formatCurrency(totalStats.total) }}</span>
      </div>
    </div>

    <!-- Détail journalier -->
    <div class="dash-section">
      <div class="dash-section-head">
        <div class="dsh-left">
          <h2 class="dash-section-title">Détail journalier</h2>
          <span v-if="!dailyDetailLoading" class="dash-count-badge">{{ detailSummary.count }} ligne{{ detailSummary.count !== 1 ? 's' : '' }}</span>
        </div>
      </div>

      <div v-if="dailyDetailError" class="dash-error">{{ dailyDetailError }}</div>

      <!-- Skeleton -->
      <div v-if="dailyDetailLoading" class="skel-table">
        <div v-for="i in 6" :key="i" class="skel-row"></div>
      </div>

      <!-- Vide -->
      <div v-else-if="!dailyDetailRows.length" class="dash-empty">
        <svg width="32" height="32" viewBox="0 0 32 32" fill="none" opacity="0.25">
          <rect x="6" y="4" width="20" height="24" rx="2" stroke="currentColor" stroke-width="1.8"/>
          <path d="M10 10h12M10 15h12M10 20h8" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>
        </svg>
        <p>Aucune commande payée/expédiée pour cette date.</p>
      </div>

      <!-- Table -->
      <div v-else class="dash-table-wrap">
        <table class="dash-table">
          <thead>
            <tr>
              <th>Réf. commande</th>
              <th>Produit</th>
              <th>Catégorie</th>
              <th class="col-center">Qté</th>
              <th class="col-right">Prix U. TTC</th>
              <th class="col-right">Total TTC</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="(row, idx) in dailyDetailRows" :key="`${row.orderId}-${row.productId}-${idx}`">
              <td><span class="ref-tag">#{{ row.orderReference || row.orderId }}</span></td>
              <td class="col-name">{{ row.productName || 'Produit' }}</td>
              <td><span class="cat-tag">{{ getCategoryName(row.categoryId) }}</span></td>
              <td class="col-center"><span class="qty-tag">{{ row.quantity }}</span></td>
              <td class="col-right col-muted">{{ formatCurrency(row.unitPriceTtc) }}</td>
              <td class="col-right col-bold">{{ formatCurrency(row.lineTotalTtc) }}</td>
            </tr>
          </tbody>
        </table>

        <div class="dash-table-footer">
          <span class="footer-label">Total TTC du jour</span>
          <span class="footer-total">{{ formatCurrency(detailSummary.total) }}</span>
        </div>
      </div>
    </div>

  </div>
</template>

<style scoped>
.dash {
  display: flex;
  flex-direction: column;
  gap: 24px;
}

/* Topbar */
.dash-topbar {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: 16px;
  flex-wrap: wrap;
  padding-bottom: 20px;
  border-bottom: 1.5px solid var(--border);
}

.dash-eyebrow {
  display: block;
  font-size: 10px;
  font-weight: 800;
  text-transform: uppercase;
  letter-spacing: 0.14em;
  color: var(--accent);
  margin-bottom: 4px;
}

.dash-title {
  font-size: 22px;
  font-weight: 900;
  color: var(--text);
  letter-spacing: -0.02em;
  margin: 0;
}

.dash-topbar-right {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}

.dash-date-input {
  height: 36px;
  border: 1.5px solid var(--border);
  border-radius: var(--radius-sm);
  padding: 0 10px;
  font-size: 13px;
  font-family: inherit;
  background: var(--surface);
  color: var(--text);
  cursor: pointer;
}

.dash-date-input:focus {
  outline: none;
  border-color: var(--accent);
}

.dash-btn {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  height: 36px;
  padding: 0 14px;
  border-radius: var(--radius-sm);
  font-size: 12px;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.06em;
  font-family: inherit;
  cursor: pointer;
  transition: all 100ms ease;
  border: 1.5px solid transparent;
}

.dash-btn--ghost {
  background: transparent;
  border-color: var(--border);
  color: var(--text-muted);
}

.dash-btn--ghost:hover:not(:disabled) {
  border-color: var(--accent);
  color: var(--accent);
}

.dash-btn--primary {
  background: var(--accent);
  color: #fff;
}

.dash-btn--primary:hover:not(:disabled) {
  background: var(--accent-hover);
}

.dash-btn:disabled { opacity: 0.45; cursor: not-allowed; }

.is-spinning { animation: spin 0.7s linear infinite; }
@keyframes spin { to { transform: rotate(360deg); } }

/* KPI strip */
.kpi-strip {
  display: flex;
  background: var(--surface);
  border: 1.5px solid var(--border);
  border-radius: var(--radius-md);
  overflow: hidden;
}

.kpi-block {
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 6px;
  padding: 20px 24px;
}

.kpi-sep {
  width: 1px;
  background: var(--border);
  flex-shrink: 0;
}

.kpi-key {
  font-size: 10.5px;
  font-weight: 800;
  text-transform: uppercase;
  letter-spacing: 0.1em;
  color: var(--text-muted);
}

.kpi-num {
  font-size: 26px;
  font-weight: 900;
  color: var(--text);
  letter-spacing: -0.03em;
  line-height: 1;
}

.kpi-num--accent { color: var(--accent); }

.kpi-skel {
  display: block;
  height: 26px;
  width: 100px;
  background: var(--border);
  border-radius: 2px;
  animation: pulse 1.4s ease-in-out infinite;
}

/* Section */
.dash-section {
  background: var(--surface);
  border: 1.5px solid var(--border);
  border-radius: var(--radius-md);
  overflow: hidden;
}

.dash-section-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 16px 20px;
  border-bottom: 1px solid var(--border);
}

.dsh-left {
  display: flex;
  align-items: center;
  gap: 10px;
}

.dash-section-title {
  font-size: 15px;
  font-weight: 800;
  color: var(--text);
  margin: 0;
  letter-spacing: -0.01em;
}

.dash-count-badge {
  font-size: 11px;
  font-weight: 700;
  background: var(--bg);
  border: 1px solid var(--border);
  border-radius: 2px;
  padding: 2px 8px;
  color: var(--text-muted);
  text-transform: uppercase;
  letter-spacing: 0.06em;
}

.dash-error {
  margin: 16px 20px;
  padding: 10px 14px;
  background: var(--danger-light);
  color: var(--danger);
  border-left: 3px solid var(--danger);
  border-radius: var(--radius-sm);
  font-size: 13px;
}

/* Skeleton */
.skel-table { display: flex; flex-direction: column; gap: 1px; background: var(--border); }
.skel-row {
  height: 44px;
  background: var(--surface);
  animation: pulse 1.4s ease-in-out infinite;
}

/* Empty */
.dash-empty {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 10px;
  padding: 60px 24px;
  text-align: center;
}

.dash-empty p {
  font-size: 13px;
  color: var(--text-muted);
  margin: 0;
}

/* Table */
.dash-table-wrap { overflow-x: auto; }

.dash-table {
  width: 100%;
  border-collapse: collapse;
  text-align: left;
}

.dash-table thead {
  background: var(--bg);
  border-bottom: 1.5px solid var(--border);
}

.dash-table th {
  padding: 10px 16px;
  font-size: 10px;
  font-weight: 800;
  text-transform: uppercase;
  letter-spacing: 0.1em;
  color: var(--text-muted);
  white-space: nowrap;
}

.dash-table td {
  padding: 12px 16px;
  font-size: 13px;
  color: var(--text);
  border-bottom: 1px solid var(--border-light);
}

.dash-table tbody tr:last-child td { border-bottom: none; }
.dash-table tbody tr:hover td { background: var(--surface-hover); }

.col-center { text-align: center; }
.col-right { text-align: right; }
.col-muted { color: var(--text-muted); }
.col-bold { font-weight: 700; }
.col-name { font-weight: 500; max-width: 240px; }

.ref-tag {
  font-family: 'Courier New', monospace;
  font-size: 11.5px;
  font-weight: 700;
  background: var(--bg);
  border: 1px solid var(--border);
  padding: 2px 6px;
  border-radius: 2px;
}

.cat-tag {
  font-size: 11px;
  font-weight: 600;
  background: var(--bg);
  border: 1px solid var(--border);
  padding: 2px 7px;
  border-radius: 2px;
  color: var(--text-secondary);
}

.qty-tag {
  display: inline-block;
  min-width: 22px;
  text-align: center;
  font-size: 12px;
  font-weight: 800;
  background: var(--accent-light);
  color: var(--accent);
  border-radius: 2px;
  padding: 2px 6px;
}

/* Footer total */
.dash-table-footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 12px 20px;
  background: var(--bg);
  border-top: 1.5px solid var(--border);
}

.footer-label {
  font-size: 11px;
  font-weight: 800;
  text-transform: uppercase;
  letter-spacing: 0.1em;
  color: var(--text-muted);
}

.footer-total {
  font-size: 17px;
  font-weight: 900;
  color: var(--accent);
  letter-spacing: -0.02em;
}

@keyframes pulse {
  0%, 100% { opacity: 0.5; }
  50% { opacity: 0.9; }
}
</style>