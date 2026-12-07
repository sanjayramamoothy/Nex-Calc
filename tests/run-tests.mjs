import assert from 'node:assert/strict';
import { evaluateExpression } from '../src/js/utils/parser.js';
import { roundTo, safeAdd, safeSub, safeMul } from '../src/js/utils/math.js';
import * as basic from '../src/js/calculators/basic.js';
import * as financial from '../src/js/calculators/financial.js';
import * as mathCalc from '../src/js/calculators/math.js';
import * as health from '../src/js/calculators/health.js';
import * as tech from '../src/js/calculators/tech.js';
import * as everyday from '../src/js/calculators/everyday.js';
import { CALCULATORS, CALCULATOR_MAP } from '../src/js/registry/calculators.js';
import { CATEGORIES } from '../src/js/registry/categories.js';

let passed = 0;
function test(name, fn) {
  fn();
  passed++;
}

// 1. Registry & Completeness Check
test('Registry has all 6 categories and 50 unique calculators with full metadata', () => {
  assert.equal(CATEGORIES.length, 6);
  assert.equal(CALCULATORS.length, 50);
  const ids = new Set(CALCULATORS.map((c) => c.id));
  assert.equal(ids.size, 50);

  for (const calc of CALCULATORS) {
    assert.ok(calc.name && calc.description && calc.formula && calc.example, `Missing docs on ${calc.id}`);
    assert.ok(Array.isArray(calc.faqs) && calc.faqs.length >= 1, `Missing FAQs on ${calc.id}`);
    assert.equal(typeof calc.calculate, 'function', `Missing calculate fn on ${calc.id}`);
    if (calc.type === 'form') {
      assert.ok(Array.isArray(calc.fields) && calc.fields.length >= 1, `Missing fields on ${calc.id}`);
    }
  }
});

// 2. Precision Math & Scientific Parser
test('Precision math avoids IEEE-754 drift', () => {
  assert.equal(safeAdd(0.1, 0.2), 0.3);
  assert.equal(safeSub(0.3, 0.1), 0.2);
  assert.equal(safeMul(19.99, 1.18), 23.5882);
  assert.equal(roundTo(1.005, 2), 1.01);
});

test('Scientific parser handles arithmetic, DEG/RAD trig, logs, factorials, implicit mult, errors', () => {
  assert.equal(evaluateExpression('0.1 + 0.2', 'DEG'), 0.3);
  assert.equal(evaluateExpression('2 + 3 * (4 - 1)^2', 'DEG'), 29);
  assert.equal(evaluateExpression('sin(30) + cos(60)', 'DEG'), 1);
  assert.equal(evaluateExpression('asin(0.5)', 'DEG'), 30);
  assert.equal(evaluateExpression('sin(pi/6)', 'RAD'), 0.5);
  assert.equal(evaluateExpression('log(1000) + ln(e)', 'DEG'), 4);
  assert.equal(evaluateExpression('5! + 200 * 10%', 'DEG'), 140);
  assert.equal(evaluateExpression('2pi / pi', 'RAD'), 2);
  assert.equal(evaluateExpression('(-5)^2', 'DEG'), 25);
  assert.throws(() => evaluateExpression('10 / 0', 'DEG'), /zero/);
  assert.throws(() => evaluateExpression('sqrt(-4)', 'DEG'), /negative/);
  assert.throws(() => evaluateExpression('tan(90)', 'DEG'), /Undefined/);
  assert.throws(() => evaluateExpression('(2 + 3', 'DEG'), /parenthesis/);
});

// 3. Basic Calculators (7)
test('Basic calculators all produce accurate results and validate edge cases', () => {
  assert.equal(basic.calcStandard({ expression: '45 * 2 + 10' }).rawResult, 100);
  assert.equal(basic.calcPercentage({ mode: 'of', a: 18, b: 2500 }).rawResult, 450);
  assert.equal(basic.calcPercentage({ mode: 'is_what_percent', a: 50, b: 200 }).rawResult, 25);
  assert.equal(basic.calcPercentage({ mode: 'what_total', a: 50, b: 25 }).rawResult, 200);
  assert.equal(basic.calcDiscount({ originalPrice: 1000, discountPercent: 20, taxPercent: 10 }).rawResult, 880);
  assert.equal(basic.calcRatio({ mode: 'simplify', a: 1920, b: 1080 }).rawResult, '16:9');
  assert.equal(basic.calcRatio({ mode: 'solve', a: 16, b: 9, c: 1920 }).rawResult, 1080);
  assert.equal(basic.calcAverage({ numbers: '10, 20, 30, 40' }).rawResult, 25);
  assert.equal(basic.calcFraction({ n1: 3, d1: 4, op: '+', n2: 5, d2: 6 }).rawResult, '19/12');
  assert.equal(basic.calcRounding({ value: 123.4567, decimals: 2, mode: 'nearest' }).rawResult, 123.46);
  assert.throws(() => basic.calcFraction({ n1: 1, d1: 0, op: '+', n2: 1, d2: 2 }), /zero/);
});

// 4. Financial Calculators (11)
test('Financial calculators including Indian GST, Tax, EMI, SIP, FD, RD, Currency', () => {
  const emi = financial.calcLoanEmi({ principal: 1000000, annualRate: 8.5, tenure: 10, tenureUnit: 'years' });
  assert.equal(emi.rawResult, 12398.57);
  assert.equal(financial.calcLoanEmi({ principal: 12000, annualRate: 0, tenure: 12, tenureUnit: 'months' }).rawResult, 1000);

  assert.equal(financial.calcSimpleInterest({ principal: 100000, annualRate: 7.5, time: 3, timeUnit: 'years' }).rawResult, 22500);
  assert.equal(financial.calcCompoundInterest({ principal: 100000, annualRate: 10, years: 2, frequency: 1 }).rawResult, 121000);

  // GST slabs 0%, 5%, 18%, 40% & inclusive
  assert.equal(financial.calcGstIndia({ amount: 1000, gstSlab: '0', mode: 'exclusive' }).rawResult, 1000);
  assert.equal(financial.calcGstIndia({ amount: 1000, gstSlab: '5', mode: 'exclusive' }).rawResult, 1050);
  assert.equal(financial.calcGstIndia({ amount: 10000, gstSlab: '18', mode: 'exclusive' }).rawResult, 11800);
  assert.equal(financial.calcGstIndia({ amount: 1000, gstSlab: '40', mode: 'exclusive' }).rawResult, 1400);
  assert.equal(financial.calcGstIndia({ amount: 11800, gstSlab: '18', mode: 'inclusive' }).rawResult, 10000);

  // India Income Tax FY2025-26 New Regime (salaried 12.75L -> taxable 12L -> 87A rebate makes tax 0)
  const taxZero = financial.calcIncomeTaxIndia({
    financialYear: 'FY2025-26',
    regime: 'new',
    salaried: 'yes',
    annualIncome: 1275000,
  });
  assert.equal(taxZero.rawResult, 0);

  const taxHigher = financial.calcIncomeTaxIndia({
    financialYear: 'FY2025-26',
    regime: 'new',
    salaried: 'yes',
    annualIncome: 2000000,
  });
  assert.ok(taxHigher.rawResult > 0);

  const taxOld = financial.calcIncomeTaxIndia({
    financialYear: 'FY2024-25',
    regime: 'old',
    ageGroup: 'below60',
    salaried: 'yes',
    annualIncome: 1000000,
    deductions80C: 150000,
    otherDeductions: 50000,
  });
  assert.ok(taxOld.rawResult > 0);

  assert.equal(financial.calcSalary({ annualCtc: 1200000, basicPercent: 40, pfMonthly: 1800, professionalTaxMonthly: 200, annualTax: 50000 }).rawResult, 92033.33);
  assert.equal(financial.calcSip({ monthlyInvestment: 10000, expectedReturn: 12, years: 15 }).rawResult, 5045760);
  assert.equal(financial.calcFd({ principal: 200000, annualRate: 7.1, tenure: 3, tenureUnit: 'years', compounding: 4 }).rawResult, 247015);
  assert.ok(financial.calcRd({ monthlyDeposit: 5000, annualRate: 6.8, months: 24 }).rawResult > 128000);
  assert.equal(financial.calcProfitLoss({ costPrice: 450, sellingPrice: 600, quantity: 10 }).rawResult, 1500);
  assert.equal(financial.calcCurrency({ amount: 100, from: 'USD', to: 'INR', customRate: '84.5' }).rawResult, 8450);
});

// 5. Math Calculators (8)
test('Math calculators compute equations, quadratics, LCM/HCF, primes, BigInt factorials/nCr/nPr', () => {
  assert.equal(mathCalc.calcScientific({ expression: 'sqrt(144) + 2^5', angleMode: 'DEG' }).rawResult, 44);
  assert.equal(mathCalc.calcEquationSolver({ type: 'linear1', a: 3, b: -7, c: 14 }).rawResult, 7);
  assert.equal(mathCalc.calcEquationSolver({ type: 'system2', a: 2, b: 1, c: 5, a2: 1, b2: -1, c2: 1 }).rawResult, '2, 1');
  assert.equal(mathCalc.calcQuadratic({ a: 1, b: -5, c: 6 }).rawResult, '3, 2');
  assert.equal(mathCalc.calcQuadratic({ a: 1, b: 0, c: 4 }).rawResult, '0 ± 2i');
  assert.equal(mathCalc.calcPercentageChange({ oldValue: 400, newValue: 520 }).rawResult, 30);
  assert.equal(mathCalc.calcLcmHcf({ numbers: '24, 36, 60' }).rawResult, 'LCM=360, HCF=12');
  assert.equal(mathCalc.calcPrimeChecker({ number: 997 }).rawResult, true);
  assert.equal(mathCalc.calcPrimeChecker({ number: 100 }).rawResult, false);
  assert.equal(mathCalc.calcFactorial({ n: 25 }).rawResult, '15511210043330985984000000');
  assert.equal(mathCalc.calcPermutationCombination({ n: 10, r: 3 }).rawResult, 'nCr=120, nPr=720');
  assert.throws(() => mathCalc.calcPermutationCombination({ n: 3, r: 5 }), /greater/);
});

// 6. Health Calculators (8)
test('Health calculators compute BMI, BMR, Calories, Ideal Weight, Body Fat, Water, Age, Date Diff', () => {
  assert.equal(health.calcBmi({ unit: 'metric', weight: 70, heightCm: 175 }).rawResult, 22.9);
  assert.equal(health.calcBmi({ unit: 'imperial', weight: 154.32358, heightFeet: 5, heightInches: 9 }).rawResult, 22.8);
  assert.equal(health.calcBmr({ gender: 'male', age: 28, weight: 72, heightCm: 176 }).rawResult, 1685);
  assert.equal(health.calcCalorie({ gender: 'male', age: 28, weight: 72, heightCm: 176, activity: '1.55', goal: 'maintain' }).rawResult, 2612);
  assert.equal(health.calcIdealWeight({ gender: 'male', heightCm: 175 }).rawResult, 70.5);
  assert.ok(health.calcBodyFat({ gender: 'male', weightKg: 75, heightCm: 178, neckCm: 38, waistCm: 84 }).rawResult > 10);
  assert.equal(health.calcWaterIntake({ weightKg: 70, exerciseMinutes: 45, climate: 'temperate' }).rawResult, 2.99);
  assert.equal(health.calcAge({ birthDate: '2000-01-01', targetDate: '2026-01-01' }).rawResult, 26);
  assert.equal(health.calcDateDifference({ startDate: '2026-01-01', endDate: '2026-01-31' }).rawResult, 30);
});

// 7. Technology Calculators (7)
test('Technology calculators compute storage, speeds, bases, IPv4 subnets, and bandwidth', () => {
  assert.equal(tech.calcDataStorage({ value: 2, fromUnit: 'GB', toUnit: 'MB', standard: 'binary' }).rawResult, 2048);
  assert.equal(tech.calcDataStorage({ value: 2, fromUnit: 'GB', toUnit: 'MB', standard: 'decimal' }).rawResult, 2000);
  assert.ok(tech.calcInternetSpeed({ fileSize: 1, fileUnit: 'GB', speed: 100, speedUnit: 'Mbps' }).rawResult > 80);
  assert.equal(tech.calcBinaryToDecimal({ binary: '11010110' }).rawResult, '214');
  assert.equal(tech.calcDecimalToBinary({ decimal: '255' }).rawResult, '11111111');
  assert.equal(tech.calcHexadecimal({ value: 'FF00A1', fromBase: '16' }).rawResult, '16711841');
  assert.equal(tech.calcIpSubnet({ ipAddress: '192.168.10.45', cidr: '24' }).rawResult, '192.168.10.0/24');
  assert.ok(tech.calcBandwidth({ monthlyVisitors: 50000, pageViewsPerVisit: 3.5, avgPageSizeKb: 1200, redundancyFactor: 1.5 }).rawResult > 290);
  assert.throws(() => tech.calcIpSubnet({ ipAddress: '999.1.1.1', cidr: '24' }), /valid IPv4/);
});

// 8. Everyday Calculators (9)
test('Everyday calculators compute time, dates, universal units, length, weight, temp, speed, area, volume', () => {
  assert.equal(everyday.calcTime({ hours1: 4, minutes1: 45, seconds1: 30, op: 'add', hours2: 2, minutes2: 35, seconds2: 45 }).rawResult, 26475);
  assert.equal(everyday.calcDate({ startDate: '2026-01-10', op: 'add', days: 20 }).rawResult, '2026-01-30');
  assert.equal(everyday.calcUnit({ category: 'energy', value: 1, fromUnit: 'kWh', toUnit: 'J' }).rawResult, 3600000);
  assert.equal(everyday.calcLength({ value: 1, fromUnit: 'mi', toUnit: 'm' }).rawResult, 1609.344);
  assert.equal(everyday.calcWeight({ value: 1, fromUnit: 'lb', toUnit: 'kg' }).rawResult, 0.45359237);
  assert.equal(everyday.calcTemperature({ value: 100, fromUnit: 'C', toUnit: 'F' }).rawResult, 212);
  assert.throws(() => everyday.calcTemperature({ value: -300, fromUnit: 'C', toUnit: 'K' }), /absolute zero/);
  assert.equal(everyday.calcSpeed({ value: 36, fromUnit: 'km/h', toUnit: 'm/s' }).rawResult, 10);
  assert.equal(everyday.calcArea({ value: 1, fromUnit: 'acre', toUnit: 'sqft' }).rawResult, 43560);
  assert.equal(everyday.calcVolume({ value: 1, fromUnit: 'gal', toUnit: 'l' }).rawResult, 3.785411784);
});

// 9. Smoke check every registered calculator's default/example inputs through CALCULATOR_MAP
test('All 50 registered calculators execute cleanly with their default/example inputs', () => {
  for (const calc of CALCULATORS) {
    if (calc.type === 'keypad') {
      const res = calc.calculate({ expression: '2+2', angleMode: 'DEG' });
      assert.equal(res.rawResult, 4);
    } else {
      const inputs = {};
      for (const f of calc.fields) inputs[f.name] = f.defaultValue;
      const res = calc.calculate(inputs);
      assert.ok(res && res.primaryValue !== undefined, `Failed default execution for ${calc.id}`);
    }
  }
  assert.ok(CALCULATOR_MAP['gst-india']);
});

console.log(`ALL ${passed} TEST SUITES PASSED (covering all ${CALCULATORS.length} calculators).`);
