import { evaluateExpression } from '../utils/parser.js';
import { escapeHtml, formatNumber } from '../utils/format.js';
import { addHistoryEntry, getHistory, getSettings } from '../utils/storage.js';
import { ICONS } from './icons.js';

const SCIENTIFIC_KEYS = [
  { label: '(', insert: '(', cls: 'key-fn' },
  { label: ')', insert: ')', cls: 'key-fn' },
  { label: 'x²', insert: '^2', cls: 'key-fn' },
  { label: 'xʸ', insert: '^', cls: 'key-fn' },
  { label: '√x', insert: 'sqrt(', cls: 'key-fn' },
  { label: 'AC', action: 'clear', cls: 'key-danger' },

  { label: 'sin', insert: 'sin(', cls: 'key-fn' },
  { label: 'cos', insert: 'cos(', cls: 'key-fn' },
  { label: 'tan', insert: 'tan(', cls: 'key-fn' },
  { label: 'log', insert: 'log(', cls: 'key-fn' },
  { label: 'ln', insert: 'ln(', cls: 'key-fn' },
  { label: '⌫', action: 'backspace', cls: 'key-danger' },

  { label: 'sin⁻¹', insert: 'asin(', cls: 'key-fn' },
  { label: 'cos⁻¹', insert: 'acos(', cls: 'key-fn' },
  { label: 'tan⁻¹', insert: 'atan(', cls: 'key-fn' },
  { label: '10ˣ', insert: '10^', cls: 'key-fn' },
  { label: 'eˣ', insert: 'exp(', cls: 'key-fn' },
  { label: '÷', insert: '/', cls: 'key-op' },

  { label: 'π', insert: 'pi', cls: 'key-fn' },
  { label: '7', insert: '7' },
  { label: '8', insert: '8' },
  { label: '9', insert: '9' },
  { label: 'n!', insert: '!', cls: 'key-fn' },
  { label: '×', insert: '*', cls: 'key-op' },

  { label: 'e', insert: 'e', cls: 'key-fn' },
  { label: '4', insert: '4' },
  { label: '5', insert: '5' },
  { label: '6', insert: '6' },
  { label: '%', insert: '%', cls: 'key-fn' },
  { label: '−', insert: '-', cls: 'key-op' },

  { label: '+/−', action: 'negate', cls: 'key-fn' },
  { label: '1', insert: '1' },
  { label: '2', insert: '2' },
  { label: '3', insert: '3' },
  { label: '0', insert: '0' },
  { label: '+', insert: '+', cls: 'key-op' },

  { label: 'ANS', action: 'ans', cls: 'key-fn' },
  { label: '.', insert: '.' },
  { label: '00', insert: '00' },
  { label: 'abs', insert: 'abs(', cls: 'key-fn' },
  { label: '=', action: 'equals', cls: 'key-eq', span: 2 },
];

const STANDARD_KEYS = [
  { label: 'AC', action: 'clear', cls: 'key-danger' },
  { label: '⌫', action: 'backspace', cls: 'key-danger' },
  { label: '%', insert: '%', cls: 'key-fn' },
  { label: '÷', insert: '/', cls: 'key-op' },

  { label: '7', insert: '7' },
  { label: '8', insert: '8' },
  { label: '9', insert: '9' },
  { label: '×', insert: '*', cls: 'key-op' },

  { label: '4', insert: '4' },
  { label: '5', insert: '5' },
  { label: '6', insert: '6' },
  { label: '−', insert: '-', cls: 'key-op' },

  { label: '1', insert: '1' },
  { label: '2', insert: '2' },
  { label: '3', insert: '3' },
  { label: '+', insert: '+', cls: 'key-op' },

  { label: '+/−', action: 'negate', cls: 'key-fn' },
  { label: '0', insert: '0' },
  { label: '.', insert: '.' },
  { label: '=', action: 'equals', cls: 'key-eq' },
];

export function renderKeypadCalculator({ container, calc, category, isFavorite, onToggleFavorite, onShare, onCopy, onHistoryChanged }) {
  const isSci = calc.mode === 'scientific';
  const settings = getSettings();
  let expression = '';
  let display = '0';
  let lastAnswer = 0;
  let memory = 0;
  let angleMode = settings.defaultAngleMode || 'DEG';
  let hasError = false;
  let justEvaluated = false;

  const keys = isSci ? SCIENTIFIC_KEYS : STANDARD_KEYS;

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

    <div class="keypad-shell">
      <div class="keypad-card">
        <div class="keypad-toolbar">
          <div class="mode-switch" ${isSci ? '' : 'style="visibility:hidden"'}>
            <button type="button" class="mode-btn ${angleMode === 'DEG' ? 'active' : ''}" data-angle="DEG">DEG</button>
            <button type="button" class="mode-btn ${angleMode === 'RAD' ? 'active' : ''}" data-angle="RAD">RAD</button>
          </div>
          <div class="memory-bar">
            <span class="badge badge-yellow" id="memBadge" style="display:none">M: 0</span>
            <button type="button" class="mem-btn" data-mem="MC" title="Memory Clear">MC</button>
            <button type="button" class="mem-btn" data-mem="MR" title="Memory Recall">MR</button>
            <button type="button" class="mem-btn" data-mem="M+" title="Memory Add">M+</button>
            <button type="button" class="mem-btn" data-mem="M-" title="Memory Subtract">M-</button>
          </div>
        </div>

        <div class="calc-screen">
          <div class="calc-screen-meta">
            <span class="calc-angle-tag" id="screenAngleTag">${isSci ? angleMode : 'STANDARD'}</span>
            <div class="calc-expression" id="calcExpr">&nbsp;</div>
          </div>
          <div class="calc-display-row">
            <button type="button" class="calc-copy-btn" id="btnCopyDisplay" title="Copy Result" aria-label="Copy Result">${ICONS.copy}</button>
            <div class="calc-display-value tabular-nums" id="calcDisplay">0</div>
          </div>
        </div>

        <div class="${isSci ? 'keys-grid-scientific' : 'keys-grid-standard'}" id="keysGrid">
          ${keys
            .map(
              (k) => `<button type="button" class="key-btn ${k.cls || ''}" ${k.span ? `style="grid-column: span ${k.span}"` : ''} ${k.insert ? `data-insert="${escapeHtml(k.insert)}"` : ''} ${k.action ? `data-action="${k.action}"` : ''}>${escapeHtml(k.label)}</button>`
            )
            .join('')}
        </div>
      </div>

      <div class="surface-panel">
        <div class="panel-header">
          <strong>Session Tape</strong>
          <span class="badge">${calc.mode.toUpperCase()}</span>
        </div>
        <div class="panel-body" id="keypadHistoryList"></div>
      </div>
    </div>

    ${
      settings.showFormulas
        ? `
      <div class="calc-secondary-grid">
        <div class="surface-panel">
          <div class="panel-header"><strong>Evaluation Engine &amp; Syntax</strong></div>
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

  const exprEl = container.querySelector('#calcExpr');
  const dispEl = container.querySelector('#calcDisplay');
  const memBadge = container.querySelector('#memBadge');
  const angleTag = container.querySelector('#screenAngleTag');
  const historyListEl = container.querySelector('#keypadHistoryList');

  function updateUI() {
    exprEl.textContent = expression || '\u00A0';
    dispEl.textContent = display;
    dispEl.classList.toggle('error', hasError);
    angleTag.textContent = isSci ? angleMode : 'STANDARD';
    memBadge.style.display = memory !== 0 ? 'inline-flex' : 'none';
    memBadge.textContent = `M: ${formatNumber(memory, 6)}`;
  }

  function renderLocalHistory() {
    const entries = getHistory().filter((h) => h.calcId === calc.id).slice(0, 8);
    if (entries.length === 0) {
      historyListEl.innerHTML = `<p style="font-size:0.84rem;color:var(--text-secondary)">No calculations yet. Click keys or type directly on your keyboard.</p>`;
      return;
    }
    historyListEl.innerHTML = `
      <div style="display:flex;flex-direction:column;gap:0.5rem">
        ${entries
          .map(
            (item) => `
          <button type="button" class="history-entry" data-replay="${escapeHtml(item.expression.replace(/\s+\[(DEG|RAD)\]$/, ''))}" style="text-align:left;cursor:pointer">
            <div class="history-entry-expr">${escapeHtml(item.expression)}</div>
            <div class="history-entry-result">= ${escapeHtml(item.result)}</div>
          </button>`
          )
          .join('')}
      </div>`;
    historyListEl.querySelectorAll('[data-replay]').forEach((btn) => {
      btn.addEventListener('click', () => {
        expression = btn.dataset.replay;
        hasError = false;
        justEvaluated = false;
        display = expression;
        updateUI();
      });
    });
  }

  function insertToken(tok) {
    if (hasError) {
      expression = '';
      hasError = false;
    }
    const isBinaryOp = ['+', '-', '*', '/', '^'].includes(tok);
    if (justEvaluated) {
      expression = isBinaryOp ? String(lastAnswer) : '';
      justEvaluated = false;
    }
    expression += tok;
    display = expression;
    updateUI();
  }

  function evaluateNow() {
    if (!expression.trim()) return;
    try {
      const val = evaluateExpression(expression, angleMode);
      const formatted = formatNumber(val, 12);
      lastAnswer = val;
      display = formatted;
      hasError = false;
      justEvaluated = true;
      addHistoryEntry({
        calcId: calc.id,
        calcName: calc.name,
        expression: `${expression}${isSci ? ` [${angleMode}]` : ''}`,
        result: formatted,
      });
      renderLocalHistory();
      onHistoryChanged();
    } catch (err) {
      display = err.message || 'Math Error';
      hasError = true;
      justEvaluated = false;
    }
    updateUI();
  }

  function handleAction(action) {
    if (action === 'clear') {
      expression = '';
      display = '0';
      hasError = false;
      justEvaluated = false;
    } else if (action === 'backspace') {
      if (hasError) {
        expression = '';
        display = '0';
        hasError = false;
      } else {
        expression = expression.slice(0, -1);
        display = expression || '0';
      }
      justEvaluated = false;
    } else if (action === 'negate') {
      if (justEvaluated) {
        lastAnswer = -lastAnswer;
        expression = String(lastAnswer);
        display = formatNumber(lastAnswer, 12);
      } else if (expression) {
        expression = expression.startsWith('-') ? expression.slice(1) : `-${expression}`;
        display = expression;
      }
    } else if (action === 'ans') {
      insertToken(String(lastAnswer));
      return;
    } else if (action === 'equals') {
      evaluateNow();
      return;
    }
    updateUI();
  }

  container.querySelector('#keysGrid').addEventListener('click', (e) => {
    const btn = e.target.closest('button');
    if (!btn) return;
    if (btn.dataset.insert) insertToken(btn.dataset.insert);
    else if (btn.dataset.action) handleAction(btn.dataset.action);
  });

  container.querySelectorAll('[data-angle]').forEach((btn) => {
    btn.addEventListener('click', () => {
      angleMode = btn.dataset.angle;
      container.querySelectorAll('[data-angle]').forEach((b) => b.classList.toggle('active', b === btn));
      updateUI();
    });
  });

  container.querySelectorAll('[data-mem]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const op = btn.dataset.mem;
      if (op === 'MC') memory = 0;
      else if (op === 'MR') {
        insertToken(String(memory));
        return;
      } else {
        let currentVal = lastAnswer;
        try {
          if (expression.trim() && !justEvaluated) {
            currentVal = evaluateExpression(expression, angleMode);
          } else if (!expression.trim()) {
            currentVal = Number(display) || 0;
          }
          memory = op === 'M+' ? memory + currentVal : memory - currentVal;
        } catch {
          // Ignore memory op on invalid display
        }
      }
      updateUI();
    });
  });

  container.querySelector('#btnCopyDisplay').addEventListener('click', () => onCopy(display));
  container.querySelector('#btnFav').addEventListener('click', onToggleFavorite);
  container.querySelector('#btnShare').addEventListener('click', () => onShare({}));

  const onKeyDown = (e) => {
    const activeTag = document.activeElement?.tagName;
    if (activeTag === 'INPUT' || activeTag === 'TEXTAREA' || activeTag === 'SELECT') return;
    if (e.ctrlKey || e.metaKey || e.altKey) return;

    if (/^[0-9.]$/.test(e.key) || '+-*/^()%!'.includes(e.key)) {
      e.preventDefault();
      insertToken(e.key);
    } else if (e.key === 'Enter' || e.key === '=') {
      e.preventDefault();
      evaluateNow();
    } else if (e.key === 'Backspace') {
      e.preventDefault();
      handleAction('backspace');
    } else if (e.key === 'Escape') {
      e.preventDefault();
      handleAction('clear');
    }
  };

  window.addEventListener('keydown', onKeyDown);
  renderLocalHistory();
  updateUI();

  return () => {
    window.removeEventListener('keydown', onKeyDown);
  };
}
