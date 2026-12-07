import {
  cleanFloat,
  parseNumber,
  parseBigIntStrict,
  gcdBigInt,
  lcmBigInt,
  factorialBigInt,
  nPrBigInt,
  nCrBigInt,
} from '../utils/math.js';
import { formatNumber, formatPercent } from '../utils/format.js';
import { evaluateExpression } from '../utils/parser.js';

export function calcScientific({ expression, angleMode = 'DEG' }) {
  const value = evaluateExpression(expression, angleMode);
  return {
    primaryLabel: `Result (${angleMode})`,
    primaryValue: formatNumber(value, 12),
    rawResult: value,
    metrics: [
      { label: 'Expression', value: String(expression).trim() },
      { label: 'Angle Mode', value: angleMode },
    ],
    steps: [`Evaluated "${String(expression).trim()}" in ${angleMode} mode = ${formatNumber(value, 12)}`],
  };
}

export function calcEquationSolver({ type = 'linear1', a, b, c, a2 = 1, b2 = -1, c2 = 0 }) {
  const A1 = parseNumber(a, 'Coefficient a');
  const B1 = parseNumber(b, 'Coefficient b');
  const C1 = parseNumber(c, 'Constant c');

  if (type === 'linear1') {
    // ax + b = c
    if (A1 === 0) {
      if (B1 === C1) {
        return {
          primaryLabel: 'Solution',
          primaryValue: 'Infinite solutions',
          rawResult: 'Infinite',
          metrics: [{ label: 'Equation', value: `${B1} = ${C1}` }],
          steps: ['Coefficient a = 0 and b = c, so every real number x satisfies the equation.'],
        };
      }
      throw new Error('No solution: coefficient a is 0 while b ≠ c.');
    }
    const x = cleanFloat((C1 - B1) / A1, 10);
    return {
      primaryLabel: 'Solution (x)',
      primaryValue: `x = ${formatNumber(x, 8)}`,
      rawResult: x,
      metrics: [
        { label: 'Equation', value: `${A1}x + (${B1}) = ${C1}` },
        { label: 'Simplified', value: `${A1}x = ${cleanFloat(C1 - B1)}` },
      ],
      steps: [
        `Start with ${A1}x + (${B1}) = ${C1}`,
        `Subtract ${B1} from both sides: ${A1}x = ${cleanFloat(C1 - B1)}`,
        `Divide by ${A1}: x = ${formatNumber(x, 8)}`,
      ],
    };
  }

  // 2x2 Linear System: a1*x + b1*y = c1, a2*x + b2*y = c2
  const A2 = parseNumber(a2, 'Coefficient a2');
  const B2 = parseNumber(b2, 'Coefficient b2');
  const C2 = parseNumber(c2, 'Constant c2');

  const det = cleanFloat(A1 * B2 - A2 * B1, 12);
  if (det === 0) {
    const consistent = cleanFloat(A1 * C2 - A2 * C1, 12) === 0 && cleanFloat(B1 * C2 - B2 * C1, 12) === 0;
    throw new Error(consistent ? 'System has infinitely many solutions (dependent lines).' : 'System has no solution (parallel lines).');
  }

  const x = cleanFloat((C1 * B2 - C2 * B1) / det, 10);
  const y = cleanFloat((A1 * C2 - A2 * C1) / det, 10);

  return {
    primaryLabel: 'System Solution (x, y)',
    primaryValue: `(${formatNumber(x, 6)}, ${formatNumber(y, 6)})`,
    rawResult: `${x}, ${y}`,
    metrics: [
      { label: 'x', value: formatNumber(x, 8) },
      { label: 'y', value: formatNumber(y, 8) },
      { label: 'Determinant (D)', value: formatNumber(det, 8) },
    ],
    steps: [
      `Determinant D = (${A1}×${B2}) − (${A2}×${B1}) = ${det}`,
      `Dx = (${C1}×${B2}) − (${C2}×${B1}) = ${cleanFloat(C1 * B2 - C2 * B1)}`,
      `Dy = (${A1}×${C2}) − (${A2}×${C1}) = ${cleanFloat(A1 * C2 - A2 * C1)}`,
      `x = Dx / D = ${formatNumber(x, 8)}, y = Dy / D = ${formatNumber(y, 8)}`,
    ],
  };
}

export function calcQuadratic({ a, b, c }) {
  const A = parseNumber(a, 'Coefficient a');
  const B = parseNumber(b, 'Coefficient b');
  const C = parseNumber(c, 'Constant c');

  if (A === 0) {
    if (B === 0) throw new Error('Both a and b cannot be zero.');
    const root = cleanFloat(-C / B, 10);
    return {
      primaryLabel: 'Linear Root (a = 0)',
      primaryValue: `x = ${formatNumber(root, 6)}`,
      rawResult: root,
      metrics: [{ label: 'Equation', value: `${B}x + (${C}) = 0` }],
      steps: [
        'Since a = 0, the equation reduces to linear bx + c = 0.',
        `x = −${C} ÷ ${B} = ${formatNumber(root, 6)}`,
      ],
    };
  }

  const D = cleanFloat(B * B - 4 * A * C, 12);
  const vertexX = cleanFloat(-B / (2 * A), 8);
  const vertexY = cleanFloat(A * vertexX * vertexX + B * vertexX + C, 8);

  if (D > 0) {
    const sqrtD = Math.sqrt(D);
    const x1 = cleanFloat((-B + sqrtD) / (2 * A), 8);
    const x2 = cleanFloat((-B - sqrtD) / (2 * A), 8);
    return {
      primaryLabel: 'Two Real Roots',
      primaryValue: `x₁ = ${formatNumber(x1, 6)}, x₂ = ${formatNumber(x2, 6)}`,
      rawResult: `${x1}, ${x2}`,
      metrics: [
        { label: 'Discriminant (Δ)', value: formatNumber(D, 6) },
        { label: 'Root 1 (x₁)', value: formatNumber(x1, 8) },
        { label: 'Root 2 (x₂)', value: formatNumber(x2, 8) },
        { label: 'Vertex', value: `(${vertexX}, ${vertexY})` },
      ],
      steps: [
        `Compute discriminant: Δ = b² − 4ac = (${B})² − 4(${A})(${C}) = ${D}`,
        `Since Δ > 0, there are 2 real roots: x = (−b ± √Δ) ÷ (2a)`,
        `x₁ = (${-B} + ${cleanFloat(sqrtD, 6)}) ÷ ${2 * A} = ${formatNumber(x1, 8)}`,
        `x₂ = (${-B} − ${cleanFloat(sqrtD, 6)}) ÷ ${2 * A} = ${formatNumber(x2, 8)}`,
      ],
    };
  }

  if (D === 0) {
    const x = cleanFloat(-B / (2 * A), 8);
    return {
      primaryLabel: 'Repeated Real Root',
      primaryValue: `x = ${formatNumber(x, 6)}`,
      rawResult: x,
      metrics: [
        { label: 'Discriminant (Δ)', value: '0' },
        { label: 'Vertex', value: `(${vertexX}, ${vertexY})` },
      ],
      steps: [
        `Δ = b² − 4ac = 0`,
        `x = −b ÷ (2a) = ${-B} ÷ ${2 * A} = ${formatNumber(x, 8)}`,
      ],
    };
  }

  const realPart = cleanFloat(-B / (2 * A), 6);
  const imagPart = cleanFloat(Math.sqrt(-D) / (2 * Math.abs(A)), 6);

  return {
    primaryLabel: 'Complex Conjugate Roots',
    primaryValue: `${realPart} ± ${imagPart}i`,
    rawResult: `${realPart} ± ${imagPart}i`,
    metrics: [
      { label: 'Discriminant (Δ)', value: formatNumber(D, 6) },
      { label: 'Root 1', value: `${realPart} + ${imagPart}i` },
      { label: 'Root 2', value: `${realPart} − ${imagPart}i` },
      { label: 'Vertex', value: `(${vertexX}, ${vertexY})` },
    ],
    steps: [
      `Δ = (${B})² − 4(${A})(${C}) = ${D} < 0`,
      `Real part = −b ÷ (2a) = ${realPart}`,
      `Imaginary part = √|Δ| ÷ (2|a|) = ${imagPart}`,
    ],
  };
}

export function calcPercentageChange({ oldValue, newValue }) {
  const initial = parseNumber(oldValue, 'Initial value');
  const final = parseNumber(newValue, 'Final value');
  if (initial === 0) throw new Error('Initial value cannot be zero for percentage change.');

  const diff = cleanFloat(final - initial, 10);
  const pctChange = cleanFloat((diff / Math.abs(initial)) * 100, 6);
  const direction = diff > 0 ? 'Increase' : diff < 0 ? 'Decrease' : 'No Change';

  return {
    primaryLabel: `Percentage ${direction}`,
    primaryValue: `${pctChange > 0 ? '+' : ''}${formatPercent(pctChange, 4)}`,
    rawResult: pctChange,
    metrics: [
      { label: 'Absolute Change', value: `${diff > 0 ? '+' : ''}${formatNumber(diff, 6)}` },
      { label: 'Direction', value: direction },
      { label: 'Multiplier', value: `${cleanFloat(final / initial, 6)}x` },
    ],
    steps: [
      `Difference = ${final} − ${initial} = ${diff}`,
      `% Change = (${diff} ÷ |${initial}|) × 100 = ${formatPercent(pctChange, 4)}`,
    ],
  };
}

export function calcLcmHcf({ numbers }) {
  const parts = String(numbers ?? '')
    .split(/[\s,;]+/)
    .map((s) => s.trim())
    .filter(Boolean);

  if (parts.length < 2) throw new Error('Enter at least two whole integers separated by commas or spaces.');

  const ints = parts.map((p, i) => {
    const val = parseBigIntStrict(p, `Number #${i + 1}`);
    if (val === 0n) throw new Error('Integers must be non-zero for LCM and HCF.');
    return val < 0n ? -val : val;
  });

  let hcf = ints[0];
  let lcm = ints[0];
  for (let i = 1; i < ints.length; i++) {
    hcf = gcdBigInt(hcf, ints[i]);
    lcm = lcmBigInt(lcm, ints[i]);
  }

  return {
    primaryLabel: 'LCM & HCF',
    primaryValue: `LCM: ${formatNumber(lcm)} | HCF: ${formatNumber(hcf)}`,
    rawResult: `LCM=${lcm.toString()}, HCF=${hcf.toString()}`,
    metrics: [
      { label: 'LCM (Least Common Multiple)', value: formatNumber(lcm) },
      { label: 'HCF / GCD', value: formatNumber(hcf) },
      { label: 'Inputs Count', value: String(ints.length) },
    ],
    steps: [
      `Input integers: ${ints.map((v) => v.toString()).join(', ')}`,
      `Euclidean algorithm across all terms gives HCF (GCD) = ${hcf}`,
      `Using LCM(a, b) = (a ÷ GCD(a, b)) × b gives LCM = ${lcm}`,
    ],
  };
}

export function calcPrimeChecker({ number }) {
  const n = Math.trunc(parseNumber(number, 'Integer'));
  if (!Number.isInteger(Number(number))) throw new Error('Enter a whole integer.');
  if (n < 0 || n > 1e12) throw new Error('Enter a non-negative integer up to 1,000,000,000,000.');

  if (n < 2) {
    return {
      primaryLabel: 'Primality Result',
      primaryValue: `${n} is NOT Prime`,
      rawResult: false,
      metrics: [
        { label: 'Classification', value: n === 1 ? 'Unit (Neither prime nor composite)' : 'Zero' },
        { label: 'Next Prime', value: '2' },
      ],
      steps: [`By definition, prime numbers are integers greater than 1 with exactly two divisors.`],
    };
  }

  const factors = [];
  let temp = n;
  let d = 2;
  while (d * d <= temp) {
    while (temp % d === 0) {
      factors.push(d);
      temp = temp / d;
    }
    d = d === 2 ? 3 : d + 2;
  }
  if (temp > 1) factors.push(temp);

  const isPrime = factors.length === 1;

  // Find next prime after n
  const checkPrime = (k) => {
    if (k < 2) return false;
    if (k === 2) return true;
    if (k % 2 === 0) return false;
    for (let i = 3; i * i <= k; i += 2) {
      if (k % i === 0) return false;
    }
    return true;
  };

  let nextP = n + 1;
  while (!checkPrime(nextP)) nextP++;

  let prevP = n - 1;
  while (prevP >= 2 && !checkPrime(prevP)) prevP--;

  return {
    primaryLabel: 'Primality Result',
    primaryValue: isPrime ? `${n} is PRIME` : `${n} is Composite`,
    rawResult: isPrime,
    metrics: [
      { label: 'Prime Factorization', value: factors.join(' × ') },
      { label: 'Smallest Prime Factor', value: String(factors[0]) },
      { label: 'Previous Prime', value: prevP >= 2 ? String(prevP) : 'None' },
      { label: 'Next Prime', value: String(nextP) },
    ],
    steps: [
      `Test trial divisors up to √${n} ≈ ${cleanFloat(Math.sqrt(n), 4)}`,
      isPrime
        ? `No divisors found between 2 and √${n}, so ${n} is prime.`
        : `Prime factorization: ${n} = ${factors.join(' × ')}`,
    ],
  };
}

export function calcFactorial({ n }) {
  const num = Number(n);
  if (!Number.isInteger(num) || num < 0) throw new Error('n must be a non-negative integer.');
  const result = factorialBigInt(num);
  const str = result.toString();

  return {
    primaryLabel: `${num}! (Exact Factorial)`,
    primaryValue: formatNumber(result),
    rawResult: str,
    metrics: [
      { label: 'Exact Digit Count', value: String(str.length) },
      { label: 'Trailing Zeros', value: String((str.match(/0+$/) || [''])[0].length) },
    ],
    steps: [
      `${num}! = ${num <= 6 ? Array.from({ length: num }, (_, i) => num - i).join(' × ') || '1' : `${num} × ${num - 1} × ... × 2 × 1`}`,
      `Computed exact integer value with ${str.length} digit(s).`,
    ],
  };
}

export function calcPermutationCombination({ n, r }) {
  const numN = Number(n);
  const numR = Number(r);
  if (!Number.isInteger(numN) || !Number.isInteger(numR)) {
    throw new Error('Both n and r must be whole integers.');
  }

  const npr = nPrBigInt(numN, numR);
  const ncr = nCrBigInt(numN, numR);

  return {
    primaryLabel: `C(${numN}, ${numR}) & P(${numN}, ${numR})`,
    primaryValue: `nCr: ${formatNumber(ncr)} | nPr: ${formatNumber(npr)}`,
    rawResult: `nCr=${ncr.toString()}, nPr=${npr.toString()}`,
    metrics: [
      { label: `Combinations C(${numN}, ${numR})`, value: formatNumber(ncr) },
      { label: `Permutations P(${numN}, ${numR})`, value: formatNumber(npr) },
      { label: 'Order Matters?', value: 'nPr: Yes | nCr: No' },
    ],
    steps: [
      `nPr = ${numN}! ÷ (${numN} − ${numR})! = ${formatNumber(npr)}`,
      `nCr = ${numN}! ÷ (${numR}! × (${numN} − ${numR})!) = ${formatNumber(ncr)}`,
    ],
  };
}
