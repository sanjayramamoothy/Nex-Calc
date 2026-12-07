/**
 * Configurable Indian Income Tax Rules (Illustrative / Educational Reference).
 * Rules are stored declaratively so slabs, standard deductions, and rebates
 * can be updated cleanly without touching calculation logic.
 *
 * DISCLAIMER: Tax laws change periodically. These rules are provided for
 * planning estimates only and do not constitute official tax or legal advice.
 */

export const TAX_YEARS = {
  'FY2025-26': {
    label: 'FY 2025-26 (AY 2026-27)',
    cessRate: 4,
    regimes: {
      new: {
        label: 'New Tax Regime (Default)',
        standardDeductionSalaried: 75000,
        allowChapterVIA: false,
        slabs: [
          { upTo: 400000, rate: 0 },
          { upTo: 800000, rate: 5 },
          { upTo: 1200000, rate: 10 },
          { upTo: 1600000, rate: 15 },
          { upTo: 2000000, rate: 20 },
          { upTo: 2400000, rate: 25 },
          { upTo: Infinity, rate: 30 },
        ],
        rebate87A: {
          maxTaxableIncome: 1200000,
          maxRebate: 60000,
          marginalRelief: true,
        },
        surchargeSlabs: [
          { above: 5000000, upTo: 10000000, rate: 10 },
          { above: 10000000, upTo: 20000000, rate: 15 },
          { above: 20000000, upTo: Infinity, rate: 25 },
        ],
      },
      old: {
        label: 'Old Tax Regime',
        standardDeductionSalaried: 50000,
        allowChapterVIA: true,
        slabsByAge: {
          below60: [
            { upTo: 250000, rate: 0 },
            { upTo: 500000, rate: 5 },
            { upTo: 1000000, rate: 20 },
            { upTo: Infinity, rate: 30 },
          ],
          senior60to80: [
            { upTo: 300000, rate: 0 },
            { upTo: 500000, rate: 5 },
            { upTo: 1000000, rate: 20 },
            { upTo: Infinity, rate: 30 },
          ],
          superSenior80Plus: [
            { upTo: 500000, rate: 0 },
            { upTo: 1000000, rate: 20 },
            { upTo: Infinity, rate: 30 },
          ],
        },
        rebate87A: {
          maxTaxableIncome: 500000,
          maxRebate: 12500,
          marginalRelief: false,
        },
        surchargeSlabs: [
          { above: 5000000, upTo: 10000000, rate: 10 },
          { above: 10000000, upTo: 20000000, rate: 15 },
          { above: 20000000, upTo: 50000000, rate: 25 },
          { above: 50000000, upTo: Infinity, rate: 37 },
        ],
      },
    },
  },
  'FY2024-25': {
    label: 'FY 2024-25 (AY 2025-26)',
    cessRate: 4,
    regimes: {
      new: {
        label: 'New Tax Regime',
        standardDeductionSalaried: 75000,
        allowChapterVIA: false,
        slabs: [
          { upTo: 300000, rate: 0 },
          { upTo: 700000, rate: 5 },
          { upTo: 1000000, rate: 10 },
          { upTo: 1200000, rate: 15 },
          { upTo: 1500000, rate: 20 },
          { upTo: Infinity, rate: 30 },
        ],
        rebate87A: {
          maxTaxableIncome: 700000,
          maxRebate: 25000,
          marginalRelief: true,
        },
        surchargeSlabs: [
          { above: 5000000, upTo: 10000000, rate: 10 },
          { above: 10000000, upTo: 20000000, rate: 15 },
          { above: 20000000, upTo: Infinity, rate: 25 },
        ],
      },
      old: {
        label: 'Old Tax Regime',
        standardDeductionSalaried: 50000,
        allowChapterVIA: true,
        slabsByAge: {
          below60: [
            { upTo: 250000, rate: 0 },
            { upTo: 500000, rate: 5 },
            { upTo: 1000000, rate: 20 },
            { upTo: Infinity, rate: 30 },
          ],
          senior60to80: [
            { upTo: 300000, rate: 0 },
            { upTo: 500000, rate: 5 },
            { upTo: 1000000, rate: 20 },
            { upTo: Infinity, rate: 30 },
          ],
          superSenior80Plus: [
            { upTo: 500000, rate: 0 },
            { upTo: 1000000, rate: 20 },
            { upTo: Infinity, rate: 30 },
          ],
        },
        rebate87A: {
          maxTaxableIncome: 500000,
          maxRebate: 12500,
          marginalRelief: false,
        },
        surchargeSlabs: [
          { above: 5000000, upTo: 10000000, rate: 10 },
          { above: 10000000, upTo: 20000000, rate: 15 },
          { above: 20000000, upTo: 50000000, rate: 25 },
          { above: 50000000, upTo: Infinity, rate: 37 },
        ],
      },
    },
  },
};
