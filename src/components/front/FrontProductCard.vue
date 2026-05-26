<script setup>
import { computed } from 'vue'
import { getProductBadge } from '../../utils/productBadge'

const props = defineProps({
  product: { type: Object, required: true },
})

const emit = defineEmits(['add'])

const hasCombinations = computed(() => (props.product.combinationIds || []).length > 0)
const badge = computed(() => getProductBadge(props.product.dateAvailability))

const formatPrice = (price) => {
  const value = parseFloat(price || 0)
  return new Intl.NumberFormat('fr-FR', {
    style: 'currency',
    currency: 'EUR',
    maximumFractionDigits: 2,
  }).format(value)
}

const shortDescription = computed(() => {
  const text = String(props.product.descriptionShort || props.product.description || '')
  const clean = text.replace(/<[^>]+>/g, '').trim()
  if (!clean) {
    return 'Description produit indisponible.'
  }
  return clean.length > 120 ? `${clean.slice(0, 120)}...` : clean
})
</script>

<template>
  <article class="pcard">
    <!-- Image à gauche -->
    <div class="pcard-media">
      <img v-if="product.imageUrl" :src="product.imageUrl" :alt="product.name" />
      <div v-else class="pcard-placeholder">
        <svg width="28" height="28" viewBox="0 0 36 36" fill="none" opacity="0.25">
          <rect x="3" y="3" width="30" height="30" rx="4" stroke="currentColor" stroke-width="2"/>
          <path d="M3 24l8-8 6 6 4-4 12 11" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
          <circle cx="24" cy="12" r="3" stroke="currentColor" stroke-width="2"/>
        </svg>
      </div>
      <span v-if="badge" class="pcard-badge" :class="`pcard-badge--${badge.toLowerCase()}`">{{ badge }}</span>
    </div>

    <!-- Contenu à droite -->
    <div class="pcard-body">
      <div class="pcard-header">
        <div class="pcard-meta">
          <span class="pcard-ref">REF-{{ product.id || 'N/A' }}</span>
          <span v-if="hasCombinations" class="pcard-variants-tag">Déclinaisons</span>
        </div>
        <div class="pcard-prices">
          <span class="pcard-price">{{ formatPrice(product.priceTtc || product.price) }}</span>
          <span class="pcard-price-ht">{{ formatPrice(product.price) }} HT</span>
        </div>
      </div>

      <h3 class="pcard-name">{{ product.name || 'Produit sans nom' }}</h3>
      <p class="pcard-desc">{{ shortDescription }}</p>

      <div class="pcard-footer">
        <router-link class="pcard-link" :to="`/front/products/${product.id}`">
          Voir la fiche →
        </router-link>
        <button class="pcard-btn" type="button" @click="emit('add', product)">
          <svg width="13" height="13" viewBox="0 0 14 14" fill="none">
            <path d="M7 3v8M3 7h8" stroke="currentColor" stroke-width="2" stroke-linecap="round" v-if="!hasCombinations"/>
            <path d="M2 5l5 1 5-1M2 5v7l5 1 5-1V5" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round" v-else/>
          </svg>
          {{ hasCombinations ? 'Choisir' : 'Ajouter au panier' }}
        </button>
      </div>
    </div>
  </article>
</template>

<style scoped>
/* ── Carte horizontale ────────────────────────────── */
.pcard {
  background: var(--front-surface);
  border: 1.5px solid var(--front-border);
  border-radius: var(--front-radius);
  overflow: hidden;
  display: grid;
  grid-template-columns: 160px 1fr;
  transition: border-color 140ms ease, box-shadow 140ms ease;
}

.pcard:hover {
  border-color: var(--front-accent);
  box-shadow: var(--front-shadow);
}

/* ── Média (gauche) ───────────────────────────────── */
.pcard-media {
  position: relative;
  background: var(--front-surface-muted);
  overflow: hidden;
  display: flex;
  align-items: center;
  justify-content: center;
  border-right: 1.5px solid var(--front-border);
  min-height: 140px;
}

.pcard-media img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  transition: transform 260ms ease;
}

.pcard:hover .pcard-media img {
  transform: scale(1.05);
}

.pcard-placeholder {
  display: flex;
  align-items: center;
  justify-content: center;
  color: var(--front-muted);
  width: 100%;
  height: 100%;
}

.pcard-badge {
  position: absolute;
  top: 8px;
  left: 8px;
  padding: 2px 7px;
  border-radius: 2px;
  font-size: 9.5px;
  font-weight: 800;
  text-transform: uppercase;
  letter-spacing: 0.08em;
  color: white;
  z-index: 1;
}

.pcard-badge--hot { background: var(--danger); }
.pcard-badge--new { background: var(--warning); }

/* ── Corps (droite) ───────────────────────────────── */
.pcard-body {
  padding: 14px 16px;
  display: flex;
  flex-direction: column;
  gap: 8px;
  min-width: 0;
}

.pcard-header {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  gap: 8px;
}

.pcard-meta {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}

.pcard-ref {
  font-size: 10px;
  color: var(--front-muted);
  font-family: 'Courier New', monospace;
  letter-spacing: 0.06em;
  background: var(--front-surface-muted);
  border: 1px solid var(--front-border);
  padding: 1px 6px;
  border-radius: 2px;
}

.pcard-variants-tag {
  font-size: 9.5px;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.07em;
  color: var(--front-accent);
  background: var(--front-accent-light);
  border: 1px solid rgba(217,119,6,.2);
  padding: 1px 6px;
  border-radius: 2px;
}

.pcard-prices {
  text-align: right;
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  gap: 1px;
  flex-shrink: 0;
}

.pcard-price {
  font-size: 18px;
  font-weight: 900;
  color: var(--front-accent);
  letter-spacing: -0.03em;
  line-height: 1;
}

.pcard-price-ht {
  font-size: 10px;
  color: var(--front-muted);
}

.pcard-name {
  font-size: 14px;
  font-weight: 700;
  color: var(--front-text);
  line-height: 1.3;
  letter-spacing: -0.01em;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.pcard-desc {
  font-size: 11.5px;
  color: var(--front-muted);
  line-height: 1.5;
  flex: 1;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}

/* ── Footer ───────────────────────────────────────── */
.pcard-footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding-top: 8px;
  border-top: 1px solid var(--front-border);
  margin-top: auto;
}

.pcard-link {
  font-size: 11.5px;
  font-weight: 600;
  color: var(--front-muted);
  text-decoration: none;
  transition: color 120ms ease;
}

.pcard-link:hover {
  color: var(--front-accent);
}

.pcard-btn {
  display: flex;
  align-items: center;
  gap: 5px;
  padding: 6px 12px;
  border-radius: var(--radius-sm);
  background: var(--front-accent);
  color: white;
  font-size: 11.5px;
  font-weight: 700;
  border: none;
  cursor: pointer;
  transition: all 120ms ease;
  white-space: nowrap;
  text-transform: uppercase;
  letter-spacing: 0.05em;
  font-family: inherit;
}

.pcard-btn:hover {
  background: var(--front-accent-hover);
}
</style>
