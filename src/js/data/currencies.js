/**
 * Reference USD-based exchange rates (used as offline fallback when live API is unavailable)
 * and live rate fetcher using open.er-api.com.
 */

export const CURRENCIES = [
  { code: 'INR', name: 'Indian Rupee', symbol: '₹', usdRate: 85.0 },
  { code: 'USD', name: 'US Dollar', symbol: '$', usdRate: 1.0 },
  { code: 'EUR', name: 'Euro', symbol: '€', usdRate: 0.92 },
  { code: 'GBP', name: 'British Pound', symbol: '£', usdRate: 0.79 },
  { code: 'AED', name: 'UAE Dirham', symbol: 'د.إ', usdRate: 3.6725 },
  { code: 'SGD', name: 'Singapore Dollar', symbol: 'S$', usdRate: 1.34 },
  { code: 'JPY', name: 'Japanese Yen', symbol: '¥', usdRate: 152.0 },
  { code: 'AUD', name: 'Australian Dollar', symbol: 'A$', usdRate: 1.54 },
  { code: 'CAD', name: 'Canadian Dollar', symbol: 'C$', usdRate: 1.40 },
  { code: 'CHF', name: 'Swiss Franc', symbol: 'CHF', usdRate: 0.88 },
  { code: 'CNY', name: 'Chinese Yuan', symbol: '¥', usdRate: 7.25 },
];

export function getReferenceRatesMap() {
  const map = {};
  for (const c of CURRENCIES) map[c.code] = c.usdRate;
  return map;
}

export async function fetchLiveRates() {
  const res = await fetch('https://open.er-api.com/v6/latest/USD');
  if (!res.ok) throw new Error('Unable to fetch live rates');
  const data = await res.json();
  if (data?.result !== 'success' || !data?.rates) {
    throw new Error('Invalid exchange rate response');
  }
  return {
    rates: data.rates,
    updatedAt: data.time_last_update_utc || new Date().toUTCString(),
  };
}
