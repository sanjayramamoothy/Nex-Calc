import { roundTo, cleanFloat, parseNumber, assertPositive } from '../utils/math.js';
import { formatNumber, formatPercent } from '../utils/format.js';

function toMetricWeightHeight({ unit = 'metric', weight, heightCm, heightFeet = 0, heightInches = 0 }) {
  if (unit === 'imperial') {
    const lbs = assertPositive(parseNumber(weight, 'Weight (lbs)'), 'Weight');
    const ft = parseNumber(heightFeet || 0, 'Feet');
    const inches = parseNumber(heightInches || 0, 'Inches');
    const totalInches = ft * 12 + inches;
    assertPositive(totalInches, 'Height');
    return {
      weightKg: lbs * 0.45359237,
      heightCm: totalInches * 2.54,
    };
  }
  return {
    weightKg: assertPositive(parseNumber(weight, 'Weight (kg)'), 'Weight'),
    heightCm: assertPositive(parseNumber(heightCm, 'Height (cm)'), 'Height'),
  };
}

function parseUtcDate(str, label = 'Date') {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(str ?? '').trim());
  if (!match) throw new Error(`${label} must be in YYYY-MM-DD format.`);
  const y = Number(match[1]);
  const m = Number(match[2]);
  const d = Number(match[3]);
  const dt = new Date(Date.UTC(y, m - 1, d));
  if (dt.getUTCFullYear() !== y || dt.getUTCMonth() !== m - 1 || dt.getUTCDate() !== d) {
    throw new Error(`${label} is not a valid calendar date.`);
  }
  return dt;
}

function diffYMD(startDt, endDt) {
  let years = endDt.getUTCFullYear() - startDt.getUTCFullYear();
  let months = endDt.getUTCMonth() - startDt.getUTCMonth();
  let days = endDt.getUTCDate() - startDt.getUTCDate();

  if (days < 0) {
    const prevMonthLastDay = new Date(Date.UTC(endDt.getUTCFullYear(), endDt.getUTCMonth(), 0)).getUTCDate();
    days += prevMonthLastDay;
    months -= 1;
  }
  if (months < 0) {
    months += 12;
    years -= 1;
  }
  return { years, months, days };
}

export function calcBmi(input) {
  const { weightKg, heightCm } = toMetricWeightHeight(input);
  const heightM = heightCm / 100;
  const bmi = roundTo(weightKg / (heightM * heightM), 1);

  let category = 'Normal weight';
  if (bmi < 18.5) category = 'Underweight';
  else if (bmi < 25) category = 'Normal weight';
  else if (bmi < 30) category = 'Overweight';
  else category = 'Obese';

  const minHealthy = roundTo(18.5 * heightM * heightM, 1);
  const maxHealthy = roundTo(24.9 * heightM * heightM, 1);

  return {
    primaryLabel: 'Body Mass Index (BMI)',
    primaryValue: `${bmi} kg/m²`,
    rawResult: bmi,
    metrics: [
      { label: 'Category', value: category },
      { label: 'Healthy Weight Range', value: `${minHealthy} – ${maxHealthy} kg` },
      { label: 'BMI Prime', value: String(roundTo(bmi / 25, 2)) },
    ],
    steps: [
      `Height in meters = ${roundTo(heightCm, 2)} cm ÷ 100 = ${roundTo(heightM, 4)} m`,
      `BMI = ${roundTo(weightKg, 2)} kg ÷ (${roundTo(heightM, 4)} m)² = ${bmi} kg/m²`,
      `Classification: ${category}`,
    ],
  };
}

export function calcBmr({ gender = 'male', age, weight, heightCm, unit = 'metric', heightFeet, heightInches }) {
  const ageNum = assertPositive(parseNumber(age, 'Age'), 'Age');
  if (ageNum > 120) throw new Error('Age must be 120 or under.');
  const { weightKg, heightCm: cm } = toMetricWeightHeight({ unit, weight, heightCm, heightFeet, heightInches });

  // Mifflin-St Jeor Equation
  const base = 10 * weightKg + 6.25 * cm - 5 * ageNum;
  const mifflin = Math.round(gender === 'female' ? base - 161 : base + 5);

  // Revised Harris-Benedict Equation
  const harris = Math.round(
    gender === 'female'
      ? 447.593 + 9.247 * weightKg + 3.098 * cm - 4.33 * ageNum
      : 88.362 + 13.397 * weightKg + 4.799 * cm - 5.677 * ageNum
  );

  return {
    primaryLabel: 'Basal Metabolic Rate (Mifflin-St Jeor)',
    primaryValue: `${formatNumber(mifflin)} kcal/day`,
    rawResult: mifflin,
    metrics: [
      { label: 'Harris-Benedict BMR', value: `${formatNumber(harris)} kcal/day` },
      { label: 'Sedentary TDEE (×1.2)', value: `${formatNumber(Math.round(mifflin * 1.2))} kcal/day` },
    ],
    steps: [
      `Mifflin-St Jeor: 10×weight(${roundTo(weightKg, 1)}) + 6.25×height(${roundTo(cm, 1)}) − 5×age(${ageNum}) ${gender === 'female' ? '− 161' : '+ 5'}`,
      `Result = ${mifflin} kcal/day`,
    ],
  };
}

export function calcCalorie({ gender = 'male', age, weight, heightCm, activity = '1.55', goal = 'maintain', unit = 'metric', heightFeet, heightInches }) {
  const bmrRes = calcBmr({ gender, age, weight, heightCm, unit, heightFeet, heightInches });
  const bmr = bmrRes.rawResult;
  const mult = assertPositive(parseNumber(activity, 'Activity multiplier'), 'Activity multiplier');
  const tdee = Math.round(bmr * mult);

  const offsets = {
    lose_mild: -250,
    lose: -500,
    maintain: 0,
    gain_mild: 250,
    gain: 500,
  };
  const offset = offsets[goal] ?? 0;
  const targetCalories = Math.max(1200, tdee + offset);

  return {
    primaryLabel: 'Daily Calorie Target',
    primaryValue: `${formatNumber(targetCalories)} kcal/day`,
    rawResult: targetCalories,
    metrics: [
      { label: 'Maintenance (TDEE)', value: `${formatNumber(tdee)} kcal/day` },
      { label: 'Basal Metabolic Rate (BMR)', value: `${formatNumber(bmr)} kcal/day` },
      { label: 'Mild Weight Loss', value: `${formatNumber(Math.max(1200, tdee - 250))} kcal/day` },
      { label: 'Weight Loss (~0.5 kg/wk)', value: `${formatNumber(Math.max(1200, tdee - 500))} kcal/day` },
    ],
    steps: [
      `Calculate BMR = ${bmr} kcal/day`,
      `Multiply by activity factor (${mult}) → TDEE = ${tdee} kcal/day`,
      `Apply goal adjustment (${offset >= 0 ? `+${offset}` : offset} kcal) = ${targetCalories} kcal/day`,
    ],
  };
}

export function calcIdealWeight({ gender = 'male', heightCm }) {
  const cm = assertPositive(parseNumber(heightCm, 'Height (cm)'), 'Height');
  if (cm < 120 || cm > 240) throw new Error('Enter height between 120 cm and 240 cm.');

  const inchesOver5Ft = Math.max(0, cm / 2.54 - 60);
  const devine = roundTo((gender === 'female' ? 45.5 : 50) + 2.3 * inchesOver5Ft, 1);
  const robinson = roundTo((gender === 'female' ? 49 : 52) + (gender === 'female' ? 1.7 : 1.9) * inchesOver5Ft, 1);
  const miller = roundTo((gender === 'female' ? 53.1 : 56.2) + (gender === 'female' ? 1.36 : 1.41) * inchesOver5Ft, 1);
  const hamwi = roundTo((gender === 'female' ? 45.5 : 48) + (gender === 'female' ? 2.2 : 2.7) * inchesOver5Ft, 1);

  const heightM = cm / 100;
  const bmiLow = roundTo(18.5 * heightM * heightM, 1);
  const bmiHigh = roundTo(24.9 * heightM * heightM, 1);

  return {
    primaryLabel: 'Ideal Weight (Devine Formula)',
    primaryValue: `${devine} kg`,
    rawResult: devine,
    metrics: [
      { label: 'Robinson Formula', value: `${robinson} kg` },
      { label: 'Miller Formula', value: `${miller} kg` },
      { label: 'Hamwi Formula', value: `${hamwi} kg` },
      { label: 'Healthy BMI Range', value: `${bmiLow} – ${bmiHigh} kg` },
    ],
    steps: [
      `Height in inches above 5 ft (60 in) = ${roundTo(inchesOver5Ft, 2)} in`,
      `Devine = ${gender === 'female' ? 45.5 : 50} + 2.3 × ${roundTo(inchesOver5Ft, 2)} = ${devine} kg`,
    ],
  };
}

export function calcBodyFat({ gender = 'male', heightCm, neckCm, waistCm, hipCm = 0, weightKg }) {
  const height = assertPositive(parseNumber(heightCm, 'Height (cm)'), 'Height');
  const neck = assertPositive(parseNumber(neckCm, 'Neck circumference (cm)'), 'Neck');
  const waist = assertPositive(parseNumber(waistCm, 'Waist circumference (cm)'), 'Waist');
  const wKg = assertPositive(parseNumber(weightKg, 'Weight (kg)'), 'Weight');

  let bodyFat;
  if (gender === 'female') {
    const hip = assertPositive(parseNumber(hipCm, 'Hip circumference (cm)'), 'Hip');
    if (waist + hip - neck <= 0) throw new Error('Waist + Hip must be greater than Neck.');
    bodyFat = 495 / (1.29579 - 0.35004 * Math.log10(waist + hip - neck) + 0.221 * Math.log10(height)) - 450;
  } else {
    if (waist - neck <= 0) throw new Error('Waist circumference must be greater than Neck.');
    bodyFat = 495 / (1.0324 - 0.19077 * Math.log10(waist - neck) + 0.15456 * Math.log10(height)) - 450;
  }

  bodyFat = roundTo(Math.max(2, Math.min(70, bodyFat)), 1);
  const fatMass = roundTo((wKg * bodyFat) / 100, 1);
  const leanMass = roundTo(wKg - fatMass, 1);

  let category = 'Fitness';
  if (gender === 'female') {
    if (bodyFat < 14) category = 'Essential Fat';
    else if (bodyFat < 21) category = 'Athletes';
    else if (bodyFat < 25) category = 'Fitness';
    else if (bodyFat < 32) category = 'Acceptable';
    else category = 'Obesity';
  } else {
    if (bodyFat < 6) category = 'Essential Fat';
    else if (bodyFat < 14) category = 'Athletes';
    else if (bodyFat < 18) category = 'Fitness';
    else if (bodyFat < 25) category = 'Acceptable';
    else category = 'Obesity';
  }

  return {
    primaryLabel: 'Estimated Body Fat (US Navy)',
    primaryValue: formatPercent(bodyFat, 1),
    rawResult: bodyFat,
    metrics: [
      { label: 'Category', value: category },
      { label: 'Body Fat Mass', value: `${fatMass} kg` },
      { label: 'Lean Body Mass', value: `${leanMass} kg` },
    ],
    steps: [
      `Applied US Navy circumference formula for ${gender}`,
      `Body Fat % = ${bodyFat}% (${category})`,
      `Fat Mass = ${wKg} kg × ${bodyFat}% = ${fatMass} kg`,
    ],
  };
}

export function calcWaterIntake({ weightKg, exerciseMinutes = 30, climate = 'temperate' }) {
  const w = assertPositive(parseNumber(weightKg, 'Weight (kg)'), 'Weight');
  const mins = Math.max(0, parseNumber(exerciseMinutes || 0, 'Exercise minutes'));

  // ~35 ml per kg base + ~12 ml per minute of exercise + climate multiplier
  const baseMl = w * 35;
  const activityMl = mins * 12;
  const climateMultiplier = climate === 'hot' ? 1.15 : climate === 'cold' ? 0.95 : 1.0;

  const totalMl = Math.round((baseMl + activityMl) * climateMultiplier);
  const liters = roundTo(totalMl / 1000, 2);
  const glasses = roundTo(totalMl / 250, 1);

  return {
    primaryLabel: 'Recommended Daily Water Intake',
    primaryValue: `${liters} Liters / day`,
    rawResult: liters,
    metrics: [
      { label: 'Milliliters', value: `${formatNumber(totalMl)} ml` },
      { label: '250 ml Glasses', value: `${glasses} glasses` },
      { label: 'Fluid Ounces (US)', value: `${roundTo(totalMl * 0.033814, 1)} fl oz` },
    ],
    steps: [
      `Base intake = ${w} kg × 35 ml = ${Math.round(baseMl)} ml`,
      `Exercise addition = ${mins} min × 12 ml = ${Math.round(activityMl)} ml`,
      `Adjusted for ${climate} climate (×${climateMultiplier}) = ${totalMl} ml (${liters} L)`,
    ],
  };
}

export function calcAge({ birthDate, targetDate }) {
  const dob = parseUtcDate(birthDate, 'Date of birth');
  const targetStr = targetDate || new Date().toISOString().slice(0, 10);
  const asOf = parseUtcDate(targetStr, 'Target date');

  if (dob > asOf) throw new Error('Date of birth cannot be after the target date.');

  const { years, months, days } = diffYMD(dob, asOf);
  const totalDays = Math.round((asOf - dob) / 86400000);
  const totalWeeks = Math.floor(totalDays / 7);
  const totalHours = totalDays * 24;

  // Next birthday countdown
  let nextBday = new Date(Date.UTC(asOf.getUTCFullYear(), dob.getUTCMonth(), dob.getUTCDate()));
  if (nextBday <= asOf) {
    nextBday = new Date(Date.UTC(asOf.getUTCFullYear() + 1, dob.getUTCMonth(), dob.getUTCDate()));
  }
  const daysToNext = Math.round((nextBday - asOf) / 86400000);

  return {
    primaryLabel: 'Exact Age',
    primaryValue: `${years} yrs, ${months} mos, ${days} days`,
    rawResult: years,
    metrics: [
      { label: 'Total Months', value: String(years * 12 + months) },
      { label: 'Total Weeks', value: formatNumber(totalWeeks) },
      { label: 'Total Days', value: formatNumber(totalDays) },
      { label: 'Total Hours', value: formatNumber(totalHours) },
      { label: 'Next Birthday In', value: `${daysToNext} days` },
    ],
    steps: [
      `Birth date: ${dob.toISOString().slice(0, 10)} → Target date: ${asOf.toISOString().slice(0, 10)}`,
      `Elapsed calendar age: ${years} years, ${months} months, ${days} days (${formatNumber(totalDays)} total days)`,
    ],
  };
}

export function calcDateDifference({ startDate, endDate }) {
  const d1 = parseUtcDate(startDate, 'Start date');
  const d2 = parseUtcDate(endDate, 'End date');
  const [earlier, later] = d1 <= d2 ? [d1, d2] : [d2, d1];

  const { years, months, days } = diffYMD(earlier, later);
  const totalDays = Math.round((later - earlier) / 86400000);
  const weeks = Math.floor(totalDays / 7);
  const remDays = totalDays % 7;

  // Count Mon-Fri business days (excluding start date, inclusive of end or strictly between intervals)
  let businessDays = 0;
  for (let i = 0; i < totalDays; i++) {
    const cur = new Date(earlier.getTime() + i * 86400000);
    const day = cur.getUTCDay();
    if (day !== 0 && day !== 6) businessDays++;
  }

  return {
    primaryLabel: 'Date Difference',
    primaryValue: `${formatNumber(totalDays)} days`,
    rawResult: totalDays,
    metrics: [
      { label: 'Calendar Breakdown', value: `${years}y ${months}m ${days}d` },
      { label: 'Weeks + Days', value: `${weeks}w ${remDays}d` },
      { label: 'Business Days (Mon–Fri)', value: formatNumber(businessDays) },
      { label: 'Total Hours', value: formatNumber(totalDays * 24) },
    ],
    steps: [
      `From ${earlier.toISOString().slice(0, 10)} to ${later.toISOString().slice(0, 10)}`,
      `Total difference = ${formatNumber(totalDays)} days (${years} years, ${months} months, ${days} days)`,
    ],
  };
}
