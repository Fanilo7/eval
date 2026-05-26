<script setup>
import { computed } from 'vue'
import { useRoute } from 'vue-router'

const route = useRoute()

const props = defineProps({
  collapsed: {
    type: Boolean,
    default: false,
  },
})

const emit = defineEmits(['toggle'])

const navGroups = [
  {
    label: 'Principal',
    items: [
      { name: 'Dashboard', icon: 'dashboard', to: '/dashboard', enabled: true },
      { name: 'Bénéfices', icon: 'benefice', to: '/benefice', enabled: true },
    ],
  },
  {
    label: 'Ventes',
    items: [
      { name: 'Commandes', icon: 'orders', to: '/orders', enabled: true },
    ],
  },
  {
    label: 'Stock',
    items: [
      { name: 'Ajout de stock', icon: 'stock', to: '/stock', enabled: true },
      { name: 'Historique', icon: 'movements', to: '/stock-history', enabled: true },
    ],
  },
  {
    label: 'Maintenance',
    items: [
      { name: 'Reinitialisation', icon: 'reset', to: '/reset', enabled: true },
      { name: 'Import De fichier', icon: 'import', to: '/import', enabled: true },
    ],
  },
]

const isActive = (to) => route.path === to

const allItems = computed(() => navGroups.flatMap(g => g.items))
const itemIndex = (to) => allItems.value.findIndex(i => i.to === to) + 1
</script>

<template>
  <aside class="sidebar" :class="{ collapsed }">

    <!-- Brand — centered block -->
    <div class="brand">
      <div class="brand-icon">
        <svg width="22" height="22" viewBox="0 0 22 22" fill="none">
          <path d="M3 6h16M3 11h11M3 16h13" stroke="#fff" stroke-width="2" stroke-linecap="round"/>
        </svg>
      </div>
      <transition name="fade-text">
        <div v-if="!collapsed" class="brand-text">
          <span class="brand-name">EVAL</span>
          <span class="brand-sub">Back Office</span>
        </div>
      </transition>
    </div>

    <!-- Nav -->
    <nav class="nav">
      <template v-for="group in navGroups" :key="group.label">

        <!-- Section divider -->
        <div class="nav-sep">
          <span v-if="!collapsed" class="nav-sep-label">{{ group.label }}</span>
          <span v-else class="nav-sep-dot"></span>
        </div>

        <template v-for="item in group.items" :key="item.to">
          <router-link
            v-if="item.enabled"
            :to="item.to"
            class="nav-item"
            :class="{ active: isActive(item.to) }"
            :title="collapsed ? item.name : undefined"
          >
            <span class="nav-idx">{{ String(itemIndex(item.to)).padStart(2, '0') }}</span>
            <span class="nav-icon" v-html="getIcon(item.icon)"></span>
            <transition name="fade-text">
              <span v-if="!collapsed" class="nav-label">{{ item.name }}</span>
            </transition>
          </router-link>

          <div v-else class="nav-item disabled" :title="item.name + ' (bientôt)'">
            <span class="nav-idx">{{ String(itemIndex(item.to)).padStart(2, '0') }}</span>
            <span class="nav-icon" v-html="getIcon(item.icon)"></span>
            <transition name="fade-text">
              <span v-if="!collapsed" class="nav-label">{{ item.name }}</span>
            </transition>
          </div>
        </template>

      </template>
    </nav>

    <!-- Footer toggle -->
    <button
      class="sidebar-footer"
      @click="emit('toggle')"
      :title="collapsed ? 'Ouvrir le menu' : 'Réduire le menu'"
    >
      <svg
        width="16" height="16" viewBox="0 0 16 16" fill="none"
        :style="{ transform: collapsed ? 'rotate(180deg)' : 'none', transition: 'transform 200ms ease' }"
      >
        <path d="M10 3L5 8l5 5" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>
      </svg>
      <transition name="fade-text">
        <span v-if="!collapsed" class="footer-label">Réduire</span>
      </transition>
    </button>

  </aside>
</template>

<script>
function getIcon(name) {
  const icons = {
    dashboard: `<svg width="18" height="18" viewBox="0 0 20 20" fill="none"><rect x="2" y="2" width="7" height="7" rx="2" stroke="currentColor" stroke-width="1.5"/><rect x="11" y="2" width="7" height="7" rx="2" stroke="currentColor" stroke-width="1.5"/><rect x="2" y="11" width="7" height="7" rx="2" stroke="currentColor" stroke-width="1.5"/><rect x="11" y="11" width="7" height="7" rx="2" stroke="currentColor" stroke-width="1.5"/></svg>`,
    products: `<svg width="18" height="18" viewBox="0 0 20 20" fill="none"><path d="M3 6l7-4 7 4v8l-7 4-7-4V6z" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/><path d="M3 6l7 4m0 0l7-4m-7 4v8" stroke="currentColor" stroke-width="1.5"/></svg>`,
    orders: `<svg width="18" height="18" viewBox="0 0 20 20" fill="none"><rect x="3" y="3" width="14" height="14" rx="2" stroke="currentColor" stroke-width="1.5"/><path d="M6 7h8M6 10h8M6 13h5" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg>`,
    stock: `<svg width="18" height="18" viewBox="0 0 20 20" fill="none"><path d="M3 14l4-4 3 3 4-4 3 3" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/><path d="M3 3v14h14" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg>`,
    movements: `<svg width="18" height="18" viewBox="0 0 20 20" fill="none"><path d="M4 10h12M12 6l4 4-4 4" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
    reset: `<svg width="18" height="18" viewBox="0 0 20 20" fill="none"><path d="M4 10a6 6 0 111.8 4.2" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/><path d="M4 14v-4h4" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
    import: `<svg width="18" height="18" viewBox="0 0 20 20" fill="none"><path d="M10 3v9" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/><path d="M6.5 8.5L10 12l3.5-3.5" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/><path d="M4 14h12" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg>`,
    benefice: `<svg width="18" height="18" viewBox="0 0 20 20" fill="none"><path d="M10 3v14M14 6.5C14 5.12 12.21 4 10 4S6 5.12 6 6.5 7.79 9 10 9s4 1.12 4 2.5S12.21 13 10 13s-4-1.12-4-2.5" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg>`,
  }
  return icons[name] || icons.dashboard
}
</script>

<style scoped>
.sidebar {
  width: var(--sidebar-width);
  height: 100vh;
  background: var(--sidebar-bg);
  border-right: 1px solid #1f1f1f;
  display: flex;
  flex-direction: column;
  transition: width var(--transition-base);
  overflow: hidden;
  position: relative;
  z-index: 100;
  flex-shrink: 0;
}

.sidebar.collapsed {
  width: var(--sidebar-collapsed-width);
}

/* Brand */
.brand {
  display: flex;
  align-items: center;
  gap: 11px;
  padding: 16px 14px;
  border-bottom: 1px solid #1f1f1f;
  min-height: 60px;
  overflow: hidden;
}

.brand-icon {
  width: 32px;
  height: 32px;
  background: var(--sidebar-accent);
  border-radius: 3px;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}

.brand-text {
  display: flex;
  flex-direction: column;
  gap: 1px;
  white-space: nowrap;
  overflow: hidden;
}

.brand-name {
  font-size: 14px;
  font-weight: 900;
  color: #fff;
  letter-spacing: 0.06em;
  text-transform: uppercase;
  line-height: 1;
}

.brand-sub {
  font-size: 9.5px;
  color: var(--sidebar-accent);
  text-transform: uppercase;
  letter-spacing: 0.12em;
  font-weight: 700;
  opacity: 0.75;
}

/* Navigation */
.nav {
  flex: 1;
  overflow-y: auto;
  overflow-x: hidden;
  padding: 6px 0;
}

.nav::-webkit-scrollbar {
  width: 3px;
}

.nav::-webkit-scrollbar-thumb {
  background: #2a2a2a;
}

/* Section divider */
.nav-sep {
  display: flex;
  align-items: center;
  padding: 14px 14px 4px;
  gap: 8px;
}

.nav-sep-label {
  font-size: 9.5px;
  font-weight: 800;
  color: #444;
  text-transform: uppercase;
  letter-spacing: 0.14em;
  white-space: nowrap;
}

.nav-sep::after {
  content: '';
  flex: 1;
  height: 1px;
  background: #222;
}

.nav-sep-dot {
  width: 16px;
  height: 1px;
  background: #2a2a2a;
  display: block;
  margin: 0 auto;
}

/* Nav item */
.nav-item {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 9px 14px;
  color: var(--sidebar-text);
  cursor: pointer;
  transition: background 100ms ease, color 100ms ease;
  position: relative;
  white-space: nowrap;
  border-right: 2px solid transparent;
  text-decoration: none;
}

.nav-item:hover:not(.disabled) {
  background: var(--sidebar-bg-hover);
  color: #fff;
}

.nav-item.active {
  background: rgba(217,119,6,0.1);
  color: #fff;
  border-right-color: var(--sidebar-accent);
}

.nav-item.active .nav-idx {
  color: var(--sidebar-accent);
}

.nav-item.active .nav-icon {
  color: var(--sidebar-accent);
}

.nav-item.disabled {
  opacity: 0.2;
  cursor: not-allowed;
}

/* Index number */
.nav-idx {
  font-size: 9px;
  font-family: 'Courier New', monospace;
  font-weight: 700;
  color: #383838;
  flex-shrink: 0;
  width: 16px;
  text-align: right;
  letter-spacing: 0;
  line-height: 1;
}

.nav-icon {
  flex-shrink: 0;
  width: 18px;
  height: 18px;
  display: flex;
  align-items: center;
  justify-content: center;
}

.nav-label {
  font-size: 13px;
  font-weight: 500;
  letter-spacing: 0.01em;
  overflow: hidden;
  text-overflow: ellipsis;
}

/* Footer toggle */
.sidebar-footer {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 13px 14px;
  border-top: 1px solid #1f1f1f;
  color: #3a3a3a;
  font-size: 11.5px;
  font-weight: 600;
  font-family: inherit;
  transition: color 120ms ease, background 120ms ease;
  white-space: nowrap;
  cursor: pointer;
}

.sidebar-footer:hover {
  color: var(--sidebar-text);
  background: var(--sidebar-bg-hover);
}

.footer-label {
  font-size: 11.5px;
  letter-spacing: 0.02em;
}

/* Text fade */
.fade-text-enter-active {
  transition: opacity var(--transition-fast);
}
.fade-text-leave-active {
  transition: opacity 80ms;
}
.fade-text-enter-from,
.fade-text-leave-to {
  opacity: 0;
}
</style>
