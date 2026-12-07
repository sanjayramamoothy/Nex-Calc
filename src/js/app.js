import { CATEGORIES, CATEGORY_MAP } from './registry/categories.js';
import { CALCULATORS, CALCULATOR_MAP } from './registry/calculators.js';
import { ICONS } from './ui/icons.js';
import { renderHomeDashboard } from './ui/home.js';
import { renderFormCalculator } from './ui/calculator-page.js';
import { renderKeypadCalculator } from './ui/keypad.js';
import { escapeHtml } from './utils/format.js';
import {
  getSavedTheme,
  saveTheme,
  getSettings,
  saveSettings,
  getFavorites,
  toggleFavorite,
  getRecentCalculators,
  pushRecentCalculator,
  getHistory,
  clearHistory,
} from './utils/storage.js';

let currentTheme = getSavedTheme();
let activeCleanup = null;
let activeSearchIndex = -1;

function applyTheme(theme) {
  currentTheme = theme;
  document.documentElement.setAttribute('data-theme', theme);
  saveTheme(theme);
  const select = document.getElementById('settingThemeSelect');
  if (select) select.value = theme;
}

function showToast(message) {
  const container = document.getElementById('toastContainer');
  if (!container) return;
  const el = document.createElement('div');
  el.className = 'toast';
  el.textContent = message;
  container.appendChild(el);
  setTimeout(() => {
    el.remove();
  }, 2400);
}

async function copyText(text) {
  try {
    await navigator.clipboard.writeText(String(text));
    showToast('Copied to clipboard');
  } catch {
    showToast('Copy failed — select and press Ctrl+C');
  }
}

function getRouteFromUrl() {
  const params = new URLSearchParams(window.location.search);
  const calcId = params.get('calc');
  if (calcId && CALCULATOR_MAP[calcId]) {
    const initialParams = {};
    for (const [k, v] of params.entries()) {
      if (k !== 'calc') initialParams[k] = v;
    }
    return { view: 'calculator', calcId, initialParams };
  }
  const cat = params.get('category');
  return {
    view: 'home',
    category: cat && CATEGORY_MAP[cat] ? cat : 'all',
  };
}

function navigateTo(url, replace = false) {
  if (replace) window.history.replaceState({}, '', url);
  else window.history.pushState({}, '', url);
  renderApp();
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function openCalculator(calcId, extraParams = {}) {
  const params = new URLSearchParams();
  params.set('calc', calcId);
  for (const [k, v] of Object.entries(extraParams)) {
    if (v !== '' && v !== undefined && v !== null) params.set(k, String(v));
  }
  closeMobileDrawer();
  navigateTo(`?${params.toString()}`);
}

function openCategory(categoryId) {
  closeMobileDrawer();
  if (!categoryId || categoryId === 'all') {
    navigateTo(window.location.pathname);
  } else {
    navigateTo(`?category=${encodeURIComponent(categoryId)}`);
  }
}

function renderTopbarNav(route) {
  const nav = document.getElementById('topbarCategoryNav');
  if (!nav) return;
  const activeCat = route.view === 'home' ? route.category : CALCULATOR_MAP[route.calcId]?.category;

  const items = [
    { id: 'all', label: 'All' },
    ...CATEGORIES.map((c) => ({ id: c.id, label: c.shortName })),
  ];

  nav.innerHTML = items
    .map(
      (item) => `<button type="button" class="topbar-nav-link ${activeCat === item.id ? 'active' : ''}" data-top-cat="${escapeHtml(item.id)}">${escapeHtml(item.label)}</button>`
    )
    .join('');

  nav.querySelectorAll('[data-top-cat]').forEach((btn) => {
    btn.addEventListener('click', () => openCategory(btn.dataset.topCat));
  });
}

function renderMobileDrawer(route) {
  const drawerNav = document.getElementById('mobileDrawerNav');
  if (!drawerNav) return;
  const activeCat = route.view === 'home' ? route.category : CALCULATOR_MAP[route.calcId]?.category;

  drawerNav.innerHTML = `
    <div class="mobile-drawer-label">Categories</div>
    <button type="button" class="mobile-nav-item ${activeCat === 'all' ? 'active' : ''}" data-mob-cat="all">
      <span>All Calculators</span><span class="badge">${CALCULATORS.length}</span>
    </button>
    ${CATEGORIES.map((cat) => {
      const count = CALCULATORS.filter((c) => c.category === cat.id).length;
      return `<button type="button" class="mobile-nav-item ${activeCat === cat.id ? 'active' : ''}" data-mob-cat="${escapeHtml(cat.id)}">
        <span>${escapeHtml(cat.shortName)}</span><span class="badge">${count}</span>
      </button>`;
    }).join('')}
    <div class="mobile-drawer-label" style="margin-top:0.75rem">Quick Launch</div>
    <button type="button" class="mobile-nav-item" data-mob-calc="scientific"><span>Scientific Calculator</span></button>
    <button type="button" class="mobile-nav-item" data-mob-calc="gst-india"><span>GST Calculator (India)</span></button>
    <button type="button" class="mobile-nav-item" data-mob-calc="loan-emi"><span>Loan EMI Calculator</span></button>
  `;

  drawerNav.querySelectorAll('[data-mob-cat]').forEach((btn) => {
    btn.addEventListener('click', () => openCategory(btn.dataset.mobCat));
  });
  drawerNav.querySelectorAll('[data-mob-calc]').forEach((btn) => {
    btn.addEventListener('click', () => openCalculator(btn.dataset.mobCalc));
  });
}

function updateHistoryBadge() {
  const badge = document.getElementById('historyCountBadge');
  if (!badge) return;
  const count = getHistory().length;
  badge.textContent = count > 0 ? String(count) : '';
  badge.style.display = count > 0 ? 'inline-flex' : 'none';
}

function renderHistoryDrawer() {
  const drawerBody = document.getElementById('historyDrawerBody');
  const entries = getHistory();
  if (entries.length === 0) {
    drawerBody.innerHTML = `<p style="font-size:0.86rem;color:var(--text-secondary)">No calculation history recorded yet.</p>`;
    return;
  }

  drawerBody.innerHTML = entries
    .map(
      (entry) => `
    <div class="history-entry">
      <div class="history-entry-top">
        <button type="button" style="border:none;background:transparent;padding:0;font-weight:600;color:var(--accent)" data-hist-open="${escapeHtml(entry.calcId)}">${escapeHtml(entry.calcName)}</button>
        <span>${new Date(entry.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
      </div>
      <div class="history-entry-expr">${escapeHtml(entry.expression)}</div>
      <div style="display:flex;align-items:center;justify-content:space-between;gap:0.5rem">
        <div class="history-entry-result tabular-nums">= ${escapeHtml(entry.result)}</div>
        <button type="button" class="btn btn-ghost btn-icon btn-sm" data-hist-copy="${escapeHtml(entry.result)}" title="Copy result">${ICONS.copy}</button>
      </div>
    </div>`
    )
    .join('');

  drawerBody.querySelectorAll('[data-hist-open]').forEach((btn) => {
    btn.addEventListener('click', () => {
      closeHistoryDrawer();
      openCalculator(btn.dataset.histOpen);
    });
  });

  drawerBody.querySelectorAll('[data-hist-copy]').forEach((btn) => {
    btn.addEventListener('click', () => copyText(btn.dataset.histCopy));
  });
}

function openHistoryDrawer() {
  renderHistoryDrawer();
  document.getElementById('historyDrawer').style.display = 'flex';
}

function closeHistoryDrawer() {
  document.getElementById('historyDrawer').style.display = 'none';
}

function openSettingsModal() {
  const s = getSettings();
  document.getElementById('settingThemeSelect').value = currentTheme;
  document.getElementById('settingAngleSelect').value = s.defaultAngleMode;
  document.getElementById('settingHistoryToggle').checked = s.recordHistory;
  document.getElementById('settingDocsToggle').checked = s.showFormulas;
  document.getElementById('settingsModal').style.display = 'flex';
}

function closeSettingsModal() {
  document.getElementById('settingsModal').style.display = 'none';
}

function closeMobileDrawer() {
  document.getElementById('mobileDrawerOverlay')?.classList.remove('open');
}

function setupGlobalSearch() {
  const input = document.getElementById('globalSearchInput');
  const dropdown = document.getElementById('searchDropdown');

  function searchMatches(query) {
    const q = query.trim().toLowerCase();
    if (!q) return [];
    return CALCULATORS.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        c.description.toLowerCase().includes(q) ||
        c.category.toLowerCase().includes(q) ||
        (c.keywords || []).some((k) => k.toLowerCase().includes(q))
    ).slice(0, 8);
  }

  function renderDropdown(matches) {
    if (!input.value.trim()) {
      dropdown.style.display = 'none';
      activeSearchIndex = -1;
      return;
    }
    dropdown.style.display = 'block';
    if (matches.length === 0) {
      dropdown.innerHTML = `<div style="padding:0.75rem;font-size:0.84rem;color:var(--text-secondary)">No calculators found matching "${escapeHtml(input.value)}".</div>`;
      return;
    }

    dropdown.innerHTML = matches
      .map(
        (m, idx) => `
      <button type="button" class="search-result-item ${idx === activeSearchIndex ? 'active' : ''}" data-search-calc="${escapeHtml(m.id)}">
        <span>
          <strong style="font-size:0.88rem">${escapeHtml(m.name)}</strong>
          <span class="search-result-meta" style="display:block">${escapeHtml(m.description)}</span>
        </span>
        <span class="badge">${escapeHtml(CATEGORY_MAP[m.category].shortName)}</span>
      </button>`
      )
      .join('');

    dropdown.querySelectorAll('[data-search-calc]').forEach((btn) => {
      btn.addEventListener('click', () => {
        input.value = '';
        dropdown.style.display = 'none';
        openCalculator(btn.dataset.searchCalc);
      });
    });
  }

  input.addEventListener('input', () => {
    activeSearchIndex = 0;
    renderDropdown(searchMatches(input.value));
  });

  input.addEventListener('keydown', (e) => {
    const matches = searchMatches(input.value);
    if (e.key === 'ArrowDown' && matches.length) {
      e.preventDefault();
      activeSearchIndex = (activeSearchIndex + 1) % matches.length;
      renderDropdown(matches);
    } else if (e.key === 'ArrowUp' && matches.length) {
      e.preventDefault();
      activeSearchIndex = (activeSearchIndex - 1 + matches.length) % matches.length;
      renderDropdown(matches);
    } else if (e.key === 'Enter' && matches.length) {
      e.preventDefault();
      const chosen = matches[Math.max(0, activeSearchIndex)];
      if (chosen) {
        input.value = '';
        dropdown.style.display = 'none';
        openCalculator(chosen.id);
      }
    } else if (e.key === 'Escape') {
      dropdown.style.display = 'none';
      input.blur();
    }
  });

  document.addEventListener('click', (e) => {
    if (!e.target.closest('.topbar-search')) {
      dropdown.style.display = 'none';
    }
  });

  window.addEventListener('keydown', (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
      e.preventDefault();
      input.focus();
      input.select();
    } else if (e.key === '/' && !['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement?.tagName)) {
      e.preventDefault();
      input.focus();
    }
  });
}

function renderApp() {
  if (typeof activeCleanup === 'function') {
    activeCleanup();
    activeCleanup = null;
  }

  const route = getRouteFromUrl();
  const main = document.getElementById('mainContent');
  renderTopbarNav(route);
  renderMobileDrawer(route);
  updateHistoryBadge();

  if (route.view === 'calculator') {
    const calc = CALCULATOR_MAP[route.calcId];
    const category = CATEGORY_MAP[calc.category];
    pushRecentCalculator(calc.id);
    document.title = `${calc.name} — NexCalc`;

    const isFav = getFavorites().includes(calc.id);
    const onToggleFavorite = () => {
      const { added } = toggleFavorite(calc.id);
      showToast(added ? `Added ${calc.name} to favorites` : `Removed ${calc.name} from favorites`);
      renderApp();
    };
    const onShare = (state) => {
      const params = new URLSearchParams();
      params.set('calc', calc.id);
      for (const [k, v] of Object.entries(state || {})) {
        if (v !== '' && v !== undefined && v !== null) params.set(k, String(v));
      }
      const shareUrl = `${window.location.origin}${window.location.pathname}?${params.toString()}`;
      window.history.replaceState({}, '', `?${params.toString()}`);
      copyText(shareUrl);
    };

    if (calc.type === 'keypad') {
      activeCleanup = renderKeypadCalculator({
        container: main,
        calc,
        category,
        isFavorite: isFav,
        onToggleFavorite,
        onShare,
        onCopy: copyText,
        onHistoryChanged: updateHistoryBadge,
      });
    } else {
      activeCleanup = renderFormCalculator({
        container: main,
        calc,
        category,
        initialParams: route.initialParams,
        isFavorite: isFav,
        onToggleFavorite,
        onShare,
        onCopy: copyText,
        onHistoryChanged: updateHistoryBadge,
      });
    }

    main.querySelector('[data-nav="home"]')?.addEventListener('click', () => openCategory('all'));
    main.querySelector('[data-nav-cat]')?.addEventListener('click', (e) => {
      openCategory(e.currentTarget.dataset.navCat);
    });
  } else {
    document.title = 'NexCalc — Precision Calculator Suite';
    renderHomeDashboard({
      container: main,
      categoryMap: CATEGORY_MAP,
      calculators: CALCULATORS,
      calculatorMap: CALCULATOR_MAP,
      activeCategory: route.category,
      favorites: getFavorites(),
      recentIds: getRecentCalculators(),
      onOpenCalculator: (id) => openCalculator(id),
      onToggleFavorite: (id) => {
        const { added } = toggleFavorite(id);
        showToast(added ? 'Added to favorites' : 'Removed from favorites');
        renderApp();
      },
    });
  }
}

function initShell() {
  applyTheme(currentTheme);

  document.getElementById('brandHomeLink').addEventListener('click', (e) => {
    e.preventDefault();
    openCategory('all');
  });

  document.getElementById('historyToggleBtn').addEventListener('click', openHistoryDrawer);
  document.getElementById('closeHistoryBtn').addEventListener('click', closeHistoryDrawer);
  document.getElementById('clearHistoryBtn').addEventListener('click', () => {
    clearHistory();
    renderHistoryDrawer();
    updateHistoryBadge();
    renderApp();
    showToast('Calculation history cleared');
  });
  document.getElementById('historyDrawer').addEventListener('click', (e) => {
    if (e.target.id === 'historyDrawer') closeHistoryDrawer();
  });

  document.getElementById('settingsToggleBtn').addEventListener('click', openSettingsModal);
  document.getElementById('closeSettingsBtn').addEventListener('click', closeSettingsModal);
  document.getElementById('closeSettingsDoneBtn').addEventListener('click', closeSettingsModal);
  document.getElementById('settingsModal').addEventListener('click', (e) => {
    if (e.target.id === 'settingsModal') closeSettingsModal();
  });
  document.getElementById('settingThemeSelect').addEventListener('change', (e) => {
    applyTheme(e.target.value);
  });
  document.getElementById('settingAngleSelect').addEventListener('change', (e) => {
    saveSettings({ defaultAngleMode: e.target.value });
    renderApp();
  });
  document.getElementById('settingHistoryToggle').addEventListener('change', (e) => {
    saveSettings({ recordHistory: e.target.checked });
  });
  document.getElementById('settingDocsToggle').addEventListener('change', (e) => {
    saveSettings({ showFormulas: e.target.checked });
    renderApp();
  });
  document.getElementById('settingClearHistoryBtn').addEventListener('click', () => {
    clearHistory();
    updateHistoryBadge();
    renderApp();
    showToast('Saved history cleared');
  });

  document.getElementById('menuToggleBtn').addEventListener('click', () => {
    document.getElementById('mobileDrawerOverlay').classList.toggle('open');
  });
  document.getElementById('mobileDrawerOverlay').addEventListener('click', (e) => {
    if (e.target.id === 'mobileDrawerOverlay') closeMobileDrawer();
  });

  document.querySelectorAll('[data-footer-cat]').forEach((btn) => {
    btn.addEventListener('click', () => openCategory(btn.dataset.footerCat));
  });
  document.querySelectorAll('[data-footer-calc]').forEach((btn) => {
    btn.addEventListener('click', () => openCalculator(btn.dataset.footerCalc));
  });

  setupGlobalSearch();
  window.addEventListener('popstate', renderApp);
  renderApp();
}

document.addEventListener('DOMContentLoaded', initShell);
