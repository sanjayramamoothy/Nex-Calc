import { escapeHtml } from '../utils/format.js';
import { ICONS, getCalculatorIcon } from './icons.js';

function renderCalcCard(calc, category, favoritesSet) {
  const isFav = favoritesSet.has(calc.id);
  const iconSvg = getCalculatorIcon(calc.id, category.icon);
  return `
    <div class="calc-card" data-open-calc="${escapeHtml(calc.id)}" role="button" tabindex="0">
      <div>
        <div class="calc-card-top">
          <div class="calc-card-identity">
            <span class="calc-icon-box">${iconSvg}</span>
            <span class="calc-cat-label">${escapeHtml(category.shortName)}</span>
          </div>
          <button type="button" class="calc-card-fav ${isFav ? 'active' : ''}" data-toggle-fav="${escapeHtml(calc.id)}" title="${isFav ? 'Remove from favorites' : 'Pin to favorites'}" aria-label="Toggle favorite">
            ${isFav ? ICONS.starFilled : ICONS.star}
          </button>
        </div>
        <div class="calc-card-title" style="margin-top:0.75rem">${escapeHtml(calc.name)}</div>
        <div class="calc-card-desc">${escapeHtml(calc.description)}</div>
      </div>
      <div class="calc-card-foot">
        <span style="font-family:var(--font-mono);font-size:0.72rem">${calc.type === 'keypad' ? 'INSTRUMENT' : 'CALCULATOR'}</span>
        <span class="calc-card-open">Open Calculator ${ICONS.arrowRight}</span>
      </div>
    </div>`;
}

export function renderHomeDashboard({
  container,
  categoryMap,
  calculators,
  calculatorMap,
  activeCategory,
  favorites,
  recentIds,
  onOpenCalculator,
  onToggleFavorite,
}) {
  const favoritesSet = new Set(favorites);
  const isCategoryFocus = activeCategory !== 'all';
  const activeCatObj = categoryMap[activeCategory];

  const baseList = isCategoryFocus
    ? calculators.filter((c) => c.category === activeCategory)
    : calculators;

  let activeScope = 'all';
  let searchQuery = '';

  const eyebrow = isCategoryFocus ? `${activeCatObj.shortName} Suite` : 'Precision Calculation Platform';
  const heading = isCategoryFocus ? activeCatObj.name : 'All Calculators';
  const subtitle = isCategoryFocus
    ? activeCatObj.description
    : 'Fifty specialized tools for scientific math, Indian GST & income tax, financial modeling, health, networking, and conversions.';

  container.innerHTML = `
    <section class="directory-hero">
      <div class="directory-head-row">
        <div>
          <div class="directory-eyebrow">${escapeHtml(eyebrow)}</div>
          <h1 class="directory-title">${escapeHtml(heading)}</h1>
          <p class="directory-desc">${escapeHtml(subtitle)}</p>
        </div>
        <button type="button" class="btn btn-primary" data-open-calc="scientific">
          ${getCalculatorIcon('scientific')}
          <span>Launch Scientific</span>
        </button>
      </div>

      <div class="directory-controls">
        <div class="directory-search-wrap">
          <span class="directory-search-icon">${ICONS.search}</span>
          <input type="search" id="directorySearchInput" class="directory-search-input" placeholder="Search ${baseList.length} calculators by name, formula, or keyword..." autocomplete="off" aria-label="Filter calculators" />
        </div>

        <div class="scope-tabs" role="tablist" aria-label="Filter view">
          <button type="button" class="scope-tab active" data-scope="all" role="tab" aria-selected="true">All (${baseList.length})</button>
          <button type="button" class="scope-tab" data-scope="favorites" role="tab" aria-selected="false">Favorites (${favorites.filter((id) => baseList.some((c) => c.id === id)).length})</button>
          <button type="button" class="scope-tab" data-scope="recent" role="tab" aria-selected="false">Recent (${recentIds.filter((id) => baseList.some((c) => c.id === id)).length})</button>
        </div>
      </div>
    </section>

    <section aria-label="Calculator directory">
      <div class="calc-grid" id="directoryGrid"></div>
    </section>
  `;

  const gridEl = container.querySelector('#directoryGrid');
  const searchEl = container.querySelector('#directorySearchInput');

  function getScopedList() {
    let list = baseList;
    if (activeScope === 'favorites') {
      list = favorites
        .map((id) => calculatorMap[id])
        .filter((c) => c && (!isCategoryFocus || c.category === activeCategory));
    } else if (activeScope === 'recent') {
      list = recentIds
        .map((id) => calculatorMap[id])
        .filter((c) => c && (!isCategoryFocus || c.category === activeCategory));
    }

    const q = searchQuery.trim().toLowerCase();
    if (!q) return list;

    return list.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        c.description.toLowerCase().includes(q) ||
        c.category.toLowerCase().includes(q) ||
        (c.keywords || []).some((k) => k.toLowerCase().includes(q))
    );
  }

  function renderGrid() {
    const items = getScopedList();
    if (items.length === 0) {
      const emptyMsg =
        activeScope === 'favorites'
          ? 'No favorite calculators in this view yet. Click the star icon on any tool to pin it.'
          : activeScope === 'recent'
          ? 'No recently opened calculators yet.'
          : `No calculators match "${escapeHtml(searchQuery)}".`;
      gridEl.innerHTML = `<div class="surface-panel" style="grid-column:1/-1"><div class="panel-body"><p style="color:var(--text-secondary);font-size:0.9rem">${emptyMsg}</p></div></div>`;
      return;
    }

    gridEl.innerHTML = items.map((c) => renderCalcCard(c, categoryMap[c.category], favoritesSet)).join('');

    gridEl.querySelectorAll('[data-open-calc]').forEach((el) => {
      const open = (e) => {
        if (e.target.closest('[data-toggle-fav]')) return;
        onOpenCalculator(el.dataset.openCalc);
      };
      el.addEventListener('click', open);
      el.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          open(e);
        }
      });
    });

    gridEl.querySelectorAll('[data-toggle-fav]').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        onToggleFavorite(btn.dataset.toggleFav);
      });
    });
  }

  container.querySelector('[data-open-calc="scientific"]').addEventListener('click', () => {
    onOpenCalculator('scientific');
  });

  container.querySelectorAll('[data-scope]').forEach((tab) => {
    tab.addEventListener('click', () => {
      activeScope = tab.dataset.scope;
      container.querySelectorAll('[data-scope]').forEach((t) => {
        const isActive = t === tab;
        t.classList.toggle('active', isActive);
        t.setAttribute('aria-selected', isActive ? 'true' : 'false');
      });
      renderGrid();
    });
  });

  searchEl.addEventListener('input', () => {
    searchQuery = searchEl.value;
    renderGrid();
  });

  renderGrid();
}
