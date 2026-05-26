<script setup>
import { computed } from 'vue'
import { useRoute } from 'vue-router'
import { useAuth } from '../../composables/auth/useAuth'

const route = useRoute()
const { store, logout } = useAuth()

const adminEmail = computed(() => store.adminSession?.email || 'Admin')

const handleLogout = async () => {
  await logout()
}

const breadcrumb = computed(() => {
  const map = {
    '/dashboard': ['Dashboard'],
    '/benefice': ['Bénéfices'],
    '/orders': ['Ventes', 'Commandes'],
    '/reset': ['Maintenance', 'Reinitialisation'],
    '/import': ['Catalogue', 'Import Wizard'],
  }
  return map[route.path] || ['Dashboard']
})

const navGroups = [
  {
    label: 'Principal',
    items: [
      { name: 'Dashboard', to: '/dashboard', enabled: true },
      { name: 'Bénéfices', to: '/benefice', enabled: true },
    ],
  },
  {
    label: 'Ventes',
    items: [
      { name: 'Commandes', to: '/orders', enabled: true },
      // { name: 'Paniers', to: '/carts', enabled: false },
      // { name: 'Factures', to: '/invoices', enabled: false },
    ],
  },
  {
    label: 'Stock',
    items: [
      { name: 'Ajout stock', to: '/stock', enabled: true },
      { name: 'Historique', to: '/stock-history', enabled: true },
    ],
  },
  {
    label: 'Maintenance',
    items: [
      { name: 'Reinitialisation', to: '/reset', enabled: true },
      { name: 'Import', to: '/import', enabled: true },
    ],
  },
]

const isActive = (to) => route.path === to
</script>

<template>
  <header class="header">

    <div class="header-top">

      <!-- ── Gauche : fil d'Ariane ── -->
      <div class="header-start">
        <div class="breadcrumb">
          <span class="breadcrumb-home">
            <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
              <path d="M2 8.5l6-5.5 6 5.5" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>
              <path d="M3.5 7.5V13a1 1 0 001 1h7a1 1 0 001-1V7.5" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/>
            </svg>
          </span>
          <template v-for="(crumb, idx) in breadcrumb" :key="idx">
            <svg class="breadcrumb-sep" width="14" height="14" viewBox="0 0 14 14" fill="none">
              <path d="M5 3l4 4-4 4" stroke="currentColor" stroke-width="1.2" stroke-linecap="round" stroke-linejoin="round"/>
            </svg>
            <span :class="idx === breadcrumb.length - 1 ? 'breadcrumb-current' : 'breadcrumb-parent'">
              {{ crumb }}
            </span>
          </template>
        </div>
      </div>

      <!-- ── Centre : recherche ── -->
      <div class="header-center">
        <div class="search-box">
          <svg class="search-icon" width="15" height="15" viewBox="0 0 15 15" fill="none">
            <circle cx="6.5" cy="6.5" r="4.5" stroke="currentColor" stroke-width="1.4"/>
            <path d="M10 10l3 3" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"/>
          </svg>
          <input type="text" placeholder="Rechercher..." class="search-input" id="global-search" />
          <kbd class="search-kbd">⌘K</kbd>
        </div>
      </div>

      <!-- ── Droite : actions ── -->
      <div class="header-end">
        <button class="header-btn" id="notifications-btn" title="Notifications">
          <svg width="18" height="18" viewBox="0 0 18 18" fill="none">
            <path d="M9 2a4.5 4.5 0 00-4.5 4.5v2.7L3 11.5h12L13.5 9.2V6.5A4.5 4.5 0 009 2z" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round"/>
            <path d="M7.5 13.5a1.5 1.5 0 003 0" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"/>
          </svg>
          <span class="notification-badge">3</span>
        </button>

        <div class="header-vr" aria-hidden="true"></div>

        <div class="user-area" id="user-menu">
          <div class="user-avatar">
            <span>A</span>
          </div>
          <div class="user-info">
            <span class="user-name">{{ adminEmail }}</span>
            <span class="user-role">Administrateur</span>
          </div>
        </div>

        <button class="logout-btn" type="button" @click="handleLogout">
          <svg width="15" height="15" viewBox="0 0 15 15" fill="none">
            <path d="M5.5 7.5h7M10 5l2.5 2.5L10 10" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"/>
            <path d="M8 3H3.5a1 1 0 00-1 1v7a1 1 0 001 1H8" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"/>
          </svg>
          <span>Deconnexion</span>
        </button>
      </div>

    </div>

    <nav class="header-nav" aria-label="Navigation">
      <template v-for="(group, gi) in navGroups" :key="group.label">
        <span v-if="gi > 0" class="nav-group-sep" aria-hidden="true"></span>
        <template v-for="item in group.items" :key="item.to">
          <router-link
            v-if="item.enabled"
            :to="item.to"
            class="nav-link"
            :class="{ active: isActive(item.to) }"
          >
            {{ item.name }}
          </router-link>
          <span v-else class="nav-link nav-link--disabled" :title="item.name + ' (bientot)'">
            {{ item.name }}
          </span>
        </template>
      </template>
    </nav>

  </header>
</template>

<style scoped>
/* ── Header shell ─────────────────────────────────────── */
.header {
  min-height: var(--header-height);
  background: var(--surface);
  border-bottom: 2px solid var(--border);
  display: flex;
  flex-direction: column;
  gap: 0;
  padding: 0 20px;
  flex-shrink: 0;
  position: relative;
  z-index: 10;
}

.header-top {
  display: grid;
  grid-template-columns: 1fr auto 1fr;
  align-items: center;
  gap: 16px;
  width: 100%;
  height: 60px;
}

/* ── Gauche ───────────────────────────────────────────── */
.header-start {
  display: flex;
  align-items: center;
  min-width: 0;
}

.breadcrumb {
  display: flex;
  align-items: center;
  gap: 4px;
  font-size: 12.5px;
  min-width: 0;
}

.breadcrumb-home {
  color: var(--text-muted);
  display: flex;
  align-items: center;
  flex-shrink: 0;
}

.breadcrumb-sep {
  color: var(--text-muted);
  opacity: 0.35;
  flex-shrink: 0;
}

.breadcrumb-parent {
  color: var(--text-muted);
  white-space: nowrap;
}

.breadcrumb-current {
  color: var(--text);
  font-weight: 700;
  white-space: nowrap;
}

/* ── Centre : recherche ───────────────────────────────── */
.header-center {
  display: flex;
  align-items: center;
  justify-content: center;
}

.search-box {
  display: flex;
  align-items: center;
  gap: 8px;
  background: var(--bg);
  border: 1.5px solid var(--border);
  border-radius: var(--radius-md);
  padding: 7px 12px;
  transition: all var(--transition-fast);
  width: 260px;
}

.search-box:focus-within {
  border-color: var(--accent-border);
  box-shadow: 0 0 0 3px var(--accent-light);
  background: var(--surface);
  width: 300px;
}

.search-icon {
  color: var(--text-muted);
  flex-shrink: 0;
}

.search-input {
  border: none;
  outline: none;
  background: transparent;
  color: var(--text);
  width: 100%;
  font-size: 13px;
}

.search-input::placeholder {
  color: var(--text-muted);
}

.search-kbd {
  font-size: 10px;
  color: var(--text-muted);
  background: var(--bg);
  border: 1px solid var(--border);
  border-radius: 3px;
  padding: 1px 5px;
  line-height: 1.6;
  flex-shrink: 0;
  font-family: 'Courier New', monospace;
}

/* ── Droite : actions ─────────────────────────────────── */
.header-end {
  display: flex;
  align-items: center;
  gap: 4px;
  justify-content: flex-end;
}

/* ── Nav header ───────────────────────────────────────── */
.header-nav {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 0 4px;
  padding: 0 0 0;
  border-top: 1px solid var(--border-light);
  margin: 0 -20px;
  padding: 0 20px;
  height: 38px;
}

.nav-group-sep {
  display: inline-block;
  width: 1px;
  height: 14px;
  background: var(--border);
  margin: 0 8px;
  flex-shrink: 0;
}

.nav-link {
  padding: 5px 16px;
  border-radius: var(--radius-sm);
  border: 1px solid transparent;
  background: transparent;
  color: var(--text-muted);
  font-size: 12px;
  font-weight: 600;
  transition: all var(--transition-fast);
  white-space: nowrap;
}

.nav-link:hover {
  background: var(--bg);
  color: var(--text);
  border-color: var(--border);
}

.nav-link.active {
  background: var(--accent-light);
  border-color: var(--accent-border);
  color: var(--accent);
}

.nav-link--disabled {
  opacity: 0.4;
  cursor: not-allowed;
}

.header-vr {
  width: 1px;
  height: 20px;
  background: var(--border);
  margin: 0 8px;
  flex-shrink: 0;
}

.header-btn {
  position: relative;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 34px;
  height: 34px;
  border-radius: var(--radius-sm);
  color: var(--text-muted);
  transition: all var(--transition-fast);
  border: 1px solid transparent;
}

.header-btn:hover {
  background: var(--bg);
  border-color: var(--border);
  color: var(--text);
}

.notification-badge {
  position: absolute;
  top: 4px;
  right: 4px;
  background: var(--danger);
  color: white;
  font-size: 9px;
  font-weight: 800;
  width: 14px;
  height: 14px;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  box-shadow: 0 0 0 2px var(--surface);
}

.user-area {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 4px 8px 4px 4px;
  border-radius: var(--radius-sm);
  cursor: pointer;
  transition: background var(--transition-fast);
  border: 1px solid transparent;
}

.user-area:hover {
  background: var(--bg);
  border-color: var(--border);
}

.user-avatar {
  width: 30px;
  height: 30px;
  border-radius: var(--radius-sm);
  background: var(--accent);
  display: flex;
  align-items: center;
  justify-content: center;
  color: white;
  font-weight: 800;
  font-size: 12px;
  flex-shrink: 0;
}

.user-info {
  display: flex;
  flex-direction: column;
}

.user-name {
  font-size: 12px;
  font-weight: 700;
  color: var(--text);
  line-height: 1.3;
  max-width: 130px;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.user-role {
  font-size: 10px;
  color: var(--text-muted);
  line-height: 1.3;
  text-transform: uppercase;
  letter-spacing: 0.06em;
}

.logout-btn {
  display: flex;
  align-items: center;
  gap: 6px;
  height: 32px;
  padding: 0 12px;
  border-radius: var(--radius-sm);
  background: transparent;
  color: var(--text-muted);
  font-size: 12px;
  font-weight: 600;
  transition: all var(--transition-fast);
  border: 1px solid var(--border);
}

.logout-btn:hover {
  background: var(--danger-light);
  color: var(--danger);
  border-color: rgba(220, 38, 38, 0.2);
}

@media (max-width: 900px) {
  .header-top {
    grid-template-columns: 1fr auto;
  }

  .header-center {
    display: none;
  }

  .nav-group-sep {
    display: none;
  }
}

@media (max-width: 640px) {
  .user-info {
    display: none;
  }

  .logout-btn span {
    display: none;
  }
}
</style>
