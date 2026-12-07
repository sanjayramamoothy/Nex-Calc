export const CATEGORIES = [
  {
    id: 'basic',
    name: 'Basic Calculators',
    shortName: 'Basic',
    description: 'Everyday arithmetic, percentages, discounts, ratios, averages, fractions, and rounding.',
    icon: 'calculator',
  },
  {
    id: 'financial',
    name: 'Financial Calculators',
    shortName: 'Financial',
    description: 'Indian GST & Income Tax, Loan EMI, SIP, FD, RD, salary, interest, profit & currency.',
    icon: 'wallet',
  },
  {
    id: 'math',
    name: 'Math Calculators',
    shortName: 'Math',
    description: 'Scientific calculator, equation solvers, quadratic roots, LCM/HCF, primes, and combinatorics.',
    icon: 'sigma',
  },
  {
    id: 'health',
    name: 'Health Calculators',
    shortName: 'Health',
    description: 'BMI, BMR, daily calories, ideal weight, body fat, hydration, age, and date difference.',
    icon: 'heart',
  },
  {
    id: 'tech',
    name: 'Technology Calculators',
    shortName: 'Technology',
    description: 'Data storage, transfer speeds, binary/hex bases, IPv4 subnetting, and bandwidth.',
    icon: 'cpu',
  },
  {
    id: 'everyday',
    name: 'Everyday Calculators',
    shortName: 'Everyday',
    description: 'Time, date math, universal units, length, weight, temperature, speed, area, and volume.',
    icon: 'compass',
  },
];

export const CATEGORY_MAP = Object.fromEntries(CATEGORIES.map((c) => [c.id, c]));
