/**
 * Precision math utilities to avoid IEEE-754 floating-point drift.
 */

export function roundTo(value, decimals = 2) {
  if (!Number.isFinite(value)) return value;
  if (Object.is(value, -0)) return 0;
  const factor = Math.pow(10, decimals);
  // Use string exponential scaling where safe to avoid 1.005 * 100 === 100.49999999999999
  if (Math.abs(value) < 1e12 && !String(value).includes('e')) {
    const shifted = Number(`${value}e${decimals}`);
    if (Number.isFinite(shifted)) {
      const rounded = Number(`${Math.round(shifted)}e-${decimals}`);
      return Object.is(rounded, -0) ? 0 : rounded;
    }
  }
  const rounded = Math.round((value + Number.EPSILON) * factor) / factor;
  return Object.is(rounded, -0) ? 0 : rounded;
}

export function cleanFloat(value, sigDigits = 12) {
  if (!Number.isFinite(value)) return value;
  if (Math.abs(value) < 1e-13) return 0;
  const cleaned = Number(value.toPrecision(sigDigits));
  return Object.is(cleaned, -0) ? 0 : cleaned;
}

function getDecimalScale(num) {
  const str = String(num);
  if (str.includes('e-')) {
    const [base, exp] = str.split('e-');
    const frac = (base.split('.')[1] || '').length;
    return frac + Number(exp);
  }
  if (str.includes('e+')) return 0;
  return (str.split('.')[1] || '').length;
}

export function safeAdd(a, b) {
  const scale = Math.pow(10, Math.max(getDecimalScale(a), getDecimalScale(b)));
  return Math.round(a * scale + b * scale) / scale;
}

export function safeSub(a, b) {
  const scale = Math.pow(10, Math.max(getDecimalScale(a), getDecimalScale(b)));
  return Math.round(a * scale - b * scale) / scale;
}

export function safeMul(a, b) {
  const sA = getDecimalScale(a);
  const sB = getDecimalScale(b);
  const intA = Number(String(a).replace('.', '')) || 0;
  const intB = Number(String(b).replace('.', '')) || 0;
  if (String(a).includes('e') || String(b).includes('e')) {
    return roundTo(a * b, Math.min(10, sA + sB));
  }
  return (intA * intB) / Math.pow(10, sA + sB);
}

export function parseNumber(raw, label = 'Value') {
  if (raw === '' || raw === null || raw === undefined) {
    throw new Error(`${label} is required.`);
  }
  const num = typeof raw === 'number' ? raw : Number(String(raw).trim());
  if (!Number.isFinite(num)) {
    throw new Error(`${label} must be a valid number.`);
  }
  return num;
}

export function assertNonNegative(num, label = 'Value') {
  if (num < 0) throw new Error(`${label} cannot be negative.`);
  return num;
}

export function assertPositive(num, label = 'Value') {
  if (num <= 0) throw new Error(`${label} must be greater than zero.`);
  return num;
}

export function parseBigIntStrict(raw, label = 'Integer') {
  const str = String(raw ?? '').trim();
  if (!/^-?\d+$/.test(str)) {
    throw new Error(`${label} must be a whole integer.`);
  }
  return BigInt(str);
}

export function gcdBigInt(a, b) {
  let x = a < 0n ? -a : a;
  let y = b < 0n ? -b : b;
  while (y !== 0n) {
    const t = x % y;
    x = y;
    y = t;
  }
  return x;
}

export function lcmBigInt(a, b) {
  if (a === 0n || b === 0n) return 0n;
  const x = a < 0n ? -a : a;
  const y = b < 0n ? -b : b;
  return (x / gcdBigInt(x, y)) * y;
}

export function factorialBigInt(n) {
  if (n < 0 || !Number.isInteger(n)) {
    throw new Error('Factorial requires a non-negative integer.');
  }
  if (n > 2000) {
    throw new Error('Maximum supported factorial input is 2000.');
  }
  let res = 1n;
  for (let i = 2n; i <= BigInt(n); i++) {
    res *= i;
  }
  return res;
}

export function nPrBigInt(n, r) {
  if (!Number.isInteger(n) || !Number.isInteger(r) || n < 0 || r < 0) {
    throw new Error('n and r must be non-negative integers.');
  }
  if (r > n) {
    throw new Error('r cannot be greater than n.');
  }
  if (n > 2000) {
    throw new Error('Maximum supported n is 2000.');
  }
  let res = 1n;
  for (let i = BigInt(n - r + 1); i <= BigInt(n); i++) {
    res *= i;
  }
  return res;
}

export function nCrBigInt(n, r) {
  if (!Number.isInteger(n) || !Number.isInteger(r) || n < 0 || r < 0) {
    throw new Error('n and r must be non-negative integers.');
  }
  if (r > n) {
    throw new Error('r cannot be greater than n.');
  }
  if (n > 2000) {
    throw new Error('Maximum supported n is 2000.');
  }
  const k = Math.min(r, n - r);
  let res = 1n;
  for (let i = 1; i <= k; i++) {
    res = (res * BigInt(n - k + i)) / BigInt(i);
  }
  return res;
}
