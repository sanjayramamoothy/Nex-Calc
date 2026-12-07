import { escapeHtml } from '../utils/format.js';
import { addHistoryEntry, getHistory, getSettings } from '../utils/storage.js';
import { fetchLiveRates, getReferenceRatesMap } from '../data/currencies.js';
import { ICONS } from './icons.js';

export function renderFormCalculator({
  container,
  calc,
  category,
  initialParams,
  isFavorite,
  onToggleFavorite,
  onShare,
  onCopy,
  onHistoryChanged,
}) {
  const state = {};
  for (const field of calc.fields) {
    state[field.name] = initialParams[field.name] !== undefined ? initialParams[field.name] : field.defaultValue ?? '';
  }

  let liveCurrencyRates = getReferenceRatesMap();
  let currencySource = 'Reference offline rates';
  const showDocs = getSettings().showFormulas;

  container.innerHTML = `
    <div class="calc-page-header">
      <div>
        <div class="breadcrumb">
          <button type="button" data-nav="home" style="display:inline-flex;align-items:center;gap:0.35rem">${ICONS.arrowLeft} All Calculators</button>
          <span>/</span>
          <button type="button" data-nav-cat="${escapeHtml(category.id)}">${escapeHtml(category.shortName)}</button>
          <span>/</span>
          <span>${escapeHtml(calc.name)}</span>
        </div>
        <h1 class="calc-page-title">${escapeHtml(calc.name)}</h1>
        <p class="calc-page-desc">${escapeHtml(calc.description)}</p>
      </div>
      <div class="calc-page-actions">
        <button type="button" class="btn ${isFavorite ? 'btn-fav-active' : 'btn-ghost'} btn-sm" id="btnFav">
          ${isFavorite ? ICONS.starFilled : ICONS.star}
          <span>${isFavorite ? 'Favorited' : 'Favorite'}</span>
        </button>
        <button type="button" class="btn btn-secondary btn-sm" id="btnShare">
          ${ICONS.share}
          <span>Share Link</span>
        </button>
      </div>
    </div>

    <div class="calc-workspace">
      <div class="surface-panel">
        <div class="panel-header">
          <strong>Inputs</strong>
          ${calc.exampleInputs ? '<button type="button" class="btn btn-ghost btn-sm" id="btnLoadExample">Load Example</button>' : ''}
        </div>
        <div class="panel-body">
          <form id="calcForm" novalidate>
            <div class="form-grid" id="fieldsContainer"></div>
            <div class="form-error" id="formGlobalError" style="margin-top:0.85rem;display:none"></div>
            <div class="form-actions">
              <button type="submit" class="btn btn-primary">Calculate</button>
              <button type="button" class="btn btn-ghost" id="btnReset">Reset</button>
            </div>
          </form>
        </div>
      </div>

      <div class="surface-panel" id="resultCard">
        <div class="panel-header">
          <strong>Output</strong>
          <button type="button" class="btn btn-secondary btn-sm" id="btnCopyResult" style="display:none">
            ${ICONS.copy}
            <span>Copy Result</span>
          </button>
        </div>
        <div class="panel-body" id="resultContainer">
          <p style="font-size:0.86rem;color:var(--text-secondary)">Enter parameters and select Calculate.</p>
        </div>
      </div>
    </div>

    <div class="calc-secondary-grid">
      <div class="surface-panel">
        <div class="panel-header"><strong>Step-by-Step Breakdown</strong></div>
        <div class="panel-body" id="breakdownContainer">
          <p style="font-size:0.84rem;color:var(--text-secondary)">Run a calculation to inspect intermediate steps.</p>
        </div>
      </div>

      <div class="surface-panel">
        <div class="panel-header">
          <strong>Relevant History</strong>
          <span class="badge">${escapeHtml(category.shortName)}</span>
        </div>
        <div class="panel-body" id="localHistoryContainer"></div>
      </div>
    </div>

    ${
      showDocs
        ? `
      <div class="calc-secondary-grid">
        <div class="surface-panel">
          <div class="panel-header"><strong>Formula &amp; Example</strong></div>
          <div class="panel-body">
            <div class="formula-box">${escapeHtml(calc.formula)}</div>
            <p class="example-box" style="margin-top:0.9rem"><strong>Example:</strong> ${escapeHtml(calc.example)}</p>
          </div>
        </div>
        <div class="surface-panel">
          <div class="panel-header"><strong>Frequently Asked Questions</strong></div>
          <div class="panel-body">
            <div class="faq-list">
              ${calc.faqs
                .map(
                  (f) => `<details class="faq-item"><summary>${escapeHtml(f.q)}</summary><div class="faq-answer">${escapeHtml(f.a)}</div></details>`
                )
                .join('')}
            </div>
          </div>
        </div>
      </div>`
        : ''
    }
  `;

  const fieldsContainer = container.querySelector('#fieldsContainer');
  const form = container.querySelector('#calcForm');
  const errorEl = container.querySelector('#formGlobalError');
  const resultContainer = container.querySelector('#resultContainer');
  const breakdownContainer = container.querySelector('#breakdownContainer');
  const localHistoryContainer = container.querySelector('#localHistoryContainer');
  const copyBtn = container.querySelector('#btnCopyResult');
  let lastPrimaryText = '';

  function renderLocalHistory() {
    const items = getHistory().filter((h) => h.calcId === calc.id).slice(0, 5);
    if (items.length === 0) {
      localHistoryContainer.innerHTML = `<p style="font-size:0.84rem;color:var(--text-secondary)">No saved runs for ${escapeHtml(calc.name)} yet.</p>`;
      return;
    }
    localHistoryContainer.innerHTML = `
      <div style="display:flex;flex-direction:column;gap:0.5rem">
        ${items
          .map(
            (item) => `
          <div class="history-entry">
            <div class="history-entry-top">
              <span class="history-entry-expr">${escapeHtml(item.expression)}</span>
              <span>${new Date(item.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
            </div>
            <div style="display:flex;align-items:center;justify-content:space-between;gap:0.5rem">
              <div class="history-entry-result tabular-nums">= ${escapeHtml(item.result)}</div>
              <button type="button" class="btn btn-ghost btn-icon btn-sm" data-copy-hist="${escapeHtml(item.result)}" title="Copy">${ICONS.copy}</button>
            </div>
          </div>`
          )
          .join('')}
      </div>`;
    localHistoryContainer.querySelectorAll('[data-copy-hist]').forEach((btn) => {
      btn.addEventListener('click', () => onCopy(btn.dataset.copyHist));
    });
  }

  function getFieldOptions(field) {
    if (field.dynamicGroupField && field.dynamicGroups) {
      const groupKey = state[field.dynamicGroupField];
      const group = field.dynamicGroups[groupKey] || {};
      return Object.entries(group).map(([value, item]) => ({ value, label: `${item.name} (${value})` }));
    }
    return field.options || [];
  }

  function renderFields() {
    fieldsContainer.innerHTML = calc.fields
      .map((field) => {
        if (field.showWhen && state[field.showWhen.field] !== field.showWhen.value) {
          return '';
        }
        const val = state[field.name] ?? '';
        const fieldCls = field.full ? 'form-field full' : 'form-field';
        const hintHtml = field.hint ? `<span class="form-hint">${escapeHtml(field.hint)}</span>` : '';

        if (field.type === 'select') {
          const opts = getFieldOptions(field);
          if (opts.length && !opts.some((o) => o.value === val)) {
            state[field.name] = opts[0].value;
          }
          return `
            <div class="${fieldCls}">
              <label class="form-label" for="fld_${escapeHtml(field.name)}">${escapeHtml(field.label)}${hintHtml}</label>
              <select class="form-control" id="fld_${escapeHtml(field.name)}" name="${escapeHtml(field.name)}">
                ${opts
                  .map(
                    (o) => `<option value="${escapeHtml(o.value)}" ${state[field.name] === o.value ? 'selected' : ''}>${escapeHtml(o.label)}</option>`
                  )
                  .join('')}
              </select>
            </div>`;
        }

        if (field.type === 'textarea') {
          return `
            <div class="${fieldCls}">
              <label class="form-label" for="fld_${escapeHtml(field.name)}">${escapeHtml(field.label)}${hintHtml}</label>
              <textarea class="form-control" id="fld_${escapeHtml(field.name)}" name="${escapeHtml(field.name)}">${escapeHtml(val)}</textarea>
            </div>`;
        }

        return `
          <div class="${fieldCls}">
            <label class="form-label" for="fld_${escapeHtml(field.name)}">${escapeHtml(field.label)}${hintHtml}</label>
            <input class="form-control" id="fld_${escapeHtml(field.name)}" name="${escapeHtml(field.name)}" type="${escapeHtml(field.type || 'text')}" ${field.step ? `step="${escapeHtml(field.step)}"` : ''} value="${escapeHtml(val)}" />
          </div>`;
      })
      .join('');

    fieldsContainer.querySelectorAll('input, select, textarea').forEach((el) => {
      el.addEventListener('input', (e) => {
        state[e.target.name] = e.target.value;
      });
      el.addEventListener('change', (e) => {
        state[e.target.name] = e.target.value;
        const hasDependents = calc.fields.some(
          (f) => f.showWhen?.field === e.target.name || f.dynamicGroupField === e.target.name
        );
        if (hasDependents) {
          if (calc.id === 'unit' && e.target.name === 'category') {
            const opts = Object.keys(calc.fields.find((f) => f.name === 'fromUnit').dynamicGroups[state.category] || {});
            state.fromUnit = opts[0] || '';
            state.toUnit = opts[1] || opts[0] || '';
          }
          renderFields();
        }
      });
    });
  }

  function runCalculation(saveToHistory = true) {
    errorEl.style.display = 'none';
    errorEl.textContent = '';

    try {
      const payload = calc.id === 'currency'
        ? { ...state, ratesMap: liveCurrencyRates, rateSource: currencySource }
        : { ...state };
      const res = calc.calculate(payload);
      lastPrimaryText = res.primaryValue;
      copyBtn.style.display = 'inline-flex';

      const metricsHtml = res.metrics?.length
        ? `<div class="result-metrics">
            ${res.metrics
              .map(
                (m) => `<div class="metric-item"><div class="metric-label">${escapeHtml(m.label)}</div><div class="metric-value tabular-nums">${escapeHtml(m.value)}</div></div>`
              )
              .join('')}
          </div>`
        : '';

      const tableHtml = res.table
        ? `<div class="table-wrap" style="margin-top:1rem">
            <table class="data-table">
              <thead><tr>${res.table.headers.map((h) => `<th>${escapeHtml(h)}</th>`).join('')}</tr></thead>
              <tbody>
                ${res.table.rows.map((r) => `<tr>${r.map((c) => `<td class="tabular-nums">${escapeHtml(c)}</td>`).join('')}</tr>`).join('')}
              </tbody>
            </table>
          </div>`
        : '';

      const noteHtml = res.note ? `<div class="disclaimer-banner">${escapeHtml(res.note)}</div>` : '';

      resultContainer.innerHTML = `
        <div class="result-animated">
          <div class="result-primary-box">
            <div class="result-primary-label">${escapeHtml(res.primaryLabel)}</div>
            <div class="result-primary-value tabular-nums">${escapeHtml(res.primaryValue)}</div>
          </div>
          ${metricsHtml}
          ${tableHtml}
          ${noteHtml}
        </div>
      `;

      breakdownContainer.innerHTML = res.steps?.length
        ? `<div class="steps-list">
            ${res.steps
              .map(
                (step, idx) => `<div class="step-row"><span class="step-num">${idx + 1}</span><span>${escapeHtml(step)}</span></div>`
              )
              .join('')}
          </div>`
        : `<p style="font-size:0.84rem;color:var(--text-secondary)">Direct formula evaluation.</p>`;

      if (saveToHistory) {
        const summaryExpr = Object.entries(state)
          .filter(([, v]) => String(v).trim() !== '')
          .slice(0, 4)
          .map(([k, v]) => `${k}: ${v}`)
          .join(', ');
        addHistoryEntry({
          calcId: calc.id,
          calcName: calc.name,
          expression: summaryExpr,
          result: res.primaryValue,
        });
        renderLocalHistory();
        onHistoryChanged();
      }
    } catch (err) {
      copyBtn.style.display = 'none';
      errorEl.textContent = err.message || 'Please check your input values.';
      errorEl.style.display = 'block';
    }
  }

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    runCalculation(true);
  });

  container.querySelector('#btnReset').addEventListener('click', () => {
    for (const field of calc.fields) {
      state[field.name] = field.defaultValue ?? '';
    }
    renderFields();
    runCalculation(false);
  });

  const loadExBtn = container.querySelector('#btnLoadExample');
  if (loadExBtn && calc.exampleInputs) {
    loadExBtn.addEventListener('click', () => {
      Object.assign(state, calc.exampleInputs);
      renderFields();
      runCalculation(true);
    });
  }

  copyBtn.addEventListener('click', () => onCopy(lastPrimaryText));
  container.querySelector('#btnFav').addEventListener('click', onToggleFavorite);
  container.querySelector('#btnShare').addEventListener('click', () => onShare(state));

  renderFields();
  renderLocalHistory();
  runCalculation(false);

  if (calc.id === 'currency') {
    fetchLiveRates()
      .then(({ rates, updatedAt }) => {
        liveCurrencyRates = rates;
        currencySource = `Live market rates (${updatedAt.slice(0, 16)})`;
        runCalculation(false);
      })
      .catch(() => {
        // Offline fallback already active
      });
  }

  return () => {};
}
