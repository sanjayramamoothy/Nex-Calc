import {
  roundTo,
  cleanFloat,
  parseNumber,
  assertNonNegative,
  assertPositive,
} from '../utils/math.js';
import { formatINR, formatCurrency, formatNumber, formatPercent } from '../utils/format.js';
import { TAX_YEARS } from '../data/tax-rules.js';
import { getReferenceRatesMap } from '../data/currencies.js';

export function calcLoanEmi({ principal, annualRate, tenure, tenureUnit = 'months' }) {
  const P = assertPositive(parseNumber(principal, 'Loan amount'), 'Loan amount');
  const rateAnnual = assertNonNegative(parseNumber(annualRate, 'Interest rate'), 'Interest rate');
  const rawTenure = assertPositive(parseNumber(tenure, 'Loan tenure'), 'Loan tenure');
  const n = Math.round(tenureUnit === 'years' ? rawTenure * 12 : rawTenure);
  if (n <= 0 || n > 600) throw new Error('Loan tenure must be between 1 and 600 months.');

  const r = rateAnnual / 12 / 100;
  let emi;
  if (r === 0) {
    emi = P / n;
  } else {
    const factor = Math.pow(1 + r, n);
    emi = (P * r * factor) / (factor - 1);
  }

  const emiRounded = roundTo(emi, 2);
  const totalPayable = roundTo(emi * n, 2);
  const totalInterest = roundTo(totalPayable - P, 2);

  // Yearly amortization summary
  let balance = P;
  const rows = [];
  let yearInterest = 0;
  let yearPrincipal = 0;

  for (let m = 1; m <= n; m++) {
    const intPart = balance * r;
    const prinPart = emi - intPart;
    balance = Math.max(0, balance - prinPart);
    yearInterest += intPart;
    yearPrincipal += prinPart;

    if (m % 12 === 0 || m === n) {
      const yr = Math.ceil(m / 12);
      rows.push([
        `Year ${yr}`,
        formatINR(roundTo(yearPrincipal, 2)),
        formatINR(roundTo(yearInterest, 2)),
        formatINR(roundTo(balance, 2)),
      ]);
      yearInterest = 0;
      yearPrincipal = 0;
    }
  }

  return {
    primaryLabel: 'Monthly EMI',
    primaryValue: formatINR(emiRounded),
    rawResult: emiRounded,
    metrics: [
      { label: 'Principal Amount', value: formatINR(P) },
      { label: 'Total Interest', value: formatINR(totalInterest) },
      { label: 'Total Payment', value: formatINR(totalPayable) },
      { label: 'Interest Share', value: formatPercent((totalInterest / totalPayable) * 100, 2) },
    ],
    steps: [
      `Monthly interest rate r = ${rateAnnual}% ÷ 12 ÷ 100 = ${cleanFloat(r, 8)}`,
      `Total monthly installments n = ${n}`,
      `EMI = P × r × (1 + r)^n ÷ ((1 + r)^n − 1) = ${formatINR(emiRounded)}`,
      `Total payment = ${formatINR(emiRounded)} × ${n} = ${formatINR(totalPayable)}`,
    ],
    table: {
      headers: ['Period', 'Principal Paid', 'Interest Paid', 'Closing Balance'],
      rows,
    },
  };
}

export function calcSimpleInterest({ principal, annualRate, time, timeUnit = 'years' }) {
  const P = assertPositive(parseNumber(principal, 'Principal'), 'Principal');
  const R = assertNonNegative(parseNumber(annualRate, 'Interest rate'), 'Interest rate');
  const T_raw = assertPositive(parseNumber(time, 'Time period'), 'Time period');

  const divisor = timeUnit === 'months' ? 12 : timeUnit === 'days' ? 365 : 1;
  const T = T_raw / divisor;

  const interest = roundTo((P * R * T) / 100, 2);
  const totalAmount = roundTo(P + interest, 2);

  return {
    primaryLabel: 'Total Interest Earned',
    primaryValue: formatINR(interest),
    rawResult: interest,
    metrics: [
      { label: 'Principal', value: formatINR(P) },
      { label: 'Total Amount', value: formatINR(totalAmount) },
      { label: 'Time in Years', value: formatNumber(cleanFloat(T, 4), 4) },
    ],
    steps: [
      `Convert time to years: ${T_raw} ${timeUnit} = ${cleanFloat(T, 6)} years`,
      `SI = (P × R × T) ÷ 100 = (${P} × ${R} × ${cleanFloat(T, 6)}) ÷ 100 = ${formatINR(interest)}`,
      `Total Amount = ${formatINR(P)} + ${formatINR(interest)} = ${formatINR(totalAmount)}`,
    ],
  };
}

export function calcCompoundInterest({ principal, annualRate, years, frequency = 4 }) {
  const P = assertPositive(parseNumber(principal, 'Principal'), 'Principal');
  const r = assertNonNegative(parseNumber(annualRate, 'Annual interest rate'), 'Annual interest rate') / 100;
  const t = assertPositive(parseNumber(years, 'Time in years'), 'Time in years');
  const n = assertPositive(parseNumber(frequency, 'Compounding frequency'), 'Compounding frequency');

  const amount = roundTo(P * Math.pow(1 + r / n, n * t), 2);
  const interest = roundTo(amount - P, 2);
  const effectiveAnnualRate = roundTo((Math.pow(1 + r / n, n) - 1) * 100, 3);

  return {
    primaryLabel: 'Maturity Amount',
    primaryValue: formatINR(amount),
    rawResult: amount,
    metrics: [
      { label: 'Principal', value: formatINR(P) },
      { label: 'Compound Interest', value: formatINR(interest) },
      { label: 'Effective Annual Yield', value: formatPercent(effectiveAnnualRate, 3) },
    ],
    steps: [
      `Compounding periods per year (n) = ${n}`,
      `A = P × (1 + r/n)^(n×t) = ${P} × (1 + ${cleanFloat(r, 6)}/${n})^(${n}×${t})`,
      `Maturity Amount = ${formatINR(amount)}`,
      `Interest Earned = ${formatINR(amount)} − ${formatINR(P)} = ${formatINR(interest)}`,
    ],
  };
}

export function calcGstIndia({ amount, gstSlab = '18', customRate = 18, mode = 'exclusive', supplyType = 'intra' }) {
  const amt = assertNonNegative(parseNumber(amount, 'Amount'), 'Amount');
  const rate = gstSlab === 'custom'
    ? assertNonNegative(parseNumber(customRate, 'Custom GST rate'), 'Custom GST rate')
    : assertNonNegative(parseNumber(gstSlab, 'GST slab'), 'GST slab');

  if (rate > 100) throw new Error('GST rate cannot exceed 100%.');

  let baseAmount;
  let gstAmount;
  let totalAmount;

  if (mode === 'exclusive') {
    baseAmount = roundTo(amt, 2);
    gstAmount = roundTo((baseAmount * rate) / 100, 2);
    totalAmount = roundTo(baseAmount + gstAmount, 2);
  } else {
    totalAmount = roundTo(amt, 2);
    baseAmount = roundTo((totalAmount * 100) / (100 + rate), 2);
    gstAmount = roundTo(totalAmount - baseAmount, 2);
  }

  const halfGst = roundTo(gstAmount / 2, 2);
  const taxBreakdown =
    supplyType === 'inter'
      ? [{ label: `IGST (${rate}%)`, value: formatINR(gstAmount) }]
      : [
          { label: `CGST (${cleanFloat(rate / 2, 4)}%)`, value: formatINR(halfGst) },
          { label: `SGST (${cleanFloat(rate / 2, 4)}%)`, value: formatINR(roundTo(gstAmount - halfGst, 2)) },
        ];

  return {
    primaryLabel: mode === 'exclusive' ? 'Total Amount (Incl. GST)' : 'Net Base Amount (Excl. GST)',
    primaryValue: formatINR(mode === 'exclusive' ? totalAmount : baseAmount),
    rawResult: mode === 'exclusive' ? totalAmount : baseAmount,
    metrics: [
      { label: 'Base Price', value: formatINR(baseAmount) },
      { label: `Total GST (${rate}%)`, value: formatINR(gstAmount) },
      { label: 'Gross Price', value: formatINR(totalAmount) },
      ...taxBreakdown,
    ],
    steps:
      mode === 'exclusive'
        ? [
            `GST Amount = ${formatINR(baseAmount)} × ${rate}% = ${formatINR(gstAmount)}`,
            `Gross Total = ${formatINR(baseAmount)} + ${formatINR(gstAmount)} = ${formatINR(totalAmount)}`,
          ]
        : [
            `Base Price = ${formatINR(totalAmount)} × 100 ÷ (100 + ${rate}) = ${formatINR(baseAmount)}`,
            `GST Component = ${formatINR(totalAmount)} − ${formatINR(baseAmount)} = ${formatINR(gstAmount)}`,
          ],
  };
}

export function calcIncomeTaxIndia({
  financialYear = 'FY2025-26',
  regime = 'new',
  ageGroup = 'below60',
  salaried = 'yes',
  annualIncome,
  deductions80C = 0,
  otherDeductions = 0,
}) {
  const yearConfig = TAX_YEARS[financialYear];
  if (!yearConfig) throw new Error('Unsupported financial year selected.');
  const regimeConfig = yearConfig.regimes[regime];
  if (!regimeConfig) throw new Error('Unsupported tax regime selected.');

  const gross = assertNonNegative(parseNumber(annualIncome, 'Gross annual income'), 'Gross annual income');
  const d80c = Math.min(150000, assertNonNegative(parseNumber(deductions80C || 0, '80C deductions'), '80C deductions'));
  const dOther = assertNonNegative(parseNumber(otherDeductions || 0, 'Other deductions'), 'Other deductions');

  const stdDeduction = salaried === 'yes' ? regimeConfig.standardDeductionSalaried : 0;
  const chapterVIA = regimeConfig.allowChapterVIA ? d80c + dOther : 0;
  const totalDeductions = Math.min(gross, stdDeduction + chapterVIA);
  const taxableIncome = Math.max(0, roundTo(gross - totalDeductions, 0));

  const slabs = regimeConfig.slabs || regimeConfig.slabsByAge[ageGroup] || regimeConfig.slabsByAge.below60;
  let prevLimit = 0;
  let baseTax = 0;
  const rows = [];

  for (const slab of slabs) {
    if (taxableIncome <= prevLimit) break;
    const upper = Math.min(taxableIncome, slab.upTo);
    const taxableInSlab = Math.max(0, upper - prevLimit);
    const slabTax = roundTo((taxableInSlab * slab.rate) / 100, 2);
    baseTax += slabTax;

    rows.push([
      slab.upTo === Infinity ? `Above ${formatINR(prevLimit, 0)}` : `${formatINR(prevLimit, 0)} – ${formatINR(slab.upTo, 0)}`,
      `${slab.rate}%`,
      formatINR(taxableInSlab, 0),
      formatINR(slabTax),
    ]);
    prevLimit = slab.upTo;
  }

  baseTax = roundTo(baseTax, 2);

  // Section 87A Rebate & Marginal Relief
  let rebate = 0;
  const { maxTaxableIncome, maxRebate, marginalRelief } = regimeConfig.rebate87A;
  if (taxableIncome <= maxTaxableIncome) {
    rebate = Math.min(baseTax, maxRebate);
  } else if (marginalRelief) {
    const excessIncome = taxableIncome - maxTaxableIncome;
    if (baseTax > excessIncome) {
      rebate = roundTo(baseTax - excessIncome, 2);
    }
  }

  const taxAfterRebate = Math.max(0, roundTo(baseTax - rebate, 2));

  // Surcharge
  let surchargeRate = 0;
  for (const tier of regimeConfig.surchargeSlabs) {
    if (taxableIncome > tier.above && taxableIncome <= tier.upTo) {
      surchargeRate = tier.rate;
      break;
    }
  }
  const surcharge = roundTo((taxAfterRebate * surchargeRate) / 100, 2);
  const cess = roundTo(((taxAfterRebate + surcharge) * yearConfig.cessRate) / 100, 2);
  const totalTax = roundTo(taxAfterRebate + surcharge + cess, 2);
  const netIncome = roundTo(gross - totalTax, 2);
  const effectiveRate = gross > 0 ? roundTo((totalTax / gross) * 100, 2) : 0;

  return {
    primaryLabel: `Estimated Total Tax (${yearConfig.label})`,
    primaryValue: formatINR(totalTax),
    rawResult: totalTax,
    metrics: [
      { label: 'Taxable Income', value: formatINR(taxableIncome, 0) },
      { label: 'Total Deductions', value: formatINR(totalDeductions, 0) },
      { label: 'Slab Tax (Before 87A)', value: formatINR(baseTax) },
      { label: 'Sec 87A Rebate / Relief', value: formatINR(rebate) },
      { label: `Cess (${yearConfig.cessRate}%) + Surcharge`, value: formatINR(roundTo(cess + surcharge, 2)) },
      { label: 'Post-Tax Annual Income', value: formatINR(netIncome) },
      { label: 'Effective Tax Rate', value: formatPercent(effectiveRate, 2) },
    ],
    steps: [
      `Selected Rules: ${yearConfig.label} — ${regimeConfig.label}`,
      `Gross Income (${formatINR(gross, 0)}) − Deductions (${formatINR(totalDeductions, 0)}) = Taxable Income ${formatINR(taxableIncome, 0)}`,
      `Slab-wise Tax = ${formatINR(baseTax)}; Section 87A Rebate/Relief = ${formatINR(rebate)}`,
      `Tax after rebate (${formatINR(taxAfterRebate)}) + Surcharge (${formatINR(surcharge)}) + ${yearConfig.cessRate}% Cess (${formatINR(cess)}) = ${formatINR(totalTax)}`,
    ],
    table: {
      headers: ['Income Slab', 'Rate', 'Taxable Amount', 'Tax'],
      rows: rows.length ? rows : [['0 – 4,00,000', '0%', formatINR(0, 0), formatINR(0)]],
    },
    note: 'Disclaimer: Calculations use configurable illustrative tax rules in tax-rules.js for planning estimates only. Consult a qualified Chartered Accountant or official Income Tax portal for filing.',
  };
}

export function calcSalary({
  annualCtc,
  basicPercent = 40,
  pfMonthly = 1800,
  professionalTaxMonthly = 200,
  annualTax = 0,
}) {
  const ctc = assertPositive(parseNumber(annualCtc, 'Annual CTC'), 'Annual CTC');
  const basicPct = assertNonNegative(parseNumber(basicPercent, 'Basic % of CTC'), 'Basic % of CTC');
  if (basicPct > 80) throw new Error('Basic % of CTC should not exceed 80%.');

  const empPfM = assertNonNegative(parseNumber(pfMonthly, 'Monthly Employee PF'), 'Monthly Employee PF');
  const profTaxM = assertNonNegative(parseNumber(professionalTaxMonthly, 'Monthly Professional Tax'), 'Monthly Professional Tax');
  const taxAnnual = assertNonNegative(parseNumber(annualTax || 0, 'Estimated Annual Income Tax'), 'Estimated Annual Income Tax');

  const employerPfAnnual = roundTo(empPfM * 12, 2);
  const grossAnnual = roundTo(Math.max(0, ctc - employerPfAnnual), 2);
  const basicAnnual = roundTo((ctc * basicPct) / 100, 2);
  const hraAnnual = roundTo(basicAnnual * 0.4, 2);
  const specialAllowanceAnnual = roundTo(Math.max(0, grossAnnual - basicAnnual - hraAnnual), 2);

  const employeeDeductionsAnnual = roundTo(empPfM * 12 + profTaxM * 12 + taxAnnual, 2);
  const netAnnual = roundTo(Math.max(0, grossAnnual - employeeDeductionsAnnual), 2);
  const netMonthly = roundTo(netAnnual / 12, 2);

  return {
    primaryLabel: 'Estimated Monthly In-Hand Salary',
    primaryValue: formatINR(netMonthly),
    rawResult: netMonthly,
    metrics: [
      { label: 'Annual In-Hand', value: formatINR(netAnnual) },
      { label: 'Gross Salary (Annual)', value: formatINR(grossAnnual) },
      { label: 'Monthly Gross', value: formatINR(roundTo(grossAnnual / 12, 2)) },
      { label: 'Annual Deductions', value: formatINR(roundTo(employerPfAnnual + employeeDeductionsAnnual, 2)) },
    ],
    steps: [
      `Gross Salary = CTC (${formatINR(ctc)}) − Employer PF (${formatINR(employerPfAnnual)}) = ${formatINR(grossAnnual)}`,
      `Employee Deductions = PF (${formatINR(empPfM * 12)}) + Prof. Tax (${formatINR(profTaxM * 12)}) + Income Tax (${formatINR(taxAnnual)})`,
      `Net Annual In-Hand = ${formatINR(netAnnual)} (${formatINR(netMonthly)} / month)`,
    ],
    table: {
      headers: ['Component', 'Monthly', 'Annual'],
      rows: [
        ['Basic Pay', formatINR(roundTo(basicAnnual / 12, 2)), formatINR(basicAnnual)],
        ['HRA (40% of Basic)', formatINR(roundTo(hraAnnual / 12, 2)), formatINR(hraAnnual)],
        ['Special Allowance', formatINR(roundTo(specialAllowanceAnnual / 12, 2)), formatINR(specialAllowanceAnnual)],
        ['Employee PF + PT + Tax', formatINR(roundTo(employeeDeductionsAnnual / 12, 2)), formatINR(employeeDeductionsAnnual)],
        ['Net In-Hand Salary', formatINR(netMonthly), formatINR(netAnnual)],
      ],
    },
  };
}

export function calcSip({ monthlyInvestment, expectedReturn, years }) {
  const P = assertPositive(parseNumber(monthlyInvestment, 'Monthly investment'), 'Monthly investment');
  const annualRate = assertNonNegative(parseNumber(expectedReturn, 'Expected annual return'), 'Expected annual return');
  const yrs = assertPositive(parseNumber(years, 'Investment duration (years)'), 'Investment duration');

  const n = Math.round(yrs * 12);
  if (n <= 0 || n > 720) throw new Error('Duration must be between 1 month and 60 years.');

  const i = annualRate / 12 / 100;
  const totalInvested = roundTo(P * n, 2);
  const futureValue = i === 0 ? totalInvested : roundTo(P * ((Math.pow(1 + i, n) - 1) / i) * (1 + i), 2);
  const estReturns = roundTo(futureValue - totalInvested, 2);

  return {
    primaryLabel: 'Projected Maturity Value',
    primaryValue: formatINR(futureValue),
    rawResult: futureValue,
    metrics: [
      { label: 'Total Invested', value: formatINR(totalInvested) },
      { label: 'Estimated Wealth Gain', value: formatINR(estReturns) },
      { label: 'Total Installments', value: `${n} months` },
      { label: 'Wealth Multiplier', value: `${roundTo(futureValue / totalInvested, 2)}x` },
    ],
    steps: [
      `Monthly rate i = ${annualRate}% ÷ 12 ÷ 100 = ${cleanFloat(i, 8)}`,
      `Total months n = ${yrs} × 12 = ${n}`,
      `FV = P × [((1 + i)^n − 1) ÷ i] × (1 + i) = ${formatINR(futureValue)}`,
      `Estimated Gain = ${formatINR(futureValue)} − ${formatINR(totalInvested)} = ${formatINR(estReturns)}`,
    ],
  };
}

export function calcFd({ principal, annualRate, tenure, tenureUnit = 'years', compounding = 4 }) {
  const P = assertPositive(parseNumber(principal, 'Deposit amount'), 'Deposit amount');
  const r = assertNonNegative(parseNumber(annualRate, 'Annual interest rate'), 'Annual interest rate') / 100;
  const rawT = assertPositive(parseNumber(tenure, 'Tenure'), 'Tenure');
  const n = assertPositive(parseNumber(compounding, 'Compounding frequency'), 'Compounding frequency');

  const years = tenureUnit === 'months' ? rawT / 12 : tenureUnit === 'days' ? rawT / 365 : rawT;
  const maturity = roundTo(P * Math.pow(1 + r / n, n * years), 2);
  const interest = roundTo(maturity - P, 2);

  return {
    primaryLabel: 'FD Maturity Value',
    primaryValue: formatINR(maturity),
    rawResult: maturity,
    metrics: [
      { label: 'Deposited Principal', value: formatINR(P) },
      { label: 'Interest Earned', value: formatINR(interest) },
      { label: 'Tenure (Years)', value: formatNumber(cleanFloat(years, 4), 4) },
    ],
    steps: [
      `Compounding periods per year n = ${n}`,
      `Maturity = ${P} × (1 + ${cleanFloat(r, 6)}/${n})^(${n} × ${cleanFloat(years, 4)}) = ${formatINR(maturity)}`,
      `Interest = ${formatINR(maturity)} − ${formatINR(P)} = ${formatINR(interest)}`,
    ],
  };
}

export function calcRd({ monthlyDeposit, annualRate, months }) {
  const P = assertPositive(parseNumber(monthlyDeposit, 'Monthly deposit'), 'Monthly deposit');
  const r = assertNonNegative(parseNumber(annualRate, 'Annual interest rate'), 'Annual interest rate') / 100;
  const n = Math.round(assertPositive(parseNumber(months, 'Tenure in months'), 'Tenure in months'));
  if (n > 600) throw new Error('Tenure cannot exceed 600 months.');

  // Indian bank standard quarterly compounding for Recurring Deposits
  let maturityExact = 0;
  const qRate = r / 4;
  for (let k = 1; k <= n; k++) {
    maturityExact += P * Math.pow(1 + qRate, k / 3);
  }

  const maturity = roundTo(maturityExact, 2);
  const totalDeposited = roundTo(P * n, 2);
  const interest = roundTo(maturity - totalDeposited, 2);

  return {
    primaryLabel: 'RD Maturity Value',
    primaryValue: formatINR(maturity),
    rawResult: maturity,
    metrics: [
      { label: 'Total Deposited', value: formatINR(totalDeposited) },
      { label: 'Interest Earned', value: formatINR(interest) },
      { label: 'Duration', value: `${n} months` },
    ],
    steps: [
      `Each monthly installment of ${formatINR(P)} compounds quarterly at ${cleanFloat((r / 4) * 100, 4)}% per quarter`,
      `Total Deposited = ${formatINR(P)} × ${n} = ${formatINR(totalDeposited)}`,
      `Maturity Value = ${formatINR(maturity)} (Interest: ${formatINR(interest)})`,
    ],
  };
}

export function calcProfitLoss({ costPrice, sellingPrice, quantity = 1 }) {
  const cp = assertPositive(parseNumber(costPrice, 'Cost price'), 'Cost price');
  const sp = assertNonNegative(parseNumber(sellingPrice, 'Selling price'), 'Selling price');
  const qty = assertPositive(parseNumber(quantity || 1, 'Quantity'), 'Quantity');

  const totalCost = roundTo(cp * qty, 2);
  const totalRev = roundTo(sp * qty, 2);
  const diff = roundTo(totalRev - totalCost, 2);
  const isProfit = diff >= 0;
  const pct = roundTo((Math.abs(diff) / totalCost) * 100, 2);
  const marginPct = totalRev > 0 ? roundTo((diff / totalRev) * 100, 2) : 0;

  return {
    primaryLabel: isProfit ? 'Net Profit' : 'Net Loss',
    primaryValue: formatINR(Math.abs(diff)),
    rawResult: diff,
    metrics: [
      { label: isProfit ? 'Profit % (Markup)' : 'Loss %', value: formatPercent(pct, 2) },
      { label: 'Gross Margin %', value: formatPercent(marginPct, 2) },
      { label: 'Total Cost', value: formatINR(totalCost) },
      { label: 'Total Revenue', value: formatINR(totalRev) },
    ],
    steps: [
      `Total Cost = ${cp} × ${qty} = ${formatINR(totalCost)}`,
      `Total Revenue = ${sp} × ${qty} = ${formatINR(totalRev)}`,
      `${isProfit ? 'Profit' : 'Loss'} = |${formatINR(totalRev)} − ${formatINR(totalCost)}| = ${formatINR(Math.abs(diff))} (${formatPercent(pct, 2)})`,
    ],
  };
}

export function calcCurrency({ amount, from, to, customRate = '', ratesMap = getReferenceRatesMap(), rateSource = 'Reference offline rates' }) {
  const amt = assertNonNegative(parseNumber(amount, 'Amount'), 'Amount');
  if (from === to) {
    return {
      primaryLabel: `Converted (${to})`,
      primaryValue: formatCurrency(amt, to, 2),
      rawResult: amt,
      metrics: [
        { label: 'Exchange Rate', value: `1 ${from} = 1 ${to}` },
        { label: 'Rate Source', value: rateSource },
      ],
      steps: [`Same source and target currency (${from}): ${formatCurrency(amt, to, 2)}`],
    };
  }

  let effectiveRate;
  let sourceLabel = rateSource;
  if (String(customRate).trim() !== '') {
    effectiveRate = assertPositive(parseNumber(customRate, 'Custom rate'), 'Custom rate');
    sourceLabel = 'Custom user rate';
  } else {
    const rFrom = ratesMap[from];
    const rTo = ratesMap[to];
    if (!rFrom || !rTo) throw new Error(`Exchange rate unavailable for ${from} → ${to}.`);
    effectiveRate = rTo / rFrom;
  }

  const converted = roundTo(amt * effectiveRate, 4);

  return {
    primaryLabel: `Converted Amount (${to})`,
    primaryValue: formatCurrency(converted, to, 2),
    rawResult: converted,
    metrics: [
      { label: 'Exchange Rate', value: `1 ${from} = ${cleanFloat(effectiveRate, 6)} ${to}` },
      { label: 'Inverse Rate', value: `1 ${to} = ${cleanFloat(1 / effectiveRate, 6)} ${from}` },
      { label: 'Rate Source', value: sourceLabel },
    ],
    steps: [
      `Exchange rate used: 1 ${from} = ${cleanFloat(effectiveRate, 6)} ${to} (${sourceLabel})`,
      `${amt} ${from} × ${cleanFloat(effectiveRate, 6)} = ${formatCurrency(converted, to, 2)}`,
    ],
  };
}
