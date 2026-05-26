<script setup>
import { computed, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import FrontProductCard from '../../components/front/FrontProductCard.vue'
import { getFrontCategories } from '../../services/frontoffice/categories'
import { getFrontProducts, getProductImageUrl } from '../../services/frontoffice/products'
import { computePriceTtc, getTaxRateForGroup } from '../../services/frontoffice/taxService'
import { useCart } from '../../composables/front/useCart'
import { getProductBadge } from '../../utils/productBadge'

const products = ref([])
const loading = ref(true)
const error = ref('')
const searchTerm = ref('')
const sortBy = ref('featured')
const router = useRouter()
const categories = ref([])
const categoryId = ref('')
const priceMin = ref('')
const priceMax = ref('')

const DEFAULT_FILTERS = {
  criteria: {
    name: '',
    categoryId: '',
    priceMin: '',
    priceMax: '',
  },
}

const filterState = ref({ ...DEFAULT_FILTERS })

const PAGE_SIZE = 24
const currentPage = ref(1)
const totalPages = ref(null)
const totalProducts = ref(null)

const route = useRoute()
const { addItem, hydrate } = useCart()

const logProductBadges = (items) => {
  if (!import.meta.env.DEV) {
    return
  }

  const rows = items.map((item) => ({
    id: item.id,
    name: item.name,
    dateAvailability: item.dateAvailability,
    badge: getProductBadge(item.dateAvailability),
  }))

  console.table(rows)
}

const normalizeValue = (value) => String(value || '').trim()

const buildCriteria = () => ({
  name: normalizeValue(searchTerm.value),
  categoryId: normalizeValue(categoryId.value),
  priceMin: normalizeValue(priceMin.value),
  priceMax: normalizeValue(priceMax.value),
})

const handleApplyFilters = (payload) => {
  filterState.value = { ...filterState.value, ...payload }
  currentPage.value = 1
  loadProducts(1)
}

const handleResetFilters = () => {
  searchTerm.value = ''
  categoryId.value = ''
  priceMin.value = ''
  priceMax.value = ''
  filterState.value = { ...DEFAULT_FILTERS }
  currentPage.value = 1
  loadProducts(1)
}

const resolveSort = () => {
  switch (sortBy.value) {
    case 'price-asc':
      return { field: 'price', direction: 'ASC' }
    case 'price-desc':
      return { field: 'price', direction: 'DESC' }
    case 'name-asc':
      return { field: 'name', direction: 'ASC' }
    default:
      return null
  }
}

const loadProducts = async (page = currentPage.value) => {
  loading.value = true
  error.value = ''

  try {
    const result = await getFrontProducts({
      page,
      pageSize: PAGE_SIZE,
      filters: filterState.value.criteria,
      sort: resolveSort(),
      withTotal: true,
    })
    logProductBadges(result.items)
    const enriched = await Promise.all(
      result.items.map(async (item) => {
        const taxRate = await getTaxRateForGroup(item.taxRulesGroupId)
        const priceTtc = computePriceTtc(item.price, taxRate)
        return {
          ...item,
          taxRate,
          priceTtc,
          imageUrl: getProductImageUrl(item.id, item.imageId),
        }
      })
    )
    products.value = enriched
    currentPage.value = page
    totalProducts.value = result.total
    totalPages.value = result.totalPages
  } catch (err) {
    error.value = err?.message || 'Impossible de charger les produits.'
  } finally {
    loading.value = false
  }
}

const goToPage = (page) => {
  if (page < 1 || (totalPages.value && page > totalPages.value)) return
  loadProducts(page)
  window.scrollTo({ top: 0, behavior: 'smooth' })
}

const loadCategories = async () => {
  try {
    categories.value = await getFrontCategories()
  } catch {
    categories.value = []
  }
}

const handleAdd = (product) => {
  if ((product.combinationIds || []).length > 0) {
    router.push(`/front/products/${product.id}`)
    return
  }

  addItem({
    productId: product.id,
    combinationId: 0,
    name: product.name,
    reference: product.reference,
    price: product.priceTtc || product.price,
    taxRate: product.taxRate || 0,
    imageUrl: product.imageUrl,
    quantity: 1,
  })
}

const stats = computed(() => {
  const total = products.value.length
  const prices = products.value.map((item) => parseFloat(item.priceTtc || item.price || 0))
  const avg = total ? (prices.reduce((sum, value) => sum + value, 0) / total) : 0
  return {
    total,
    avg: avg.toFixed(2),
  }
})

let filterTimer = null
const scheduleReload = () => {
  if (filterTimer) clearTimeout(filterTimer)
  filterTimer = setTimeout(() => {
    handleApplyFilters({ criteria: buildCriteria() })
  }, 350)
}

watch([searchTerm, categoryId, priceMin, priceMax, sortBy], scheduleReload)

onMounted(() => {
  hydrate()
  // Initialiser le champ de recherche depuis ?q= (venant du header)
  if (route.query.q) {
    searchTerm.value = String(route.query.q)
  }
  loadProducts()
  loadCategories()
})
</script>

<template>
  <div class="catalog">

    <!-- ── Bandeau titre ── -->
    <div class="catalog-topbar">
      <div class="catalog-topbar-inner">
        <div>
          <h1 class="catalog-title">Catalogue</h1>
          <p class="catalog-subtitle" v-if="!loading && totalProducts !== null">
            {{ totalProducts }} produit{{ totalProducts !== 1 ? 's' : '' }}
          </p>
        </div>
        <div class="topbar-sort">
          <label class="sort-label">Trier par</label>
          <select class="sort-select" v-model="sortBy">
            <option value="featured">En vedette</option>
            <option value="price-asc">Prix croissant</option>
            <option value="price-desc">Prix décroissant</option>
            <option value="name-asc">Nom A–Z</option>
          </select>
        </div>
      </div>
    </div>

    <!-- ── Layout principal : sidebar + liste ── -->
    <div class="catalog-layout">

      <!-- Sidebar filtres -->
      <aside class="filters-sidebar">
        <div class="filter-section">
          <p class="filter-section-title">Recherche</p>
          <div class="filter-input-wrap">
            <svg width="13" height="13" viewBox="0 0 14 14" fill="none">
              <circle cx="6.5" cy="6.5" r="4.5" stroke="currentColor" stroke-width="1.3"/>
              <path d="M10 10l2.5 2.5" stroke="currentColor" stroke-width="1.3" stroke-linecap="round"/>
            </svg>
            <input v-model="searchTerm" type="search" placeholder="Nom du produit…" class="filter-input" />
          </div>
        </div>

        <div class="filter-section">
          <p class="filter-section-title">Catégorie</p>
          <select v-model="categoryId" class="filter-select">
            <option value="">Toutes</option>
            <option v-for="cat in categories" :key="cat.id" :value="cat.id">
              {{ cat.name || `Catégorie #${cat.id}` }}
            </option>
          </select>
        </div>

        <div class="filter-section">
          <p class="filter-section-title">Prix (€)</p>
          <div class="filter-price-row">
            <input v-model="priceMin" type="number" min="0" step="0.01" placeholder="Min" class="filter-input filter-input--price" />
            <span class="filter-price-sep">–</span>
            <input v-model="priceMax" type="number" min="0" step="0.01" placeholder="Max" class="filter-input filter-input--price" />
          </div>
        </div>

        <div class="filter-actions">
          <button class="filter-reset-btn" type="button" @click="handleResetFilters">
            Réinitialiser
          </button>
          <button class="filter-apply-btn" type="button" @click="handleApplyFilters({ criteria: buildCriteria() })">
            Appliquer
          </button>
        </div>
      </aside>

      <!-- Contenu produits -->
      <div class="catalog-main">
        <!-- Erreur -->
        <div v-if="error" class="error-banner">{{ error }}</div>

        <!-- Skeleton -->
        <div v-if="loading" class="product-list">
          <div v-for="n in 6" :key="n" class="skeleton-card"></div>
        </div>

        <!-- Liste produits -->
        <div v-else class="product-list">
          <FrontProductCard
            v-for="product in products"
            :key="product.id"
            :product="product"
            @add="handleAdd"
          />
        </div>

        <!-- Pagination -->
        <div v-if="totalPages && totalPages > 1" class="pagination">
          <button class="page-btn" type="button" :disabled="currentPage <= 1" @click="goToPage(currentPage - 1)">
            ← Précédent
          </button>
          <div class="page-dots">
            <button
              v-for="p in Math.min(totalPages, 7)"
              :key="p"
              class="page-dot"
              :class="{ 'page-dot--active': p === currentPage }"
              type="button"
              @click="goToPage(p)"
            >{{ p }}</button>
          </div>
          <button class="page-btn" type="button" :disabled="currentPage >= totalPages" @click="goToPage(currentPage + 1)">
            Suivant →
          </button>
        </div>
      </div>

    </div>
  </div>
</template>

<style scoped>
.catalog {
  display: flex;
  flex-direction: column;
  background: var(--front-bg);
  min-height: calc(100vh - 64px);
}

/* ── Bandeau titre ────────────────────────────────── */
.catalog-topbar {
  background: var(--front-surface);
  border-bottom: 2px solid var(--front-border);
  padding: 0 clamp(16px, 4vw, 48px);
}

.catalog-topbar-inner {
  max-width: 1400px;
  margin: 0 auto;
  height: 56px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
}

.catalog-title {
  font-size: 17px;
  font-weight: 900;
  letter-spacing: -0.02em;
  margin: 0;
}

.catalog-subtitle {
  font-size: 11px;
  color: var(--front-muted);
  margin: 0;
  text-transform: uppercase;
  letter-spacing: 0.07em;
  font-weight: 600;
}

.topbar-sort {
  display: flex;
  align-items: center;
  gap: 8px;
}

.sort-label {
  font-size: 11.5px;
  font-weight: 700;
  color: var(--front-muted);
  text-transform: uppercase;
  letter-spacing: 0.07em;
  white-space: nowrap;
}

.sort-select {
  padding: 6px 10px;
  border-radius: var(--radius-sm);
  border: 1.5px solid var(--front-border);
  background: var(--front-surface-muted);
  font-size: 12.5px;
  color: var(--front-text);
  cursor: pointer;
  font-family: inherit;
}

/* ── Layout ───────────────────────────────────────── */
.catalog-layout {
  max-width: 1400px;
  margin: 0 auto;
  width: 100%;
  padding: 24px clamp(16px, 4vw, 48px) 60px;
  display: grid;
  grid-template-columns: 240px 1fr;
  gap: 24px;
  align-items: start;
}

/* ── Sidebar filtres ──────────────────────────────── */
.filters-sidebar {
  background: var(--front-surface);
  border: 1.5px solid var(--front-border);
  border-radius: var(--front-radius);
  padding: 20px;
  display: flex;
  flex-direction: column;
  gap: 20px;
  position: sticky;
  top: 84px;
}

.filter-section {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.filter-section-title {
  font-size: 10.5px;
  font-weight: 800;
  text-transform: uppercase;
  letter-spacing: 0.1em;
  color: var(--front-muted);
  margin: 0;
}

.filter-input-wrap {
  display: flex;
  align-items: center;
  gap: 7px;
  border: 1.5px solid var(--front-border);
  border-radius: var(--radius-sm);
  padding: 7px 10px;
  background: var(--front-surface-muted);
  color: var(--front-muted);
  transition: all 120ms ease;
}

.filter-input-wrap:focus-within {
  border-color: var(--front-accent);
  background: var(--front-surface);
  box-shadow: 0 0 0 3px var(--front-accent-light);
}

.filter-input {
  border: none;
  background: transparent;
  outline: none;
  font-size: 13px;
  color: var(--front-text);
  font-family: inherit;
  width: 100%;
}

.filter-input--price {
  border: 1.5px solid var(--front-border);
  border-radius: var(--radius-sm);
  padding: 6px 8px;
  background: var(--front-surface-muted);
  font-size: 13px;
  color: var(--front-text);
  font-family: inherit;
  width: 0;
  flex: 1;
}

.filter-input--price:focus {
  outline: none;
  border-color: var(--front-accent);
  background: var(--front-surface);
}

.filter-select {
  width: 100%;
  padding: 7px 10px;
  border: 1.5px solid var(--front-border);
  border-radius: var(--radius-sm);
  background: var(--front-surface-muted);
  font-size: 13px;
  color: var(--front-text);
  cursor: pointer;
  font-family: inherit;
}

.filter-select:focus {
  outline: none;
  border-color: var(--front-accent);
}

.filter-price-row {
  display: flex;
  align-items: center;
  gap: 6px;
}

.filter-price-sep {
  font-size: 13px;
  color: var(--front-muted);
  flex-shrink: 0;
}

.filter-actions {
  display: flex;
  flex-direction: column;
  gap: 6px;
  padding-top: 4px;
  border-top: 1px solid var(--front-border);
}

.filter-apply-btn {
  width: 100%;
  padding: 9px;
  border-radius: var(--radius-sm);
  background: var(--front-accent);
  color: white;
  font-size: 12.5px;
  font-weight: 800;
  border: none;
  cursor: pointer;
  transition: all 120ms ease;
  font-family: inherit;
  text-transform: uppercase;
  letter-spacing: 0.07em;
}

.filter-apply-btn:hover { background: var(--front-accent-hover); }

.filter-reset-btn {
  width: 100%;
  padding: 8px;
  border-radius: var(--radius-sm);
  border: 1.5px solid var(--front-border);
  background: transparent;
  font-size: 12px;
  font-weight: 600;
  color: var(--front-muted);
  cursor: pointer;
  transition: all 120ms ease;
  font-family: inherit;
}

.filter-reset-btn:hover {
  border-color: var(--front-accent);
  color: var(--front-accent);
}

/* ── Liste produits ───────────────────────────────── */
.catalog-main {
  display: flex;
  flex-direction: column;
  gap: 16px;
  min-width: 0;
}

.error-banner {
  padding: 12px 16px;
  background: var(--danger-light);
  color: var(--danger);
  border-radius: var(--front-radius);
  font-size: 13px;
  border-left: 3px solid var(--danger);
}

.product-list {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.skeleton-card {
  height: 150px;
  border-radius: var(--front-radius);
  background: var(--front-surface);
  border: 1.5px solid var(--front-border);
  position: relative;
  overflow: hidden;
}

.skeleton-card::after {
  content: '';
  position: absolute;
  inset: 0;
  background: linear-gradient(90deg, transparent 0%, rgba(217,119,6,0.04) 50%, transparent 100%);
  background-size: 200% 100%;
  animation: shimmer 1.6s ease-in-out infinite;
}

/* ── Pagination ───────────────────────────────────── */
.pagination {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  padding-top: 8px;
}

.page-btn {
  padding: 8px 16px;
  border-radius: var(--radius-sm);
  border: 1.5px solid var(--front-border);
  background: var(--front-surface);
  font-size: 12.5px;
  font-weight: 700;
  color: var(--front-text);
  cursor: pointer;
  transition: all 120ms ease;
  font-family: inherit;
}

.page-btn:hover:not(:disabled) {
  border-color: var(--front-accent);
  color: var(--front-accent);
  background: var(--front-accent-light);
}

.page-btn:disabled { opacity: 0.35; cursor: not-allowed; }

.page-dots { display: flex; gap: 3px; }

.page-dot {
  width: 32px;
  height: 32px;
  border-radius: var(--radius-sm);
  border: 1.5px solid var(--front-border);
  background: var(--front-surface);
  font-size: 12.5px;
  font-weight: 700;
  color: var(--front-muted);
  cursor: pointer;
  transition: all 120ms ease;
  display: flex;
  align-items: center;
  justify-content: center;
  font-family: inherit;
}

.page-dot:hover { border-color: var(--front-accent); color: var(--front-accent); }

.page-dot--active {
  background: var(--front-accent);
  border-color: var(--front-accent);
  color: white;
}

@media (max-width: 900px) {
  .catalog-layout {
    grid-template-columns: 1fr;
  }

  .filters-sidebar {
    position: static;
    flex-direction: row;
    flex-wrap: wrap;
  }

  .filter-section { flex: 1; min-width: 140px; }
  .filter-actions { flex-direction: row; border-top: none; padding-top: 0; }

  .page-dots { display: none; }
}
</style>
