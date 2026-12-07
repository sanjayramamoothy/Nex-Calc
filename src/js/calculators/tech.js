import { cleanFloat, parseNumber, assertNonNegative, assertPositive } from '../utils/math.js';
import { formatNumber } from '../utils/format.js';

const STORAGE_UNITS_SI = {
  b: { label: 'Bits (b)', bytes: 1 / 8 },
  B: { label: 'Bytes (B)', bytes: 1 },
  KB: { label: 'Kilobytes (KB)', bytes: 1e3 },
  MB: { label: 'Megabytes (MB)', bytes: 1e6 },
  GB: { label: 'Gigabytes (GB)', bytes: 1e9 },
  TB: { label: 'Terabytes (TB)', bytes: 1e12 },
  PB: { label: 'Petabytes (PB)', bytes: 1e15 },
};

const STORAGE_UNITS_IEC = {
  b: { label: 'Bits (b)', bytes: 1 / 8 },
  B: { label: 'Bytes (B)', bytes: 1 },
  KB: { label: 'Kibibytes (KiB)', bytes: 1024 },
  MB: { label: 'Mebibytes (MiB)', bytes: 1024 ** 2 },
  GB: { label: 'Gibibytes (GiB)', bytes: 1024 ** 3 },
  TB: { label: 'Tebibytes (TiB)', bytes: 1024 ** 4 },
  PB: { label: 'Pebibytes (PiB)', bytes: 1024 ** 5 },
};

export function calcDataStorage({ value, fromUnit = 'GB', toUnit = 'MB', standard = 'binary' }) {
  const val = assertNonNegative(parseNumber(value, 'Data size'), 'Data size');
  const map = standard === 'decimal' ? STORAGE_UNITS_SI : STORAGE_UNITS_IEC;
  if (!map[fromUnit] || !map[toUnit]) throw new Error('Invalid storage unit.');

  const bytes = val * map[fromUnit].bytes;
  const converted = cleanFloat(bytes / map[toUnit].bytes, 10);

  const rows = Object.entries(map).map(([k, u]) => [
    u.label,
    formatNumber(cleanFloat(bytes / u.bytes, 10), 8),
  ]);

  return {
    primaryLabel: `Converted (${map[toUnit].label})`,
    primaryValue: `${formatNumber(converted, 8)} ${toUnit}`,
    rawResult: converted,
    metrics: [
      { label: 'Standard', value: standard === 'decimal' ? 'Decimal SI (1000)' : 'Binary IEC (1024)' },
      { label: 'Total Bytes', value: formatNumber(cleanFloat(bytes, 10)) },
      { label: 'Total Bits', value: formatNumber(cleanFloat(bytes * 8, 10)) },
    ],
    steps: [
      `Convert ${val} ${fromUnit} to bytes: ${val} × ${map[fromUnit].bytes} = ${formatNumber(bytes)} B`,
      `Divide by target unit factor (${map[toUnit].bytes}) = ${formatNumber(converted, 8)} ${toUnit}`,
    ],
    table: {
      headers: ['Unit', 'Equivalent Value'],
      rows,
    },
  };
}

export function calcInternetSpeed({ fileSize, fileUnit = 'GB', speed, speedUnit = 'Mbps' }) {
  const size = assertPositive(parseNumber(fileSize, 'File size'), 'File size');
  const spd = assertPositive(parseNumber(speed, 'Internet speed'), 'Internet speed');

  const sizeBytesMap = { KB: 1024, MB: 1024 ** 2, GB: 1024 ** 3, TB: 1024 ** 4 };
  const speedBpsMap = { Kbps: 1e3, Mbps: 1e6, Gbps: 1e9, MBps: 8e6 };

  const totalBits = size * sizeBytesMap[fileUnit] * 8;
  const bitsPerSec = spd * speedBpsMap[speedUnit];
  const seconds = totalBits / bitsPerSec;

  const hrs = Math.floor(seconds / 3600);
  const mins = Math.floor((seconds % 3600) / 60);
  const secs = cleanFloat(seconds % 60, 2);

  const formattedTime = hrs > 0 ? `${hrs}h ${mins}m ${secs}s` : mins > 0 ? `${mins}m ${secs}s` : `${secs}s`;
  const mbpsEquiv = cleanFloat(bitsPerSec / 1e6, 4);
  const mbPerSec = cleanFloat(bitsPerSec / 8 / (1024 ** 2), 4);

  return {
    primaryLabel: 'Estimated Transfer Time',
    primaryValue: formattedTime,
    rawResult: cleanFloat(seconds, 4),
    metrics: [
      { label: 'Total Seconds', value: `${formatNumber(cleanFloat(seconds, 2), 2)} s` },
      { label: 'Throughput (Mbps)', value: `${formatNumber(mbpsEquiv, 2)} Mbps` },
      { label: 'Throughput (MiB/s)', value: `${formatNumber(mbPerSec, 3)} MiB/s` },
    ],
    steps: [
      `Total file bits = ${size} ${fileUnit} × 8 = ${formatNumber(totalBits)} bits`,
      `Connection speed = ${spd} ${speedUnit} = ${formatNumber(bitsPerSec)} bits/sec`,
      `Transfer time = ${formatNumber(totalBits)} ÷ ${formatNumber(bitsPerSec)} = ${cleanFloat(seconds, 2)} seconds (${formattedTime})`,
    ],
  };
}

export function calcBinaryToDecimal({ binary }) {
  const clean = String(binary ?? '').trim().replace(/\s+/g, '');
  if (!/^-?[01]+$/.test(clean)) {
    throw new Error('Binary input must contain only 0 and 1 (optional leading -).');
  }
  const isNeg = clean.startsWith('-');
  const digits = isNeg ? clean.slice(1) : clean;
  const dec = BigInt(`0b${digits}`) * (isNeg ? -1n : 1n);

  const terms = digits
    .split('')
    .map((bit, idx) => (bit === '1' ? `2^${digits.length - 1 - idx}` : null))
    .filter(Boolean);

  return {
    primaryLabel: 'Decimal Value',
    primaryValue: dec.toString(),
    rawResult: dec.toString(),
    metrics: [
      { label: 'Hexadecimal', value: `${isNeg ? '-' : ''}0x${(isNeg ? -dec : dec).toString(16).toUpperCase()}` },
      { label: 'Octal', value: `${isNeg ? '-' : ''}0o${(isNeg ? -dec : dec).toString(8)}` },
      { label: 'Bit Length', value: `${digits.length} bits` },
    ],
    steps: [
      `Binary digits: ${clean}`,
      terms.length <= 16
        ? `Positional sum: ${isNeg ? '-(' : ''}${terms.join(' + ')}${isNeg ? ')' : ''} = ${dec}`
        : `Evaluated positional powers of 2 across ${digits.length} bits = ${dec}`,
    ],
  };
}

export function calcDecimalToBinary({ decimal }) {
  const clean = String(decimal ?? '').trim();
  if (!/^-?\d+$/.test(clean)) {
    throw new Error('Enter a valid whole integer (e.g., 42 or -255).');
  }
  const val = BigInt(clean);
  const isNeg = val < 0n;
  const absVal = isNeg ? -val : val;
  const bin = absVal.toString(2);
  const padded = bin.padStart(Math.ceil(bin.length / 4) * 4, '0').replace(/(.{4})/g, '$1 ').trim();

  const divSteps = [];
  let temp = absVal;
  if (temp === 0n) {
    divSteps.push('0 ÷ 2 = 0 remainder 0');
  } else {
    while (temp > 0n && divSteps.length < 16) {
      divSteps.push(`${temp} ÷ 2 = ${temp / 2n} (remainder ${temp % 2n})`);
      temp /= 2n;
    }
    if (temp > 0n) divSteps.push('... (continues until quotient is 0)');
  }

  return {
    primaryLabel: 'Binary Representation',
    primaryValue: `${isNeg ? '-' : ''}${bin}`,
    rawResult: `${isNeg ? '-' : ''}${bin}`,
    metrics: [
      { label: '4-Bit Grouped', value: `${isNeg ? '-' : ''}${padded}` },
      { label: 'Hexadecimal', value: `${isNeg ? '-' : ''}0x${absVal.toString(16).toUpperCase()}` },
      { label: 'Octal', value: `${isNeg ? '-' : ''}0o${absVal.toString(8)}` },
      { label: 'Bits Required', value: `${bin.length} bits` },
    ],
    steps: divSteps,
  };
}

export function calcHexadecimal({ value, fromBase = '16' }) {
  const raw = String(value ?? '').trim().replace(/^0[xXbBoO]/, '');
  if (!raw) throw new Error('Enter a value to convert.');

  const base = Number(fromBase);
  const validators = {
    2: /^-?[01]+$/,
    8: /^-?[0-7]+$/,
    10: /^-?\d+$/,
    16: /^-?[0-9a-fA-F]+$/,
  };

  if (!validators[base] || !validators[base].test(raw)) {
    throw new Error(`Invalid characters for base-${base} number.`);
  }

  const isNeg = raw.startsWith('-');
  const digits = isNeg ? raw.slice(1) : raw;
  const prefix = base === 16 ? '0x' : base === 8 ? '0o' : base === 2 ? '0b' : '';
  const absBig = BigInt(`${prefix}${digits}`);
  const signedBig = isNeg ? -absBig : absBig;
  const sign = isNeg ? '-' : '';

  const hex = `${sign}${absBig.toString(16).toUpperCase()}`;
  const dec = signedBig.toString(10);
  const bin = `${sign}${absBig.toString(2)}`;
  const oct = `${sign}${absBig.toString(8)}`;

  return {
    primaryLabel: base === 16 ? 'Decimal Value' : 'Hexadecimal Value',
    primaryValue: base === 16 ? dec : hex,
    rawResult: base === 16 ? dec : hex,
    metrics: [
      { label: 'Hexadecimal (Base 16)', value: hex },
      { label: 'Decimal (Base 10)', value: dec },
      { label: 'Binary (Base 2)', value: bin },
      { label: 'Octal (Base 8)', value: oct },
    ],
    steps: [
      `Parsed input "${raw}" in Base ${base}`,
      `Decimal equivalent = ${dec}; Hex = ${hex}; Binary = ${bin}`,
    ],
  };
}

function intToIp(num) {
  return [(num >>> 24) & 255, (num >>> 16) & 255, (num >>> 8) & 255, num & 255].join('.');
}

function intToBinaryIp(num) {
  return [
    ((num >>> 24) & 255).toString(2).padStart(8, '0'),
    ((num >>> 16) & 255).toString(2).padStart(8, '0'),
    ((num >>> 8) & 255).toString(2).padStart(8, '0'),
    (num & 255).toString(2).padStart(8, '0'),
  ].join('.');
}

export function calcIpSubnet({ ipAddress, cidr = '24' }) {
  const parts = String(ipAddress ?? '').trim().split('.');
  if (parts.length !== 4 || parts.some((p) => !/^\d+$/.test(p) || Number(p) < 0 || Number(p) > 255)) {
    throw new Error('Enter a valid IPv4 address (e.g., 192.168.1.10).');
  }

  const prefix = Number(cidr);
  if (!Number.isInteger(prefix) || prefix < 0 || prefix > 32) {
    throw new Error('CIDR prefix must be an integer between 0 and 32.');
  }

  const ipInt =
    ((Number(parts[0]) << 24) |
      (Number(parts[1]) << 16) |
      (Number(parts[2]) << 8) |
      Number(parts[3])) >>>
    0;

  const maskInt = prefix === 0 ? 0 : (0xffffffff << (32 - prefix)) >>> 0;
  const wildcardInt = (~maskInt) >>> 0;
  const networkInt = (ipInt & maskInt) >>> 0;
  const broadcastInt = (networkInt | wildcardInt) >>> 0;

  const totalAddresses = Math.pow(2, 32 - prefix);
  let usableHosts;
  let firstUsable;
  let lastUsable;

  if (prefix === 32) {
    usableHosts = 1;
    firstUsable = intToIp(networkInt);
    lastUsable = intToIp(networkInt);
  } else if (prefix === 31) {
    usableHosts = 2;
    firstUsable = intToIp(networkInt);
    lastUsable = intToIp(broadcastInt);
  } else {
    usableHosts = Math.max(0, totalAddresses - 2);
    firstUsable = intToIp((networkInt + 1) >>> 0);
    lastUsable = intToIp((broadcastInt - 1) >>> 0);
  }

  const firstOctet = Number(parts[0]);
  const secondOctet = Number(parts[1]);
  const ipClass =
    firstOctet < 128 ? 'Class A' : firstOctet < 192 ? 'Class B' : firstOctet < 224 ? 'Class C' : firstOctet < 240 ? 'Class D (Multicast)' : 'Class E';
  const isPrivate =
    firstOctet === 10 ||
    (firstOctet === 172 && secondOctet >= 16 && secondOctet <= 31) ||
    (firstOctet === 192 && secondOctet === 168);
  const scope = firstOctet === 127 ? 'Loopback' : isPrivate ? 'Private (RFC 1918)' : 'Public';

  return {
    primaryLabel: 'Network Subnet',
    primaryValue: `${intToIp(networkInt)}/${prefix}`,
    rawResult: `${intToIp(networkInt)}/${prefix}`,
    metrics: [
      { label: 'Subnet Mask', value: intToIp(maskInt) },
      { label: 'Wildcard Mask', value: intToIp(wildcardInt) },
      { label: 'Broadcast Address', value: intToIp(broadcastInt) },
      { label: 'Usable Host Range', value: `${firstUsable} – ${lastUsable}` },
      { label: 'Usable Hosts', value: formatNumber(usableHosts) },
      { label: 'IP Class & Scope', value: `${ipClass} · ${scope}` },
    ],
    steps: [
      `IPv4 Binary: ${intToBinaryIp(ipInt)}`,
      `Mask (/${prefix}): ${intToBinaryIp(maskInt)}`,
      `Network = IP AND Mask = ${intToIp(networkInt)}`,
      `Broadcast = Network OR Wildcard = ${intToIp(broadcastInt)}`,
    ],
  };
}

export function calcBandwidth({ monthlyVisitors, pageViewsPerVisit = 3, avgPageSizeKb = 1500, redundancyFactor = 1.5 }) {
  const visitors = assertPositive(parseNumber(monthlyVisitors, 'Monthly visitors'), 'Monthly visitors');
  const pv = assertPositive(parseNumber(pageViewsPerVisit, 'Page views per visit'), 'Page views per visit');
  const pageKb = assertPositive(parseNumber(avgPageSizeKb, 'Average page size (KB)'), 'Average page size');
  const red = assertPositive(parseNumber(redundancyFactor, 'Redundancy factor'), 'Redundancy factor');

  const totalPageViews = visitors * pv;
  const totalBytes = totalPageViews * pageKb * 1024 * red;
  const monthlyGB = cleanFloat(totalBytes / 1024 ** 3, 4);
  const monthlyTB = cleanFloat(totalBytes / 1024 ** 4, 4);
  const avgMbps = cleanFloat((totalBytes * 8) / (30 * 86400 * 1e6), 4);

  return {
    primaryLabel: 'Monthly Bandwidth Required',
    primaryValue: `${formatNumber(monthlyGB, 2)} GB / month`,
    rawResult: monthlyGB,
    metrics: [
      { label: 'Monthly Data (TB)', value: `${formatNumber(monthlyTB, 4)} TB` },
      { label: 'Total Monthly Pageviews', value: formatNumber(totalPageViews) },
      { label: 'Avg Sustained Throughput', value: `${formatNumber(avgMbps, 4)} Mbps` },
    ],
    steps: [
      `Monthly pageviews = ${formatNumber(visitors)} × ${pv} = ${formatNumber(totalPageViews)}`,
      `Raw transfer = ${formatNumber(totalPageViews)} × ${pageKb} KB × ${red} safety factor`,
      `Required bandwidth = ${formatNumber(monthlyGB, 2)} GB/month (~${formatNumber(avgMbps, 4)} Mbps average)`,
    ],
  };
}
