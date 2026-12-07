import { cleanFloat, parseNumber, assertPositive } from '../utils/math.js';
import { formatNumber } from '../utils/format.js';

function makeLinearConverter(unitsMap, unitLabel) {
  return function ({ value, fromUnit, toUnit }) {
    const val = parseNumber(value, unitLabel);
    if (!unitsMap[fromUnit] || !unitsMap[toUnit]) {
      throw new Error(`Unsupported ${unitLabel.toLowerCase()} unit.`);
    }
    const baseVal = val * unitsMap[fromUnit].factor;
    const result = cleanFloat(baseVal / unitsMap[toUnit].factor, 10);

    return {
      primaryLabel: `Converted (${unitsMap[toUnit].name})`,
      primaryValue: `${formatNumber(result, 8)} ${toUnit}`,
      rawResult: result,
      metrics: [
        { label: 'Input', value: `${formatNumber(val, 8)} ${fromUnit}` },
        { label: 'Conversion Ratio', value: `1 ${fromUnit} = ${cleanFloat(unitsMap[fromUnit].factor / unitsMap[toUnit].factor, 8)} ${toUnit}` },
      ],
      steps: [
        `Convert ${val} ${fromUnit} to base unit: ${cleanFloat(baseVal, 10)}`,
        `Convert base unit to ${toUnit}: ${formatNumber(result, 8)} ${toUnit}`,
      ],
    };
  };
}

export const LENGTH_UNITS = {
  mm: { name: 'Millimeter', factor: 0.001 },
  cm: { name: 'Centimeter', factor: 0.01 },
  m: { name: 'Meter', factor: 1 },
  km: { name: 'Kilometer', factor: 1000 },
  in: { name: 'Inch', factor: 0.0254 },
  ft: { name: 'Foot', factor: 0.3048 },
  yd: { name: 'Yard', factor: 0.9144 },
  mi: { name: 'Mile', factor: 1609.344 },
  nmi: { name: 'Nautical Mile', factor: 1852 },
};

export const WEIGHT_UNITS = {
  mg: { name: 'Milligram', factor: 0.000001 },
  g: { name: 'Gram', factor: 0.001 },
  kg: { name: 'Kilogram', factor: 1 },
  t: { name: 'Metric Ton', factor: 1000 },
  oz: { name: 'Ounce', factor: 0.028349523125 },
  lb: { name: 'Pound', factor: 0.45359237 },
  st: { name: 'Stone', factor: 6.35029318 },
};

export const SPEED_UNITS = {
  'm/s': { name: 'Meters / sec', factor: 1 },
  'km/h': { name: 'Kilometers / hour', factor: 1 / 3.6 },
  mph: { name: 'Miles / hour', factor: 0.44704 },
  kn: { name: 'Knots', factor: 0.5144444444 },
  'ft/s': { name: 'Feet / sec', factor: 0.3048 },
  mach: { name: 'Mach (Sea Level)', factor: 340.29 },
};

export const AREA_UNITS = {
  mm2: { name: 'Square Millimeter', factor: 1e-6 },
  cm2: { name: 'Square Centimeter', factor: 1e-4 },
  m2: { name: 'Square Meter', factor: 1 },
  km2: { name: 'Square Kilometer', factor: 1e6 },
  ha: { name: 'Hectare', factor: 10000 },
  acre: { name: 'Acre', factor: 4046.8564224 },
  sqft: { name: 'Square Foot', factor: 0.09290304 },
  sqyd: { name: 'Square Yard', factor: 0.83612736 },
  sqmi: { name: 'Square Mile', factor: 2589988.110336 },
  sqin: { name: 'Square Inch', factor: 0.00064516 },
};

export const VOLUME_UNITS = {
  ml: { name: 'Milliliter', factor: 0.001 },
  l: { name: 'Liter', factor: 1 },
  m3: { name: 'Cubic Meter', factor: 1000 },
  cm3: { name: 'Cubic Centimeter', factor: 0.001 },
  tsp: { name: 'Teaspoon (US)', factor: 0.00492892159375 },
  tbsp: { name: 'Tablespoon (US)', factor: 0.01478676478125 },
  floz: { name: 'Fluid Ounce (US)', factor: 0.0295735295625 },
  cup: { name: 'Cup (US)', factor: 0.2365882365 },
  pt: { name: 'Pint (US)', factor: 0.473176473 },
  qt: { name: 'Quart (US)', factor: 0.946352946 },
  gal: { name: 'Gallon (US)', factor: 3.785411784 },
};

export const UNIVERSAL_UNIT_GROUPS = {
  energy: {
    J: { name: 'Joule', factor: 1 },
    kJ: { name: 'Kilojoule', factor: 1000 },
    cal: { name: 'Calorie (th)', factor: 4.184 },
    kcal: { name: 'Kilocalorie', factor: 4184 },
    Wh: { name: 'Watt-hour', factor: 3600 },
    kWh: { name: 'Kilowatt-hour', factor: 3600000 },
  },
  pressure: {
    Pa: { name: 'Pascal', factor: 1 },
    kPa: { name: 'Kilopascal', factor: 1000 },
    bar: { name: 'Bar', factor: 100000 },
    psi: { name: 'PSI', factor: 6894.757293 },
    atm: { name: 'Atmosphere', factor: 101325 },
  },
  power: {
    W: { name: 'Watt', factor: 1 },
    kW: { name: 'Kilowatt', factor: 1000 },
    MW: { name: 'Megawatt', factor: 1000000 },
    hp: { name: 'Horsepower (Mech)', factor: 745.699872 },
  },
  angle: {
    deg: { name: 'Degree (°)', factor: Math.PI / 180 },
    rad: { name: 'Radian (rad)', factor: 1 },
    grad: { name: 'Gradian (gon)', factor: Math.PI / 200 },
  },
};

export const calcLength = makeLinearConverter(LENGTH_UNITS, 'Length');
export const calcWeight = makeLinearConverter(WEIGHT_UNITS, 'Weight');
export const calcSpeed = makeLinearConverter(SPEED_UNITS, 'Speed');
export const calcArea = makeLinearConverter(AREA_UNITS, 'Area');
export const calcVolume = makeLinearConverter(VOLUME_UNITS, 'Volume');

export function calcUnit({ category = 'energy', value, fromUnit, toUnit }) {
  const group = UNIVERSAL_UNIT_GROUPS[category];
  if (!group) throw new Error('Invalid unit category.');
  return makeLinearConverter(group, 'Value')({ value, fromUnit, toUnit });
}

export function calcTemperature({ value, fromUnit = 'C', toUnit = 'F' }) {
  const val = parseNumber(value, 'Temperature');

  let celsius;
  if (fromUnit === 'C') celsius = val;
  else if (fromUnit === 'F') celsius = ((val - 32) * 5) / 9;
  else if (fromUnit === 'K') celsius = val - 273.15;
  else if (fromUnit === 'R') celsius = ((val - 491.67) * 5) / 9;
  else throw new Error('Invalid source temperature unit.');

  if (celsius < -273.15 - 1e-9) {
    throw new Error('Temperature cannot be below absolute zero (-273.15 °C / 0 K).');
  }

  const f = cleanFloat((celsius * 9) / 5 + 32, 8);
  const k = cleanFloat(celsius + 273.15, 8);
  const r = cleanFloat(((celsius + 273.15) * 9) / 5, 8);
  const c = cleanFloat(celsius, 8);

  const outputs = { C: c, F: f, K: k, R: r };
  const result = outputs[toUnit];
  if (result === undefined) throw new Error('Invalid target temperature unit.');

  return {
    primaryLabel: `Converted Temperature (°${toUnit})`,
    primaryValue: `${formatNumber(result, 6)} ${toUnit === 'K' ? 'K' : `°${toUnit}`}`,
    rawResult: result,
    metrics: [
      { label: 'Celsius (°C)', value: `${formatNumber(c, 4)} °C` },
      { label: 'Fahrenheit (°F)', value: `${formatNumber(f, 4)} °F` },
      { label: 'Kelvin (K)', value: `${formatNumber(k, 4)} K` },
      { label: 'Rankine (°R)', value: `${formatNumber(r, 4)} °R` },
    ],
    steps: [
      `Convert input to Celsius: ${formatNumber(c, 4)} °C`,
      `Convert Celsius to ${toUnit}: ${formatNumber(result, 6)}`,
    ],
  };
}

export function calcTime({ hours1 = 0, minutes1 = 0, seconds1 = 0, op = 'add', hours2 = 0, minutes2 = 0, seconds2 = 0 }) {
  const h1 = parseNumber(hours1 || 0, 'Hours 1');
  const m1 = parseNumber(minutes1 || 0, 'Minutes 1');
  const s1 = parseNumber(seconds1 || 0, 'Seconds 1');
  const h2 = parseNumber(hours2 || 0, 'Hours 2');
  const m2 = parseNumber(minutes2 || 0, 'Minutes 2');
  const s2 = parseNumber(seconds2 || 0, 'Seconds 2');

  const totalSec1 = h1 * 3600 + m1 * 60 + s1;
  const totalSec2 = h2 * 3600 + m2 * 60 + s2;
  const netSeconds = op === 'subtract' ? totalSec1 - totalSec2 : totalSec1 + totalSec2;

  const isNeg = netSeconds < 0;
  const absSec = Math.abs(netSeconds);
  const days = Math.floor(absSec / 86400);
  const remAfterDays = absSec % 86400;
  const hrs = Math.floor(remAfterDays / 3600);
  const mins = Math.floor((remAfterDays % 3600) / 60);
  const secs = cleanFloat(remAfterDays % 60, 2);
  const sign = isNeg ? '-' : '';

  const totalHoursDec = cleanFloat(netSeconds / 3600, 4);
  const totalMinsDec = cleanFloat(netSeconds / 60, 2);

  return {
    primaryLabel: 'Resulting Duration',
    primaryValue: `${sign}${days > 0 ? `${days}d ` : ''}${String(hrs).padStart(2, '0')}h ${String(mins).padStart(2, '0')}m ${secs}s`,
    rawResult: netSeconds,
    metrics: [
      { label: 'Total Hours', value: `${formatNumber(totalHoursDec, 4)} hrs` },
      { label: 'Total Minutes', value: `${formatNumber(totalMinsDec, 2)} mins` },
      { label: 'Total Seconds', value: `${formatNumber(netSeconds)} sec` },
    ],
    steps: [
      `Duration 1 in seconds = ${formatNumber(totalSec1)} s`,
      `Duration 2 in seconds = ${formatNumber(totalSec2)} s`,
      `${op === 'subtract' ? 'Subtract' : 'Add'}: ${formatNumber(netSeconds)} s`,
    ],
  };
}

export function calcDate({ startDate, op = 'add', years = 0, months = 0, weeks = 0, days = 0 }) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(startDate ?? '').trim());
  if (!match) throw new Error('Start date must be in YYYY-MM-DD format.');
  const base = new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3])));

  const sign = op === 'subtract' ? -1 : 1;
  const y = Math.trunc(parseNumber(years || 0, 'Years')) * sign;
  const m = Math.trunc(parseNumber(months || 0, 'Months')) * sign;
  const w = Math.trunc(parseNumber(weeks || 0, 'Weeks')) * sign;
  const d = Math.trunc(parseNumber(days || 0, 'Days')) * sign;

  const target = new Date(base.getTime());
  target.setUTCFullYear(target.getUTCFullYear() + y);
  target.setUTCMonth(target.getUTCMonth() + m);
  target.setUTCDate(target.getUTCDate() + w * 7 + d);

  const iso = target.toISOString().slice(0, 10);
  const weekday = target.toLocaleDateString('en-US', { weekday: 'long', timeZone: 'UTC' });
  const dayDiff = Math.round((target - base) / 86400000);

  return {
    primaryLabel: 'Resulting Date',
    primaryValue: `${iso} (${weekday})`,
    rawResult: iso,
    metrics: [
      { label: 'Day of Week', value: weekday },
      { label: 'Net Day Shift', value: `${dayDiff >= 0 ? '+' : ''}${dayDiff} days` },
    ],
    steps: [
      `Starting from ${match[0]}`,
      `Applied ${op === 'subtract' ? '−' : '+'}(${Math.abs(y)}y, ${Math.abs(m)}m, ${Math.abs(w)}w, ${Math.abs(d)}d)`,
      `Resulting date: ${iso} (${weekday})`,
    ],
  };
}
