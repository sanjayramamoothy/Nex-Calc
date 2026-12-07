/**
 * Formatting helpers for Indian Rupee (INR), generic currencies, and numbers.
 */

export function formatINR(value, decimals = 2) {
  if (!Number.isFinite(value)) return '—';
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(value);
}

export function formatCurrency(value, currency = 'INR', decimals = 2) {
  if (!Number.isFinite(value)) return '—';
  const locale = currency === 'INR' ? 'en-IN' : 'en-US';
  return new Intl.NumberFormat(locale, {
    style: 'currency',
    currency,
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(value);
}

export function formatNumber(value, maxDecimals = 6) {
  if (typeof value === 'bigint') {
    const str = value.toString();
    if (str.length > 36) {
      const lead = str[0];
      const rest = str.slice(1, 9);
      return `${lead}.${rest} × 10^${str.length - 1} (${str.length} digits)`;
    }
    return str;
  }
  if (!Number.isFinite(value)) return '—';
  if (Object.is(value, -0)) value = 0;
  if (value !== 0 && (Math.abs(value) >= 1e15 || Math.abs(value) < 1e-9)) {
    return value.toExponential(6);
  }
  return new Intl.NumberFormat('en-US', {
    maximumFractionDigits: maxDecimals,
  }).format(value);
}

export function formatPercent(value, decimals = 2) {
  if (!Number.isFinite(value)) return '—';
  return `${Number(value.toFixed(decimals))}%`;
}

export function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

