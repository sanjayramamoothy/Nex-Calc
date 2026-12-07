import { cleanFloat } from './math.js';

/**
 * Safe recursive-descent scientific expression parser & evaluator.
 * Supports: + - * / ^, unary +/-, postfix % and !, parentheses (),
 * implicit multiplication (2pi, 3(4+5), 2sin(30)), constants (pi, π, e),
 * trig & inverse trig (DEG/RAD), log, ln, sqrt, cbrt, abs, exp, floor, ceil, round.
 */

const FUNCTIONS = {
  sin: (x, deg) => {
    const rad = deg ? (x * Math.PI) / 180 : x;
    return cleanFloat(Math.sin(rad), 14);
  },
  cos: (x, deg) => {
    const rad = deg ? (x * Math.PI) / 180 : x;
    return cleanFloat(Math.cos(rad), 14);
  },
  tan: (x, deg) => {
    const rad = deg ? (x * Math.PI) / 180 : x;
    const cosVal = Math.cos(rad);
    if (Math.abs(cosVal) < 1e-12) {
      throw new Error('Undefined (tangent asymptote)');
    }
    return cleanFloat(Math.tan(rad), 14);
  },
  asin: (x, deg) => {
    if (x < -1 || x > 1) throw new Error('asin domain error: input must be in [-1, 1]');
    const val = Math.asin(x);
    return cleanFloat(deg ? (val * 180) / Math.PI : val, 14);
  },
  acos: (x, deg) => {
    if (x < -1 || x > 1) throw new Error('acos domain error: input must be in [-1, 1]');
    const val = Math.acos(x);
    return cleanFloat(deg ? (val * 180) / Math.PI : val, 14);
  },
  atan: (x, deg) => {
    const val = Math.atan(x);
    return cleanFloat(deg ? (val * 180) / Math.PI : val, 14);
  },
  sinh: (x) => cleanFloat(Math.sinh(x), 14),
  cosh: (x) => cleanFloat(Math.cosh(x), 14),
  tanh: (x) => cleanFloat(Math.tanh(x), 14),
  sqrt: (x) => {
    if (x < 0) throw new Error('Square root of negative number');
    return cleanFloat(Math.sqrt(x), 14);
  },
  cbrt: (x) => cleanFloat(Math.cbrt(x), 14),
  log: (x) => {
    if (x <= 0) throw new Error('Logarithm domain error: input must be > 0');
    return cleanFloat(Math.log10(x), 14);
  },
  ln: (x) => {
    if (x <= 0) throw new Error('Natural log domain error: input must be > 0');
    return cleanFloat(Math.log(x), 14);
  },
  exp: (x) => cleanFloat(Math.exp(x), 14),
  abs: (x) => Math.abs(x),
  floor: (x) => Math.floor(x),
  ceil: (x) => Math.ceil(x),
  round: (x) => Math.round(x),
};

function factorialNumber(n) {
  if (n < 0 || !Number.isInteger(n)) {
    throw new Error('Factorial requires a non-negative integer');
  }
  if (n > 170) {
    throw new Error('Factorial overflow (max 170 in scientific mode)');
  }
  let res = 1;
  for (let i = 2; i <= n; i++) res *= i;
  return res;
}

export function tokenize(expr) {
  const normalized = String(expr)
    .replace(/×/g, '*')
    .replace(/÷/g, '/')
    .replace(/−/g, '-')
    .replace(/π/g, 'pi')
    .replace(/√/g, 'sqrt')
    .trim();

  if (!normalized) throw new Error('Empty expression');

  const tokens = [];
  let i = 0;

  while (i < normalized.length) {
    const ch = normalized[i];

    if (/\s/.test(ch)) {
      i++;
      continue;
    }

    // Number literal (including scientific notation like 1.5e-4)
    if (/\d/.test(ch) || (ch === '.' && /\d/.test(normalized[i + 1] || ''))) {
      let start = i;
      while (i < normalized.length && /[\d.]/.test(normalized[i])) i++;
      if ((normalized[i] === 'e' || normalized[i] === 'E') && /[+-]?\d/.test(normalized.slice(i + 1))) {
        i++;
        if (normalized[i] === '+' || normalized[i] === '-') i++;
        while (i < normalized.length && /\d/.test(normalized[i])) i++;
      }
      const numStr = normalized.slice(start, i);
      const val = Number(numStr);
      if (!Number.isFinite(val)) throw new Error(`Invalid number: ${numStr}`);
      tokens.push({ type: 'number', value: val });
      continue;
    }

    // Identifier (function or constant)
    if (/[a-zA-Z]/.test(ch)) {
      let start = i;
      while (i < normalized.length && /[a-zA-Z]/.test(normalized[i])) i++;
      const name = normalized.slice(start, i).toLowerCase();
      if (name === 'pi' || name === 'e') {
        tokens.push({ type: 'number', value: name === 'pi' ? Math.PI : Math.E });
      } else if (name === 'mod') {
        tokens.push({ type: 'op', value: 'mod' });
      } else if (FUNCTIONS[name]) {
        tokens.push({ type: 'func', value: name });
      } else {
        throw new Error(`Unknown identifier: ${name}`);
      }
      continue;
    }

    if ('+-*/^%!()'.includes(ch)) {
      if (ch === '(') tokens.push({ type: 'lparen', value: '(' });
      else if (ch === ')') tokens.push({ type: 'rparen', value: ')' });
      else if (ch === '%' || ch === '!') tokens.push({ type: 'postfix', value: ch });
      else tokens.push({ type: 'op', value: ch });
      i++;
      continue;
    }

    throw new Error(`Unexpected character: "${ch}"`);
  }

  // Insert implicit multiplication tokens where mathematically standard
  const expanded = [];
  for (let idx = 0; idx < tokens.length; idx++) {
    const prev = expanded[expanded.length - 1];
    const curr = tokens[idx];
    const prevEndsValue =
      prev && (prev.type === 'number' || prev.type === 'rparen' || prev.type === 'postfix');
    const currStartsValue =
      curr.type === 'number' || curr.type === 'lparen' || curr.type === 'func';

    if (prevEndsValue && currStartsValue) {
      expanded.push({ type: 'op', value: '*' });
    }
    expanded.push(curr);
  }

  return expanded;
}

export function evaluateExpression(expr, angleMode = 'DEG') {
  const tokens = tokenize(expr);
  const isDeg = angleMode === 'DEG';
  let pos = 0;

  const peek = () => tokens[pos];
  const consume = () => tokens[pos++];

  function parseAddSub() {
    let left = parseMulDiv();
    while (peek()?.type === 'op' && (peek().value === '+' || peek().value === '-')) {
      const op = consume().value;
      const right = parseMulDiv();
      left = op === '+' ? left + right : left - right;
    }
    return left;
  }

  function parseMulDiv() {
    let left = parseUnary();
    while (
      peek()?.type === 'op' &&
      (peek().value === '*' || peek().value === '/' || peek().value === 'mod')
    ) {
      const op = consume().value;
      const right = parseUnary();
      if (op === '*') left = left * right;
      else if (op === '/') {
        if (right === 0) throw new Error('Cannot divide by zero');
        left = left / right;
      } else {
        if (right === 0) throw new Error('Cannot divide by zero');
        left = left % right;
      }
    }
    return left;
  }

  function parseUnary() {
    if (peek()?.type === 'op' && (peek().value === '+' || peek().value === '-')) {
      const op = consume().value;
      const val = parseUnary();
      return op === '-' ? -val : val;
    }
    return parsePower();
  }

  function parsePower() {
    let base = parsePostfix();
    if (peek()?.type === 'op' && peek().value === '^') {
      consume();
      const exponent = parseUnary();
      const res = Math.pow(base, exponent);
      if (!Number.isFinite(res)) throw new Error('Result is undefined or out of range');
      return res;
    }
    return base;
  }

  function parsePostfix() {
    let val = parsePrimary();
    while (peek()?.type === 'postfix') {
      const op = consume().value;
      if (op === '%') val = val / 100;
      else if (op === '!') val = factorialNumber(val);
    }
    return val;
  }

  function parsePrimary() {
    const tok = peek();
    if (!tok) throw new Error('Unexpected end of expression');

    if (tok.type === 'number') {
      consume();
      return tok.value;
    }

    if (tok.type === 'func') {
      const fnName = consume().value;
      let arg;
      if (peek()?.type === 'lparen') {
        consume();
        arg = parseAddSub();
        if (consume()?.type !== 'rparen') throw new Error('Missing closing parenthesis');
      } else {
        arg = parseUnary();
      }
      return FUNCTIONS[fnName](arg, isDeg);
    }

    if (tok.type === 'lparen') {
      consume();
      const val = parseAddSub();
      if (consume()?.type !== 'rparen') throw new Error('Missing closing parenthesis');
      return val;
    }

    throw new Error(`Unexpected token: ${tok.value}`);
  }

  const result = parseAddSub();
  if (pos < tokens.length) {
    throw new Error(`Unexpected token: ${tokens[pos].value}`);
  }
  if (!Number.isFinite(result)) {
    throw new Error('Math error (result out of range)');
  }
  return cleanFloat(result, 12);
}
