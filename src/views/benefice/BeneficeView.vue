<script setup>
// BeneficeView — page complète dédiée à la fonctionnalité Bénéfice.

import { computed, onMounted, ref } from 'vue'
import { BeneficeSummary } from '../../components/benefice'
import { useBenefice } from '../../composables/benefice'
import { getCategories } from '../../api/categories'
import { loadStockSummaryByCategory } from '../../services/benefice/stockByCategoryService'

const { total, formatCurrency } = useBenefice()

const categoriesMap = ref({})
const stockByCategory = ref({})
const stockLoading = ref(false)
const stockError = ref('')

const computeBeneficeTtc = (data) => {
  const salesTtc = Number(data?.salesTtc || 0)
  return salesTtc - computePurchaseTtc(data)
}

const computePurchaseTtc = (data) => {
  const purchasesHt = Number(data?.realPurchasesHt || 0)
  const salesHt = Number(data?.salesHt || 0)
  const salesTtc = Number(data?.salesTtc || 0)
  if (!salesHt) return purchasesHt
  const ratio = salesTtc / salesHt
  return Number.isFinite(ratio) && ratio > 0 ? purchasesHt * ratio : purchasesHt
}

const formatQty = (value) => {
  const num = Number(value)
  return Number.isFinite(num) ? Math.round(num) : 0
}

const loadCategories = async () => {
  try {
    const list = await getCategories()
    const map = {}
    for (const c of list) {
      const key = String(c.id || '').trim()
      map[key] = c.name || ''
    }
    categoriesMap.value = map
  } catch (err) {
    categoriesMap.value = {}
  }
}

const getCategoryName = (id) => {
  const key = String(id || '').trim()
  return categoriesMap.value[key] || key || '—'
}

const stockRows = computed(() => {
  const rows = Object.entries(stockByCategory.value).map(([categoryId, totals]) => ({
    categoryId,
    physical: totals.physical || 0,
    reserved: totals.reserved || 0,
    available: totals.available || 0,
  }))

  rows.sort((a, b) => getCategoryName(a.categoryId).localeCompare(getCategoryName(b.categoryId)))
  return rows
})

const loadStockByCategory = async () => {
  stockLoading.value = true
  stockError.value = ''

  try {
    const result = await loadStockSummaryByCategory()
    stockByCategory.value = result.byCategory || {}
  } catch (err) {
    stockError.value = err instanceof Error ? err.message : String(err)
    stockByCategory.value = {}
  } finally {
    stockLoading.value = false
  }
}

onMounted(() => {
  loadCategories()
  loadStockByCategory()
})
</script>

<template>
  <div class="bv-root">

    <!-- Topbar -->
    <div class="bv-topbar">
      <span class="bv-eyebrow">Analyse financière</span>
      <h1 class="bv-title">Bénéfices</h1>
    </div>

    <BeneficeSummary auto-fetch>
      <template #extras>

        <!-- Stat strip -->
        <div class="bv-strip">
          <div class="bv-stat">
            <span class="bv-stat-key">Ventes HT totales</span>
            <span class="bv-stat-val">{{ formatCurrency(total.salesHt) }}</span>
          </div>
          <div class="bv-sep"></div>
          <div class="bv-stat">
            <span class="bv-stat-key">Coût achat (mouvements)</span>
            <span class="bv-stat-val">{{ formatCurrency(total.purchasesHt) }}</span>
          </div>
          <div class="bv-sep"></div>
          <div class="bv-stat">
            <span class="bv-stat-key">Coût achat (produits vendus)</span>
            <span class="bv-stat-val">{{ formatCurrency(total.realPurchasesHt) }}</span>
          </div>
        </div>

        <!-- Bénéfice par catégorie -->
        <div v-if="total.byCategoryDetailed" class="bv-section">
          <div class="bv-section-head">
            <h2 class="bv-section-title">Bénéfice par catégorie</h2>
          </div>
          <div class="bv-table-wrap">
            <table class="bv-table">
              <thead>
                <tr>
                  <th>Catégorie</th>
                  <th class="col-r">Vente HT</th>
                  <th class="col-r">Vente TTC</th>
                  <th class="col-r">Achat HT</th>
                  <th class="col-r">Achat TTC</th>
                  <th class="col-r">Bénéf. HT</th>
                  <th class="col-r">Bénéf. TTC</th>
                  <th class="col-r">Bénéf. total</th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="(data, cat) in total.byCategoryDetailed" :key="cat">
                  <td><span class="cat-chip">{{ getCategoryName(cat) }}</span></td>
                  <td class="col-r col-muted">{{ formatCurrency(data.salesHt) }}</td>
                  <td class="col-r">{{ formatCurrency(data.salesTtc) }}</td>
                  <td class="col-r col-muted">{{ formatCurrency(data.realPurchasesHt ?? 0) }}</td>
                  <td class="col-r col-muted">{{ formatCurrency(computePurchaseTtc(data)) }}</td>
                  <td class="col-r">{{ formatCurrency(data.realBenefice ?? 0) }}</td>
                  <td class="col-r">{{ formatCurrency(computeBeneficeTtc(data)) }}</td>
                  <td class="col-r col-bold">{{ formatCurrency(data.beneficeHt) }}</td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>

        <!-- Stocks par catégorie -->
        <div class="bv-section">
          <div class="bv-section-head">
            <h2 class="bv-section-title">Stocks par catégorie</h2>
          </div>
          <div v-if="stockLoading" class="bv-status">Chargement des stocks...</div>
          <div v-else-if="stockError" class="bv-status bv-status--error">{{ stockError }}</div>
          <div v-else class="bv-table-wrap">
            <table class="bv-table">
              <thead>
                <tr>
                  <th>Catégorie</th>
                  <th class="col-r">Qté physique</th>
                  <th class="col-r">Qté réservée</th>
                  <th class="col-r">Qté disponible</th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="row in stockRows" :key="row.categoryId">
                  <td><span class="cat-chip">{{ getCategoryName(row.categoryId) }}</span></td>
                  <td class="col-r">{{ formatQty(row.physical) }}</td>
                  <td class="col-r col-muted">{{ formatQty(row.reserved) }}</td>
                  <td class="col-r col-bold">{{ formatQty(row.available) }}</td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>

      </template>
    </BeneficeSummary>
  </div>
</template>

<style scoped>
.bv-root {
  display: flex;
  flex-direction: column;
  gap: 20px;
}

/* Topbar */
.bv-topbar {
  padding-bottom: 18px;
  border-bottom: 1.5px solid var(--border);
}

.bv-eyebrow {
  display: block;
  font-size: 10px;
  font-weight: 800;
  text-transform: uppercase;
  letter-spacing: 0.14em;
  color: var(--accent);
  margin-bottom: 4px;
}

.bv-title {
  font-size: 22px;
  font-weight: 900;
  color: var(--text);
  letter-spacing: -0.02em;
  margin: 0;
}

/* Stat strip */
.bv-strip {
  display: flex;
  background: var(--surface);
  border: 1.5px solid var(--border);
  border-radius: var(--radius-md);
  overflow: hidden;
}

.bv-stat {
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 6px;
  padding: 18px 20px;
}

.bv-sep {
  width: 1px;
  background: var(--border);
  flex-shrink: 0;
}

.bv-stat-key {
  font-size: 10px;
  font-weight: 800;
  text-transform: uppercase;
  letter-spacing: 0.1em;
  color: var(--text-muted);
}

.bv-stat-val {
  font-size: 20px;
  font-weight: 900;
  color: var(--accent);
  letter-spacing: -0.02em;
  line-height: 1;
}

/* Section */
.bv-section {
  background: var(--surface);
  border: 1.5px solid var(--border);
  border-radius: var(--radius-md);
  overflow: hidden;
}

.bv-section-head {
  padding: 14px 18px;
  border-bottom: 1px solid var(--border);
  background: var(--bg);
}

.bv-section-title {
  font-size: 13px;
  font-weight: 800;
  text-transform: uppercase;
  letter-spacing: 0.08em;
  color: var(--text);
  margin: 0;
}

.bv-status {
  padding: 14px 18px;
  font-size: 13px;
  color: var(--text-muted);
}

.bv-status--error {
  color: var(--danger);
  border-left: 3px solid var(--danger);
}

/* Table */
.bv-table-wrap { overflow-x: auto; }

.bv-table {
  width: 100%;
  border-collapse: collapse;
  text-align: left;
}

.bv-table th {
  padding: 10px 14px;
  font-size: 10px;
  font-weight: 800;
  text-transform: uppercase;
  letter-spacing: 0.1em;
  color: var(--text-muted);
  background: var(--bg);
  border-bottom: 1.5px solid var(--border);
  white-space: nowrap;
}

.bv-table td {
  padding: 11px 14px;
  font-size: 13px;
  color: var(--text);
  border-bottom: 1px solid var(--border-light);
}

.bv-table tbody tr:last-child td { border-bottom: none; }
.bv-table tbody tr:hover td { background: var(--surface-hover); }

.col-r { text-align: right; }
.col-muted { color: var(--text-muted); }
.col-bold { font-weight: 700; color: var(--accent); }

.cat-chip {
  font-size: 12px;
  font-weight: 600;
  background: var(--bg);
  border: 1px solid var(--border);
  padding: 2px 8px;
  border-radius: 2px;
  color: var(--text-secondary);
}
</style>
