import {
  roundTo,
  cleanFloat,
  safeAdd,
  safeSub,
  safeMul,
  parseNumber,
  assertNonNegative,
  assertPositive,
  parseBigIntStrict,
  gcdBigInt,
} from '../utils/math.js';
import { formatNumber, formatPercent } from '../utils/format.js';
import { evaluateExpression } from '../utils/parser.js';

export function calcStandard({ expression }) {
  const value = evaluateExpression(expression, 'DEG');
  return {
    primaryLabel: 'Result',
    primaryValue: formatNumber(value, 10),
    rawResult: value,
    metrics: [{ label: 'Expression', value: String(expression).trim() }],
    steps: [`Evaluated "${String(expression).trim()}" = ${formatNumber(value, 10)}`],
  };
}

export function calcPercentage({ mode, a, b }) {
  const numA = parseNumber(a, 'First value');
  const numB = parseNumber(b, 'Second value');

  if (mode === 'of') {
    const res = cleanFloat((numA / 100) * numB);
    return {
      primaryLabel: `${numA}% of ${numB}`,
      primaryValue: formatNumber(res, 6),
      rawResult: res,
      metrics: [
        { label: 'Percentage', value: `${numA}%` },
        { label: 'Base Value', value: formatNumber(numB) },
      ],
      steps: [
        `Convert percentage to decimal: ${numA} ÷ 100 = ${cleanFloat(numA / 100)}`,
        `Multiply by base value: ${cleanFloat(numA / 100)} × ${numB} = ${formatNumber(res, 6)}`,
      ],
    };
  }

  if (mode === 'is_what_percent') {
    assertPositive(Math.abs(numB), 'Total value (B)');
    const pct = cleanFloat((numA / numB) * 100);
    return {
      primaryLabel: `${numA} is what % of ${numB}`,
      primaryValue: formatPercent(pct, 4),
      rawResult: pct,
      metrics: [
        { label: 'Part', value: formatNumber(numA) },
        { label: 'Whole', value: formatNumber(numB) },
      ],
      steps: [
        `Divide part by whole: ${numA} ÷ ${numB} = ${cleanFloat(numA / numB, 8)}`,
        `Multiply by 100: ${cleanFloat(numA / numB, 8)} × 100 = ${formatPercent(pct, 4)}`,
      ],
    };
  }

  // mode === 'what_total' -> A is B% of what number?
  if (numB === 0) throw new Error('Percentage cannot be zero.');
  const total = cleanFloat((numA * 100) / numB);
  return {
    primaryLabel: `${numA} is ${numB}% of`,
    primaryValue: formatNumber(total, 6),
    rawResult: total,
    metrics: [
      { label: 'Known Part', value: formatNumber(numA) },
      { label: 'Known Percentage', value: `${numB}%` },
    ],
    steps: [
      `Divide value by percentage: ${numA} ÷ ${numB} = ${cleanFloat(numA / numB, 8)}`,
      `Multiply by 100: ${cleanFloat(numA / numB, 8)} × 100 = ${formatNumber(total, 6)}`,
    ],
  };
}

export function calcDiscount({ originalPrice, discountPercent, taxPercent = 0 }) {
  const price = assertNonNegative(parseNumber(originalPrice, 'Original price'), 'Original price');
  const disc = assertNonNegative(parseNumber(discountPercent, 'Discount %'), 'Discount %');
  if (disc > 100) throw new Error('Discount percentage cannot exceed 100%.');
  const tax = assertNonNegative(parseNumber(taxPercent || 0, 'Tax %'), 'Tax %');

  const savings = roundTo(safeMul(price, disc / 100), 2);
  const discountedPrice = roundTo(safeSub(price, savings), 2);
  const taxAmount = roundTo(safeMul(discountedPrice, tax / 100), 2);
  const finalPrice = roundTo(safeAdd(discountedPrice, taxAmount), 2);

  return {
    primaryLabel: 'Final Payable Price',
    primaryValue: formatNumber(finalPrice, 2),
    rawResult: finalPrice,
    metrics: [
      { label: 'You Save', value: formatNumber(savings, 2) },
      { label: 'Price After Discount', value: formatNumber(discountedPrice, 2) },
      { label: 'Tax Added', value: formatNumber(taxAmount, 2) },
    ],
    steps: [
      `Discount amount = ${price} × (${disc} ÷ 100) = ${savings}`,
      `Discounted price = ${price} − ${savings} = ${discountedPrice}`,
      `Tax (${tax}%) = ${discountedPrice} × ${tax / 100} = ${taxAmount}`,
      `Final price = ${discountedPrice} + ${taxAmount} = ${finalPrice}`,
    ],
  };
}

export function calcRatio({ mode, a, b, c }) {
  const numA = parseNumber(a, 'A');
  const numB = parseNumber(b, 'B');

  if (mode === 'simplify') {
    if (numA === 0 && numB === 0) throw new Error('Both ratio terms cannot be zero.');
    const intA = parseBigIntStrict(Math.round(numA * 10000), 'Scaled A');
    const intB = parseBigIntStrict(Math.round(numB * 10000), 'Scaled B');
    const divisor = gcdBigInt(intA, intB);
    const simpA = Number(intA / divisor);
    const simpB = Number(intB / divisor);
    const ratioDecimal = numB !== 0 ? cleanFloat(numA / numB, 6) : Infinity;

    return {
      primaryLabel: 'Simplified Ratio',
      primaryValue: `${simpA} : ${simpB}`,
      rawResult: `${simpA}:${simpB}`,
      metrics: [
        { label: 'Original Ratio', value: `${numA} : ${numB}` },
        { label: 'Decimal (A / B)', value: Number.isFinite(ratioDecimal) ? formatNumber(ratioDecimal, 6) : 'Undefined' },
        { label: 'A Share %', value: numA + numB !== 0 ? formatPercent((numA / (numA + numB)) * 100, 2) : '—' },
      ],
      steps: [
        `Compare terms A = ${numA} and B = ${numB}`,
        `Divide both sides by their greatest common factor to get ${simpA} : ${simpB}`,
      ],
    };
  }

  // Solve A : B = C : X
  if (numA === 0) throw new Error('Term A cannot be zero when solving A : B = C : X.');
  const numC = parseNumber(c, 'C');
  const x = cleanFloat((numB * numC) / numA, 6);

  return {
    primaryLabel: 'Missing Value (X)',
    primaryValue: formatNumber(x, 6),
    rawResult: x,
    metrics: [
      { label: 'Proportion', value: `${numA} : ${numB} = ${numC} : ${formatNumber(x, 4)}` },
    ],
    steps: [
      `Set up proportion: ${numA} / ${numB} = ${numC} / X`,
      `Cross-multiply: X = (${numB} × ${numC}) ÷ ${numA} = ${formatNumber(x, 6)}`,
    ],
  };
}

export function calcAverage({ numbers }) {
  const parts = String(numbers ?? '')
    .split(/[\s,;]+/)
    .map((s) => s.trim())
    .filter(Boolean);

  if (parts.length === 0) throw new Error('Enter at least one number.');
  const values = parts.map((p, idx) => parseNumber(p, `Value #${idx + 1}`));
  const sorted = [...values].sort((x, y) => x - y);
  const count = values.length;
  const sum = values.reduce((acc, v) => acc + v, 0);
  const mean = cleanFloat(sum / count, 8);

  const mid = Math.floor(count / 2);
  const median = count % 2 === 0 ? cleanFloat((sorted[mid - 1] + sorted[mid]) / 2, 8) : sorted[mid];

  const freq = new Map();
  let maxFreq = 0;
  for (const v of values) {
    const f = (freq.get(v) || 0) + 1;
    freq.set(v, f);
    if (f > maxFreq) maxFreq = f;
  }
  const modes = maxFreq > 1 ? [...freq.entries()].filter(([, f]) => f === maxFreq).map(([v]) => v) : [];
  const variance = values.reduce((acc, v) => acc + Math.pow(v - mean, 2), 0) / count;
  const stdDev = cleanFloat(Math.sqrt(variance), 6);

  return {
    primaryLabel: 'Arithmetic Mean (Average)',
    primaryValue: formatNumber(mean, 6),
    rawResult: mean,
    metrics: [
      { label: 'Sum', value: formatNumber(cleanFloat(sum, 8)) },
      { label: 'Count', value: String(count) },
      { label: 'Median', value: formatNumber(median, 6) },
      { label: 'Mode', value: modes.length ? modes.join(', ') : 'No mode' },
      { label: 'Min / Max', value: `${sorted[0]} / ${sorted[count - 1]}` },
      { label: 'Std Dev (Pop.)', value: formatNumber(stdDev, 6) },
    ],
    steps: [
      `Sorted dataset (${count} values): ${sorted.join(', ')}`,
      `Sum = ${formatNumber(cleanFloat(sum, 8))}`,
      `Mean = Sum ÷ Count = ${formatNumber(cleanFloat(sum, 8))} ÷ ${count} = ${formatNumber(mean, 6)}`,
      `Median = ${formatNumber(median, 6)}`,
    ],
  };
}

export function calcFraction({ n1, d1, op, n2, d2 }) {
  const num1 = parseBigIntStrict(n1, 'First numerator');
  const den1 = parseBigIntStrict(d1, 'First denominator');
  const num2 = parseBigIntStrict(n2, 'Second numerator');
  const den2 = parseBigIntStrict(d2, 'Second denominator');

  if (den1 === 0n || den2 === 0n) throw new Error('Denominator cannot be zero.');

  let resNum;
  let resDen;

  switch (op) {
    case '+':
      resNum = num1 * den2 + num2 * den1;
      resDen = den1 * den2;
      break;
    case '-':
      resNum = num1 * den2 - num2 * den1;
      resDen = den1 * den2;
      break;
    case '*':
      resNum = num1 * num2;
      resDen = den1 * den2;
      break;
    case '/':
      if (num2 === 0n) throw new Error('Cannot divide by a zero fraction.');
      resNum = num1 * den2;
      resDen = den1 * num2;
      break;
    default:
      throw new Error('Unsupported fraction operation.');
  }

  if (resDen < 0n) {
    resNum = -resNum;
    resDen = -resDen;
  }

  const g = gcdBigInt(resNum, resDen);
  const sNum = resNum / g;
  const sDen = resDen / g;
  const decimal = cleanFloat(Number(sNum) / Number(sDen), 8);

  const whole = sNum / sDen;
  const rem = sNum < 0n ? -(sNum % sDen) : sNum % sDen;
  const mixed = sDen === 1n ? `${sNum}` : whole !== 0n ? `${whole} ${rem}/${sDen}` : `${sNum}/${sDen}`;

  return {
    primaryLabel: 'Simplified Fraction',
    primaryValue: sDen === 1n ? `${sNum}` : `${sNum} / ${sDen}`,
    rawResult: sDen === 1n ? `${sNum}` : `${sNum}/${sDen}`,
    metrics: [
      { label: 'Mixed Number', value: mixed },
      { label: 'Decimal Value', value: formatNumber(decimal, 8) },
      { label: 'Percentage', value: formatPercent(decimal * 100, 4) },
    ],
    steps: [
      `Operation: (${num1}/${den1}) ${op} (${num2}/${den2})`,
      `Unreduced result: ${resNum}/${resDen}`,
      `Divide numerator & denominator by GCD (${g}): ${sNum}/${sDen}`,
    ],
  };
}

export function calcRounding({ value, decimals, mode }) {
  const num = parseNumber(value, 'Number');
  const dec = Math.trunc(parseNumber(decimals, 'Decimal places'));
  if (dec < 0 || dec > 12) throw new Error('Decimal places must be between 0 and 12.');

  const factor = Math.pow(10, dec);
  let rounded;
  let methodLabel;

  switch (mode) {
    case 'nearest':
      rounded = roundTo(num, dec);
      methodLabel = 'Round half up (standard)';
      break;
    case 'ceil':
      rounded = Math.ceil(num * factor - 1e-12) / factor;
      methodLabel = 'Round up (ceiling)';
      break;
    case 'floor':
      rounded = Math.floor(num * factor + 1e-12) / factor;
      methodLabel = 'Round down (floor)';
      break;
    case 'trunc':
      rounded = Math.trunc(num * factor) / factor;
      methodLabel = 'Truncate toward zero';
      break;
    default:
      rounded = roundTo(num, dec);
      methodLabel = 'Standard rounding';
  }

  if (Object.is(rounded, -0)) rounded = 0;

  return {
    primaryLabel: `Rounded (${dec} decimal${dec === 1 ? '' : 's'})`,
    primaryValue: rounded.toFixed(dec),
    rawResult: rounded,
    metrics: [
      { label: 'Original Value', value: String(num) },
      { label: 'Method', value: methodLabel },
      { label: 'Difference', value: formatNumber(cleanFloat(rounded - num, 12), 10) },
    ],
    steps: [
      `Input number: ${num}`,
      `Target precision: ${dec} decimal place(s) using ${methodLabel}`,
      `Result: ${rounded.toFixed(dec)}`,
    ],
  };
}
