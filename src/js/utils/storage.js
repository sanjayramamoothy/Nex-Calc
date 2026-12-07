/**
 * LocalStorage persistence for theme, favorites, recent calculators, history, and preferences.
 */

const KEYS = {
  theme: 'nexcalc_theme',
  favorites: 'nexcalc_favorites',
  recent: 'nexcalc_recent',
  history: 'nexcalc_history',
  settings: 'nexcalc_settings',
};

function readJSON(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

function writeJSON(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage quota errors
  }
}

export function getSavedTheme() {
  try {
    const saved = localStorage.getItem(KEYS.theme);
    if (saved === 'dark' || saved === 'light') return saved;
  } catch {
    // Fallback
  }
  return 'dark';
}

export function saveTheme(theme) {
  try {
    localStorage.setItem(KEYS.theme, theme);
  } catch {
    // Ignore
  }
}

export function getSettings() {
  return readJSON(KEYS.settings, {
    defaultAngleMode: 'DEG',
    recordHistory: true,
    showFormulas: true,
  });
}

export function saveSettings(next) {
  const merged = { ...getSettings(), ...next };
  writeJSON(KEYS.settings, merged);
  return merged;
}

export function getFavorites() {
  return readJSON(KEYS.favorites, ['scientific', 'loan-emi', 'gst-india', 'bmi']);
}

export function toggleFavorite(id) {
  const list = getFavorites();
  const exists = list.includes(id);
  const next = exists ? list.filter((item) => item !== id) : [id, ...list];
  writeJSON(KEYS.favorites, next);
  return { favorites: next, added: !exists };
}

export function getRecentCalculators() {
  return readJSON(KEYS.recent, []);
}

export function pushRecentCalculator(id) {
  const list = getRecentCalculators().filter((item) => item !== id);
  const next = [id, ...list].slice(0, 8);
  writeJSON(KEYS.recent, next);
  return next;
}

export function getHistory() {
  return readJSON(KEYS.history, []);
}

export function addHistoryEntry({ calcId, calcName, expression, result }) {
  if (!getSettings().recordHistory) return getHistory();
  const list = getHistory();
  const entry = {
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    calcId,
    calcName,
    expression: String(expression),
    result: String(result),
    timestamp: new Date().toISOString(),
  };
  const next = [entry, ...list].slice(0, 50);
  writeJSON(KEYS.history, next);
  return next;
}

export function clearHistory() {
  writeJSON(KEYS.history, []);
  return [];
}
