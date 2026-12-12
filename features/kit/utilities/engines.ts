/**
 * Pure engines for the kit Utilities tools (calculators, converters, dates).
 * No DOM access, so every function is unit-tested in tests/kit/utilities.test.ts.
 */

/* ------------------------------- Number formatting ------------------------------- */

/**
 * Human-friendly number: up to `sig` significant digits, no float noise, thousands separators,
 * scientific notation only for very large or very small magnitudes.
 */
export function fmt(n: number, sig = 10): string {
  if (!Number.isFinite(n)) return Number.isNaN(n) ? "—" : n > 0 ? "∞" : "−∞";
  if (n === 0) return "0";
  const abs = Math.abs(n);
  if (abs >= 1e15 || abs < 1e-6) return n.toExponential(Math.min(sig, 8) - 1).replace(/\.?0+e/, "e");
  const rounded = Number(n.toPrecision(sig));
  return rounded.toLocaleString("en-US", { maximumFractionDigits: 10 });
}

/** Parse a field value into a number, or NaN when it is empty or not a number. */
export const num = (v: unknown): number => (v === "" || v === null || v === undefined ? NaN : Number(v));

/* --------------------------------- Unit conversion ------------------------------- */

export interface Unit {
  id: string;
  name: string;
  symbol: string;
  /** Size of one unit in the quantity's base unit (exact definitions). */
  factor: number;
}

export type Quantity = "length" | "mass" | "temperature" | "speed" | "area" | "volume" | "data";

const U = (id: string, name: string, symbol: string, factor: number): Unit => ({ id, name, symbol, factor });

/** Base units: metre, kilogram, kelvin (special), metre/second, square metre, litre, byte. */
export const UNITS: Record<Quantity, { label: string; units: Unit[] }> = {
  length: {
    label: "Length",
    units: [
      U("nm", "Nanometre", "nm", 1e-9),
      U("um", "Micrometre", "µm", 1e-6),
      U("mm", "Millimetre", "mm", 0.001),
      U("cm", "Centimetre", "cm", 0.01),
      U("m", "Metre", "m", 1),
      U("km", "Kilometre", "km", 1000),
      U("in", "Inch", "in", 0.0254),
      U("ft", "Foot", "ft", 0.3048),
      U("yd", "Yard", "yd", 0.9144),
      U("mi", "Mile", "mi", 1609.344),
      U("nmi", "Nautical mile", "nmi", 1852),
    ],
  },
  mass: {
    label: "Weight",
    units: [
      U("mg", "Milligram", "mg", 1e-6),
      U("g", "Gram", "g", 0.001),
      U("kg", "Kilogram", "kg", 1),
      U("t", "Tonne", "t", 1000),
      U("ct", "Carat", "ct", 0.0002),
      U("oz", "Ounce", "oz", 0.028349523125),
      U("lb", "Pound", "lb", 0.45359237),
      U("st", "Stone", "st", 6.35029318),
      U("ton_us", "Short ton (US)", "ton", 907.18474),
      U("ton_uk", "Long ton (UK)", "LT", 1016.0469088),
    ],
  },
  temperature: {
    label: "Temperature",
    units: [U("c", "Celsius", "°C", 1), U("f", "Fahrenheit", "°F", 1), U("k", "Kelvin", "K", 1), U("r", "Rankine", "°R", 1)],
  },
  speed: {
    label: "Speed",
    units: [
      U("mps", "Metres per second", "m/s", 1),
      U("kph", "Kilometres per hour", "km/h", 1 / 3.6),
      U("mph", "Miles per hour", "mph", 0.44704),
      U("fps", "Feet per second", "ft/s", 0.3048),
      U("kn", "Knot", "kn", 1852 / 3600),
      U("mach", "Mach (sea level, 15 °C)", "Ma", 340.29),
    ],
  },
  area: {
    label: "Area",
    units: [
      U("mm2", "Square millimetre", "mm²", 1e-6),
      U("cm2", "Square centimetre", "cm²", 1e-4),
      U("m2", "Square metre", "m²", 1),
      U("ha", "Hectare", "ha", 1e4),
      U("km2", "Square kilometre", "km²", 1e6),
      U("in2", "Square inch", "in²", 0.00064516),
      U("ft2", "Square foot", "ft²", 0.09290304),
      U("yd2", "Square yard", "yd²", 0.83612736),
      U("ac", "Acre", "ac", 4046.8564224),
      U("mi2", "Square mile", "mi²", 2589988.110336),
    ],
  },
  volume: {
    label: "Volume",
    units: [
      U("ml", "Millilitre", "ml", 0.001),
      U("cl", "Centilitre", "cl", 0.01),
      U("l", "Litre", "l", 1),
      U("m3", "Cubic metre", "m³", 1000),
      U("tsp", "Teaspoon (US)", "tsp", 0.00492892159375),
      U("tbsp", "Tablespoon (US)", "tbsp", 0.01478676478125),
      U("floz", "Fluid ounce (US)", "fl oz", 0.0295735295625),
      U("cup", "Cup (US)", "cup", 0.2365882365),
      U("pt", "Pint (US)", "pt", 0.473176473),
      U("qt", "Quart (US)", "qt", 0.946352946),
      U("gal", "Gallon (US)", "gal", 3.785411784),
      U("floz_uk", "Fluid ounce (UK)", "fl oz UK", 0.0284130625),
      U("pt_uk", "Pint (UK)", "pt UK", 0.56826125),
      U("gal_uk", "Gallon (UK)", "gal UK", 4.54609),
      U("in3", "Cubic inch", "in³", 0.016387064),
      U("ft3", "Cubic foot", "ft³", 28.316846592),
    ],
  },
  data: {
    label: "Data size",
    units: [
      U("bit", "Bit", "bit", 1 / 8),
      U("B", "Byte", "B", 1),
      U("KB", "Kilobyte", "KB", 1e3),
      U("MB", "Megabyte", "MB", 1e6),
      U("GB", "Gigabyte", "GB", 1e9),
      U("TB", "Terabyte", "TB", 1e12),
      U("PB", "Petabyte", "PB", 1e15),
      U("KiB", "Kibibyte", "KiB", 1024),
      U("MiB", "Mebibyte", "MiB", 1024 ** 2),
      U("GiB", "Gibibyte", "GiB", 1024 ** 3),
      U("TiB", "Tebibyte", "TiB", 1024 ** 4),
      U("PiB", "Pebibyte", "PiB", 1024 ** 5),
    ],
  },
};

const toKelvin: Record<string, (v: number) => number> = {
  c: (v) => v + 273.15,
  f: (v) => ((v - 32) * 5) / 9 + 273.15,
  k: (v) => v,
  r: (v) => (v * 5) / 9,
};
const fromKelvin: Record<string, (v: number) => number> = {
  c: (k) => k - 273.15,
  f: (k) => ((k - 273.15) * 9) / 5 + 32,
  k: (k) => k,
  r: (k) => (k * 9) / 5,
};

export const findUnit = (q: Quantity, id: string) => UNITS[q].units.find((u) => u.id === id);

/** Convert a value between two units of the same quantity. Returns NaN for unknown units. */
export function convertUnit(q: Quantity, value: number, from: string, to: string): number {
  if (q === "temperature") {
    if (!(from in toKelvin) || !(to in fromKelvin)) return NaN;
    return fromKelvin[to](toKelvin[from](value));
  }
  const a = findUnit(q, from);
  const b = findUnit(q, to);
  return a && b ? (value * a.factor) / b.factor : NaN;
}

/** True when a temperature is below absolute zero. */
export const belowAbsoluteZero = (value: number, unit: string) => unit in toKelvin && toKelvin[unit](value) < -1e-9;

/* ------------------------------ Percentage Calculator ---------------------------- */

export type PercentMode = "of" | "what" | "change" | "difference" | "add" | "subtract";

/** Every common percentage question. Returns NaN where the question has no answer (division by zero). */
export function percent(mode: PercentMode, a: number, b: number): number {
  switch (mode) {
    case "of": return (a / 100) * b; // a% of b
    case "what": return b === 0 ? NaN : (a / b) * 100; // a is what % of b
    case "change": return a === 0 ? NaN : ((b - a) / Math.abs(a)) * 100; // from a to b
    case "difference": return a + b === 0 ? NaN : (Math.abs(a - b) / ((a + b) / 2)) * 100;
    case "add": return b * (1 + a / 100); // b plus a%
    case "subtract": return b * (1 - a / 100); // b minus a%
  }
}

/* ---------------------------------- Average / stats ------------------------------ */

/** Numbers from free text: separated by commas, spaces, semicolons or lines. Thousands separators like 1,234 are not supported here (comma is a separator). */
export function parseNumberList(text: string): { values: number[]; invalid: string[] } {
  const parts = text.split(/[\s,;]+/).filter(Boolean);
  const values: number[] = [];
  const invalid: string[] = [];
  for (const p of parts) {
    const n = Number(p);
    if (Number.isFinite(n)) values.push(n);
    else invalid.push(p);
  }
  return { values, invalid };
}

export function describeNumbers(values: number[]) {
  const n = values.length;
  const sorted = [...values].sort((a, b) => a - b);
  const sum = values.reduce((a, b) => a + b, 0);
  const mean = sum / n;
  const median = n % 2 ? sorted[(n - 1) / 2] : (sorted[n / 2 - 1] + sorted[n / 2]) / 2;
  const counts = new Map<number, number>();
  for (const v of values) counts.set(v, (counts.get(v) ?? 0) + 1);
  const top = Math.max(...counts.values());
  const modes = top > 1 ? [...counts.entries()].filter(([, c]) => c === top).map(([v]) => v).sort((a, b) => a - b) : [];
  const variance = values.reduce((a, v) => a + (v - mean) ** 2, 0) / n;
  const sampleVariance = n > 1 ? values.reduce((a, v) => a + (v - mean) ** 2, 0) / (n - 1) : NaN;
  const geometric = values.every((v) => v > 0) ? Math.exp(values.reduce((a, v) => a + Math.log(v), 0) / n) : NaN;
  return { n, sum, mean, median, modes, min: sorted[0], max: sorted[n - 1], range: sorted[n - 1] - sorted[0], stdDev: Math.sqrt(variance), sampleStdDev: Math.sqrt(sampleVariance), geometric };
}

/* --------------------------------- Weighted Average ------------------------------ */

/** Lines of "value, weight" (also "value weight" or "value:weight"). */
export function weightedAverage(text: string) {
  const rows: { value: number; weight: number }[] = [];
  const bad: number[] = [];
  text.split(/\r?\n/).forEach((line, i) => {
    if (!line.trim()) return;
    const m = line.trim().match(/^(-?[\d.]+(?:e-?\d+)?)\s*[,;:\s]\s*(-?[\d.]+(?:e-?\d+)?)%?$/i);
    if (!m) return bad.push(i + 1);
    rows.push({ value: Number(m[1]), weight: Number(m[2]) });
  });
  const totalWeight = rows.reduce((a, r) => a + r.weight, 0);
  const weighted = rows.reduce((a, r) => a + r.value * r.weight, 0);
  return { rows, bad, totalWeight, average: totalWeight === 0 ? NaN : weighted / totalWeight };
}

/* ------------------------------------ GCD & LCM ---------------------------------- */

const babs = (a: bigint) => (a < 0n ? -a : a);
export const gcd2 = (a: bigint, b: bigint): bigint => {
  a = babs(a);
  b = babs(b);
  while (b) [a, b] = [b, a % b];
  return a;
};

/** GCD and LCM of a list of whole numbers (exact, any size). */
export function gcdLcm(nums: bigint[]) {
  const g = nums.reduce((a, b) => gcd2(a, b));
  const l = nums.some((x) => x === 0n) ? 0n : nums.reduce((a, b) => babs(a * b) / gcd2(a, b));
  return { gcd: g, lcm: l };
}

/** Whole numbers from text; returns null entries for anything that isn't an integer. */
export function parseIntegers(text: string): { values: bigint[]; invalid: string[] } {
  const values: bigint[] = [];
  const invalid: string[] = [];
  for (const p of text.split(/[\s,;]+/).filter(Boolean)) {
    if (/^[+-]?\d+$/.test(p)) values.push(BigInt(p));
    else invalid.push(p);
  }
  return { values, invalid };
}

export const groupDigits = (n: bigint) => n.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ",");

/* ---------------------------------- Prime checker -------------------------------- */

const SMALL_PRIMES = [2n, 3n, 5n, 7n, 11n, 13n, 17n, 19n, 23n, 29n, 31n, 37n];

function modPow(b: bigint, e: bigint, m: bigint): bigint {
  let r = 1n;
  b %= m;
  while (e > 0n) {
    if (e & 1n) r = (r * b) % m;
    b = (b * b) % m;
    e >>= 1n;
  }
  return r;
}

/** Deterministic Miller–Rabin: exact for every n < 3.3 × 10^24 with these 12 bases. */
export function isPrime(n: bigint): boolean {
  if (n < 2n) return false;
  for (const p of SMALL_PRIMES) {
    if (n === p) return true;
    if (n % p === 0n) return false;
  }
  let d = n - 1n;
  let s = 0;
  while (!(d & 1n)) {
    d >>= 1n;
    s++;
  }
  outer: for (const a of SMALL_PRIMES) {
    let x = modPow(a, d, n);
    if (x === 1n || x === n - 1n) continue;
    for (let i = 1; i < s; i++) {
      x = (x * x) % n;
      if (x === n - 1n) continue outer;
    }
    return false;
  }
  return true;
}

/** Prime factorization by trial division up to `limit` checks; `complete` is false if a large factor is left. */
export function factorize(n: bigint, limit = 5_000_000): { factors: [bigint, number][]; complete: boolean } {
  const out = new Map<bigint, number>();
  let m = n < 0n ? -n : n;
  const add = (p: bigint) => out.set(p, (out.get(p) ?? 0) + 1);
  for (const p of [2n, 3n]) while (m % p === 0n && m > 1n) { add(p); m /= p; }
  let checks = 0;
  for (let p = 5n; p * p <= m; p += 6n) {
    if (++checks > limit) break;
    while (m % p === 0n) { add(p); m /= p; }
    while (m % (p + 2n) === 0n) { add(p + 2n); m /= p + 2n; }
  }
  let complete = true;
  if (m > 1n) {
    if (isPrime(m) || checks <= limit) add(m);
    else { add(m); complete = false; }
  }
  return { factors: [...out.entries()].sort((a, b) => (a[0] < b[0] ? -1 : 1)), complete };
}

export const nextPrime = (n: bigint) => { let k = n < 2n ? 2n : n + 1n; while (!isPrime(k)) k++; return k; };
export const prevPrime = (n: bigint) => { let k = n - 1n; while (k >= 2n && !isPrime(k)) k--; return k >= 2n ? k : null; };

/* ------------------------------------ Factorial ---------------------------------- */

/** Exact n! as a BigInt (product tree keeps big n fast). */
export function factorial(n: number): bigint {
  const prod = (lo: number, hi: number): bigint => {
    if (lo > hi) return 1n;
    if (hi - lo < 16) {
      let r = 1n;
      for (let i = lo; i <= hi; i++) r *= BigInt(i);
      return r;
    }
    const mid = Math.floor((lo + hi) / 2);
    return prod(lo, mid) * prod(mid + 1, hi);
  };
  return prod(2, n);
}

/** Number of trailing zeros of n! (count of factors of 5). */
export const factorialTrailingZeros = (n: number) => {
  let z = 0;
  for (let p = 5; p <= n; p *= 5) z += Math.floor(n / p);
  return z;
};

/* ------------------------------- Exponent & Root --------------------------------- */

/** nth root that also handles odd roots of negative numbers (∛−8 = −2). NaN for even roots of negatives. */
export function nthRoot(x: number, n: number): number {
  if (n === 0) return NaN;
  if (x < 0) return Number.isInteger(n) && Math.abs(n) % 2 === 1 ? -Math.pow(-x, 1 / n) : NaN;
  return Math.pow(x, 1 / n);
}

/* ------------------------------------- Modulo ------------------------------------ */

/** Truncated remainder (JavaScript, C, Java %) and floored modulo (Python %, mathematics). */
export function modulo(a: number, n: number) {
  const remainder = a % n;
  const mod = ((a % n) + n) % n;
  return { remainder, mod, truncQuotient: Math.trunc(a / n), floorQuotient: Math.floor(a / n) };
}

/* ------------------------------------- Fractions --------------------------------- */

export interface Fraction {
  n: bigint;
  d: bigint;
}

export const fracSimplify = ({ n, d }: Fraction): Fraction => {
  if (d === 0n) throw new Error("A fraction can't have 0 as its denominator.");
  const g = gcd2(n, d) || 1n;
  const s = d < 0n ? -1n : 1n;
  return { n: (s * n) / g, d: (s * d) / g };
};

/** Parse "3/4", "1 1/2", "-2 3/8", "5", "0.75" into an exact fraction. */
export function parseFraction(text: string): Fraction {
  const t = text.trim();
  let m = t.match(/^([+-])?(\d+)\s+(\d+)\s*\/\s*(\d+)$/);
  if (m) {
    const sign = m[1] === "-" ? -1n : 1n;
    const d = BigInt(m[4]);
    return fracSimplify({ n: sign * (BigInt(m[2]) * d + BigInt(m[3])), d });
  }
  m = t.match(/^([+-]?\d+)\s*\/\s*([+-]?\d+)$/);
  if (m) return fracSimplify({ n: BigInt(m[1]), d: BigInt(m[2]) });
  m = t.match(/^([+-]?)(\d*)(?:\.(\d+))?$/);
  if (m && (m[2] || m[3])) {
    const dec = m[3] ?? "";
    const d = 10n ** BigInt(dec.length);
    return fracSimplify({ n: (m[1] === "-" ? -1n : 1n) * BigInt((m[2] || "0") + dec), d });
  }
  throw new Error(`“${t}” isn't a fraction. Use forms like 3/4, 1 1/2 or 0.75.`);
}

export function fracOp(a: Fraction, op: "+" | "-" | "*" | "/", b: Fraction): Fraction {
  if (op === "+") return fracSimplify({ n: a.n * b.d + b.n * a.d, d: a.d * b.d });
  if (op === "-") return fracSimplify({ n: a.n * b.d - b.n * a.d, d: a.d * b.d });
  if (op === "*") return fracSimplify({ n: a.n * b.n, d: a.d * b.d });
  if (b.n === 0n) throw new Error("You can't divide by zero.");
  return fracSimplify({ n: a.n * b.d, d: a.d * b.n });
}

export const fracToString = (f: Fraction) => (f.d === 1n ? `${f.n}` : `${f.n}/${f.d}`);
export function fracToMixed(f: Fraction): string {
  const whole = f.n / f.d;
  const rest = (f.n < 0n ? -f.n : f.n) % f.d;
  if (rest === 0n) return `${whole}`;
  if (whole === 0n) return fracToString(f);
  return `${whole} ${rest}/${f.d}`;
}

/* ---------------------------------- Quadratic solver ----------------------------- */

export type QuadraticRoots =
  | { kind: "two-real"; x1: number; x2: number }
  | { kind: "one-real"; x: number }
  | { kind: "complex"; re: number; im: number }
  | { kind: "linear"; x: number }
  | { kind: "none" | "all" };

/** Roots of ax² + bx + c = 0, using the numerically stable form for real roots. */
export function solveQuadratic(a: number, b: number, c: number): QuadraticRoots {
  if (a === 0) {
    if (b === 0) return { kind: c === 0 ? "all" : "none" };
    return { kind: "linear", x: -c / b };
  }
  const disc = b * b - 4 * a * c;
  if (disc > 0) {
    const q = -0.5 * (b + Math.sign(b || 1) * Math.sqrt(disc));
    const r1 = q / a;
    const r2 = c / q;
    return { kind: "two-real", x1: Math.max(r1, r2), x2: Math.min(r1, r2) };
  }
  if (disc === 0) return { kind: "one-real", x: -b / (2 * a) };
  return { kind: "complex", re: -b / (2 * a), im: Math.sqrt(-disc) / (2 * Math.abs(a)) };
}

/* -------------------------------------- Ratios ----------------------------------- */

/** Parse "16:9", "1.5 : 2 : 3", "4/3" into parts. */
export function parseRatio(text: string): number[] {
  const parts = text.split(/\s*[:/]\s*|\s+to\s+/i).map((p) => p.trim()).filter(Boolean);
  if (parts.length < 2) throw new Error("Write a ratio with two or more parts, like 16:9 or 2:3:5.");
  const nums = parts.map(Number);
  if (nums.some((n) => !Number.isFinite(n) || n < 0)) throw new Error("Ratio parts must be numbers of 0 or more.");
  if (nums.every((n) => n === 0)) throw new Error("At least one part must be above 0.");
  return nums;
}

/** Simplest whole-number form: scale decimals to integers, then divide by the GCD. */
export function simplifyRatio(parts: number[]): number[] {
  const decimals = Math.max(...parts.map((p) => (String(p).split(".")[1] ?? "").length));
  const scale = 10 ** Math.min(decimals, 9);
  const ints = parts.map((p) => BigInt(Math.round(p * scale)));
  const g = ints.reduce((a, b) => gcd2(a, b)) || 1n;
  return ints.map((i) => Number(i / g));
}

/* ------------------------------- Number base converter --------------------------- */

const DIGITS = "0123456789abcdefghijklmnopqrstuvwxyz";

/** Parse an integer string in base 2–36 exactly (BigInt). Accepts a minus sign, 0x/0b/0o prefixes and _ or spaces. */
export function parseBase(input: string, base: number): bigint {
  let s = input.trim().toLowerCase().replace(/[_\s]/g, "");
  let neg = false;
  if (s.startsWith("-")) {
    neg = true;
    s = s.slice(1);
  }
  const prefix = { 16: "0x", 2: "0b", 8: "0o" }[base as 16 | 2 | 8];
  if (prefix && s.startsWith(prefix)) s = s.slice(2);
  if (!s) throw new Error("Enter a number.");
  let v = 0n;
  const B = BigInt(base);
  for (const ch of s) {
    const d = DIGITS.indexOf(ch);
    if (d < 0 || d >= base) throw new Error(`“${ch}” is not a valid digit in base ${base}.`);
    v = v * B + BigInt(d);
  }
  return neg ? -v : v;
}

export function toBase(v: bigint, base: number): string {
  if (v === 0n) return "0";
  const neg = v < 0n;
  let n = neg ? -v : v;
  const B = BigInt(base);
  let out = "";
  while (n > 0n) {
    out = DIGITS[Number(n % B)] + out;
    n /= B;
  }
  return (neg ? "-" : "") + out;
}

/* ---------------------------------- Roman numerals ------------------------------- */

const ROMAN: [number, string][] = [
  [1000, "M"], [900, "CM"], [500, "D"], [400, "CD"], [100, "C"], [90, "XC"],
  [50, "L"], [40, "XL"], [10, "X"], [9, "IX"], [5, "V"], [4, "IV"], [1, "I"],
];

export function toRoman(n: number): string {
  if (!Number.isInteger(n) || n < 1 || n > 3999) throw new Error("Roman numerals cover whole numbers from 1 to 3999.");
  let out = "";
  for (const [v, s] of ROMAN) while (n >= v) { out += s; n -= v; }
  return out;
}

/** Strict parse: only the standard form is accepted (no IIII, VX, IC…). */
export function fromRoman(s: string): number {
  const t = s.trim().toUpperCase();
  if (!/^[MDCLXVI]+$/.test(t)) throw new Error("Use only the letters I, V, X, L, C, D and M.");
  const vals: Record<string, number> = { I: 1, V: 5, X: 10, L: 50, C: 100, D: 500, M: 1000 };
  let total = 0;
  for (let i = 0; i < t.length; i++) {
    const a = vals[t[i]];
    const b = vals[t[i + 1]] ?? 0;
    total += a < b ? -a : a;
  }
  if (total < 1 || total > 3999 || toRoman(total) !== t)
    throw new Error(`“${t}” isn't a standard Roman numeral.${total >= 1 && total <= 3999 ? ` Did you mean ${toRoman(total)} (${total})?` : ""}`);
  return total;
}

/* ---------------------------------- Number to words ------------------------------ */

const ONES = ["zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "eleven", "twelve", "thirteen", "fourteen", "fifteen", "sixteen", "seventeen", "eighteen", "nineteen"];
const TENS = ["", "", "twenty", "thirty", "forty", "fifty", "sixty", "seventy", "eighty", "ninety"];
const SCALES = ["", "thousand", "million", "billion", "trillion", "quadrillion", "quintillion", "sextillion", "septillion", "octillion", "nonillion", "decillion"];

function under1000(n: number, and: boolean): string {
  const h = Math.floor(n / 100);
  const r = n % 100;
  const parts: string[] = [];
  if (h) parts.push(`${ONES[h]} hundred`);
  if (r) {
    const rest = r < 20 ? ONES[r] : TENS[Math.floor(r / 10)] + (r % 10 ? `-${ONES[r % 10]}` : "");
    parts.push(h && and ? `and ${rest}` : rest);
  }
  return parts.join(" ");
}

/** Whole number → English words (short scale), up to the decillions. `and` adds British "and". */
export function integerToWords(n: bigint, o: { and?: boolean } = {}): string {
  if (n === 0n) return "zero";
  if (n < 0n) return `minus ${integerToWords(-n, o)}`;
  const groups: number[] = [];
  for (let m = n; m > 0n; m /= 1000n) groups.push(Number(m % 1000n));
  if (groups.length > SCALES.length) throw new Error("Numbers up to 36 digits are supported.");
  const words: string[] = [];
  for (let i = groups.length - 1; i >= 0; i--) {
    if (!groups[i]) continue;
    // British "and" before a final group under 100: "one thousand and five".
    const needAnd = o.and && i === 0 && groups[i] < 100 && words.length > 0;
    words.push((needAnd ? "and " : "") + under1000(groups[i], Boolean(o.and)) + (SCALES[i] ? ` ${SCALES[i]}` : ""));
  }
  return words.join(" ");
}

/** Any decimal string → words; digits after the point are read one by one. */
export function numberToWords(text: string, o: { and?: boolean } = {}): string {
  const t = text.trim().replace(/[,_\s]/g, "");
  const m = t.match(/^(-)?(\d+)(?:\.(\d+))?$/);
  if (!m) throw new Error("Enter a number like 1234 or 56.78.");
  let w = integerToWords(BigInt(m[2]), o);
  if (m[3]) w += " point " + Array.from(m[3], (d) => ONES[Number(d)]).join(" ");
  return (m[1] && /[1-9]/.test(t) ? "minus " : "") + w;
}

/* ---------------------------------- Amount in words ------------------------------ */

/** Indian numbering: crore (10^7), lakh (10^5), thousand, hundred. */
function indianWords(n: bigint): string {
  if (n === 0n) return "zero";
  const parts: string[] = [];
  const crore = n / 10000000n;
  let rest = n % 10000000n;
  if (crore) parts.push(`${crore >= 100n ? indianWords(crore) : integerToWords(crore)} crore`);
  const lakh = rest / 100000n;
  rest %= 100000n;
  if (lakh) parts.push(`${integerToWords(lakh)} lakh`);
  const thousand = rest / 1000n;
  rest %= 1000n;
  if (thousand) parts.push(`${integerToWords(thousand)} thousand`);
  if (rest) parts.push(integerToWords(rest));
  return parts.join(" ");
}

export const CURRENCIES = {
  USD: { major: ["dollar", "dollars"], minor: ["cent", "cents"], indian: false },
  EUR: { major: ["euro", "euros"], minor: ["cent", "cents"], indian: false },
  GBP: { major: ["pound", "pounds"], minor: ["penny", "pence"], indian: false },
  INR: { major: ["rupee", "rupees"], minor: ["paisa", "paise"], indian: true },
  AUD: { major: ["dollar", "dollars"], minor: ["cent", "cents"], indian: false },
  CAD: { major: ["dollar", "dollars"], minor: ["cent", "cents"], indian: false },
} as const;

/** Cheque wording: "One thousand two hundred thirty-four dollars and fifty-six cents only". */
export function amountInWords(text: string, cur: keyof typeof CURRENCIES, o: { only?: boolean; and?: boolean } = {}): string {
  const t = text.trim().replace(/[,_\s]/g, "").replace(/^[^\d-]+/, "");
  const m = t.match(/^(\d+)(?:\.(\d+))?$/);
  if (!m) throw new Error("Enter an amount like 1234.56 (no negative amounts on a cheque).");
  const c = CURRENCIES[cur];
  // Round to two decimals with integer maths (no float error).
  let major = BigInt(m[1]);
  const frac = (m[2] ?? "").padEnd(3, "0");
  let minor = Number(frac.slice(0, 2)) + (Number(frac[2]) >= 5 ? 1 : 0);
  if (minor === 100) {
    major += 1n;
    minor = 0;
  }
  const say = (n: bigint) => (c.indian ? indianWords(n) : integerToWords(n, { and: o.and }));
  let w = `${say(major)} ${major === 1n ? c.major[0] : c.major[1]}`;
  if (minor) w += ` and ${say(BigInt(minor))} ${minor === 1 ? c.minor[0] : c.minor[1]}`;
  if (o.only ?? true) w += " only";
  return w[0].toUpperCase() + w.slice(1);
}

/* ----------------------------------- Date helpers -------------------------------- */

const DAY = 86_400_000;
const WEEKDAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

/** "YYYY-MM-DD" → UTC midnight (ms). Calendar maths in UTC so daylight saving never shifts a day. */
export function parseYMD(s: string): number {
  const m = String(s).match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) throw new Error("Pick a date.");
  const t = Date.UTC(+m[1], +m[2] - 1, +m[3]);
  const d = new Date(t);
  if (d.getUTCMonth() !== +m[2] - 1) throw new Error("That date doesn't exist.");
  return t;
}
export const ymd = (t: number) => new Date(t).toISOString().slice(0, 10);
export const longDate = (t: number) => {
  const d = new Date(t);
  return `${WEEKDAYS[d.getUTCDay()]}, ${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]} ${d.getUTCFullYear()}`;
};
export const weekdayOf = (t: number) => WEEKDAYS[new Date(t).getUTCDay()];
const daysInMonth = (y: number, m: number) => new Date(Date.UTC(y, m + 1, 0)).getUTCDate();

/** Add calendar units; months/years clamp to the month's last day (Jan 31 + 1 month = Feb 28/29). */
export function addToDate(t: number, amount: number, unit: "days" | "weeks" | "months" | "years"): number {
  if (unit === "days") return t + amount * DAY;
  if (unit === "weeks") return t + amount * 7 * DAY;
  const d = new Date(t);
  const months = unit === "years" ? amount * 12 : amount;
  const total = d.getUTCFullYear() * 12 + d.getUTCMonth() + months;
  const y = Math.floor(total / 12);
  const m = total - y * 12;
  return Date.UTC(y, m, Math.min(d.getUTCDate(), daysInMonth(y, m)));
}

/** Whole years, months and days from a to b (a ≤ b): add whole months (clamped), then count the remaining days. */
export function diffYMD(a: number, b: number) {
  const A = new Date(a);
  const B = new Date(b);
  let months = (B.getUTCFullYear() - A.getUTCFullYear()) * 12 + (B.getUTCMonth() - A.getUTCMonth());
  if (addToDate(a, months, "months") > b) months--;
  const days = Math.round((b - addToDate(a, months, "months")) / DAY);
  return { years: Math.floor(months / 12), months: months % 12, days };
}

export const plural = (n: number, w: string) => `${fmt(n)} ${w}${Math.abs(n) === 1 ? "" : "s"}`;

/* --------------------------------- Business days --------------------------------- */

export type WeekendPattern = "sat-sun" | "fri-sat" | "sun" | "none";
const WEEKEND: Record<WeekendPattern, number[]> = { "sat-sun": [0, 6], "fri-sat": [5, 6], sun: [0], none: [] };

/** Days from a to b inclusive that are not weekend days or listed holidays (YYYY-MM-DD set). */
export function countBusinessDays(a: number, b: number, pattern: WeekendPattern = "sat-sun", holidays: Set<string> = new Set()) {
  const [lo, hi] = a <= b ? [a, b] : [b, a];
  const weekend = WEEKEND[pattern];
  let work = 0;
  let weekendDays = 0;
  let holidayDays = 0;
  for (let t = lo; t <= hi; t += 86_400_000) {
    if (weekend.includes(new Date(t).getUTCDay())) weekendDays++;
    else if (holidays.has(ymd(t))) holidayDays++;
    else work++;
  }
  return { work, weekendDays, holidayDays, total: Math.round((hi - lo) / 86_400_000) + 1 };
}

/** Holiday dates from free text (one per line or comma-separated, YYYY-MM-DD). */
export function parseHolidays(text: string): { set: Set<string>; invalid: string[] } {
  const set = new Set<string>();
  const invalid: string[] = [];
  for (const p of text.split(/[\s,;]+/).filter(Boolean)) {
    try {
      set.add(ymd(parseYMD(p)));
    } catch {
      invalid.push(p);
    }
  }
  return { set, invalid };
}

/* ---------------------------------- Week number ---------------------------------- */

/** ISO 8601 week: weeks start Monday; week 1 contains the year's first Thursday. */
export function isoWeek(t: number) {
  const d = new Date(t);
  const day = (d.getUTCDay() + 6) % 7; // Mon=0
  const thursday = t + (3 - day) * DAY;
  const year = new Date(thursday).getUTCFullYear();
  const week = 1 + Math.floor((thursday - Date.UTC(year, 0, 1)) / (7 * DAY));
  return { year, week, weekday: day + 1, monday: t - day * DAY };
}

export const dayOfYear = (t: number) => Math.round((t - Date.UTC(new Date(t).getUTCFullYear(), 0, 1)) / DAY) + 1;
export const isLeapYear = (y: number) => (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0;

/* --------------------------------- Time zone helpers ----------------------------- */

export const TIME_ZONES = [
  "UTC", "Europe/London", "Europe/Dublin", "Europe/Lisbon", "Europe/Paris", "Europe/Berlin", "Europe/Madrid", "Europe/Rome",
  "Europe/Amsterdam", "Europe/Stockholm", "Europe/Warsaw", "Europe/Athens", "Europe/Istanbul", "Europe/Moscow",
  "Africa/Cairo", "Africa/Lagos", "Africa/Nairobi", "Africa/Johannesburg", "Asia/Dubai", "Asia/Karachi", "Asia/Kolkata",
  "Asia/Kathmandu", "Asia/Dhaka", "Asia/Bangkok", "Asia/Jakarta", "Asia/Singapore", "Asia/Shanghai", "Asia/Hong_Kong",
  "Asia/Manila", "Asia/Seoul", "Asia/Tokyo", "Australia/Perth", "Australia/Adelaide", "Australia/Sydney",
  "Pacific/Auckland", "Pacific/Honolulu", "America/Anchorage", "America/Los_Angeles", "America/Denver", "America/Phoenix",
  "America/Chicago", "America/Mexico_City", "America/New_York", "America/Toronto", "America/Bogota", "America/Lima",
  "America/Santiago", "America/Sao_Paulo", "America/Argentina/Buenos_Aires",
];
export const zoneLabel = (z: string) => (z === "UTC" ? "UTC" : z.split("/").pop()!.replace(/_/g, " ") + ` (${z.split("/")[0]})`);

/** Offset of a zone from UTC at instant t, in minutes (e.g. +330 for India). */
export function zoneOffset(t: number, zone: string): number {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat("en-US", { timeZone: zone, hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit" })
      .formatToParts(new Date(t))
      .map((p) => [p.type, p.value])
  );
  const asUtc = Date.UTC(+parts.year, +parts.month - 1, +parts.day, +parts.hour, +parts.minute, +parts.second);
  return Math.round((asUtc - Math.floor(t / 1000) * 1000) / 60000);
}

/** Wall-clock "YYYY-MM-DDTHH:mm" in `zone` → UTC instant. Refined once to land correctly around DST changes. */
export function zonedToUtc(local: string, zone: string): number {
  const m = local.match(/^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::(\d{2}))?$/);
  if (!m) throw new Error("Pick a date and time.");
  const guess = Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4], +m[5], +(m[6] ?? 0));
  let t = guess - zoneOffset(guess, zone) * 60000;
  const off2 = zoneOffset(t, zone);
  t = guess - off2 * 60000;
  return t;
}

export const offsetString = (mins: number, colon = true) => {
  const s = mins < 0 ? "-" : "+";
  const a = Math.abs(mins);
  return `${s}${String(Math.floor(a / 60)).padStart(2, "0")}${colon ? ":" : ""}${String(a % 60).padStart(2, "0")}`;
};

/** "Sunday, 15 March 2026, 09:30" in a zone. */
export const formatInZone = (t: number, zone: string) =>
  new Intl.DateTimeFormat("en-GB", { timeZone: zone, weekday: "long", day: "numeric", month: "long", year: "numeric", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(new Date(t));

/** ISO 8601 with the zone's offset, e.g. 2026-03-15T15:00:00+05:30. */
export function isoInZone(t: number, zone: string): string {
  const off = zoneOffset(t, zone);
  const shifted = new Date(Math.floor(t / 1000) * 1000 + off * 60000).toISOString().slice(0, 19);
  return off === 0 && zone === "UTC" ? `${shifted}Z` : `${shifted}${offsetString(off)}`;
}

/* ---------------------------------- Relative time -------------------------------- */

const REL_UNITS: [Intl.RelativeTimeFormatUnit, number][] = [
  ["year", 365.2425 * DAY], ["month", 30.436875 * DAY], ["week", 7 * DAY], ["day", DAY], ["hour", 3_600_000], ["minute", 60_000], ["second", 1000],
];

/** "3 days ago" / "in 2 hours" using the largest whole unit, via Intl.RelativeTimeFormat. */
export function relativeTime(t: number, now: number, locale = "en"): string {
  const diff = t - now;
  const rtf = new Intl.RelativeTimeFormat(locale, { numeric: "auto" });
  for (const [unit, ms] of REL_UNITS) if (Math.abs(diff) >= ms || unit === "second") return rtf.format(Math.round(diff / ms), unit);
  return rtf.format(0, "second");
}

/** Exact gap split into days, hours, minutes and seconds. */
export function splitDuration(ms: number) {
  const s = Math.floor(Math.abs(ms) / 1000);
  return { days: Math.floor(s / 86400), hours: Math.floor((s % 86400) / 3600), minutes: Math.floor((s % 3600) / 60), seconds: s % 60 };
}

/* -------------------------------- Duration calculator ---------------------------- */

/** Parse one duration in seconds: "1h 30m", "2:20:00", "45:10", "90m", "1.5h", "2d 4h", "PT1H30M", or a bare number of minutes. */
export function parseDuration(text: string): number {
  const t = text.trim();
  if (!t) throw new Error("Empty duration.");
  let m = t.match(/^-?P(?:(\d+(?:\.\d+)?)D)?(?:T(?:(\d+(?:\.\d+)?)H)?(?:(\d+(?:\.\d+)?)M)?(?:(\d+(?:\.\d+)?)S)?)?$/i);
  if (m && /\d/.test(t)) return ((+(m[1] ?? 0)) * 86400 + (+(m[2] ?? 0)) * 3600 + (+(m[3] ?? 0)) * 60 + +(m[4] ?? 0)) * (t.startsWith("-") ? -1 : 1);
  m = t.match(/^(-)?(\d+):(\d{1,2})(?::(\d{1,2}(?:\.\d+)?))?$/);
  if (m) {
    const secs = m[4] !== undefined ? +m[2] * 3600 + +m[3] * 60 + +m[4] : +m[2] * 60 + +m[3]; // h:mm:ss or mm:ss
    return m[1] ? -secs : secs;
  }
  if (/^-?\d+(\.\d+)?$/.test(t)) return Number(t) * 60; // bare number = minutes
  const unit: Record<string, number> = { d: 86400, day: 86400, days: 86400, h: 3600, hr: 3600, hrs: 3600, hour: 3600, hours: 3600, m: 60, min: 60, mins: 60, minute: 60, minutes: 60, s: 1, sec: 1, secs: 1, second: 1, seconds: 1, w: 604800, week: 604800, weeks: 604800 };
  const neg = t.startsWith("-");
  const body = neg ? t.slice(1) : t;
  let total = 0;
  let matched = "";
  for (const p of body.matchAll(/(\d+(?:\.\d+)?)\s*([a-z]+)/gi)) {
    const f = unit[p[2].toLowerCase()];
    if (!f) throw new Error(`Unknown unit “${p[2]}” in “${t}”.`);
    total += Number(p[1]) * f;
    matched += p[0];
  }
  if (!matched || matched.replace(/\s/g, "").length !== body.replace(/[\s,]|and/gi, "").length) throw new Error(`Couldn't read “${t}”. Try 1h 30m, 2:20:00 or 90m.`);
  return neg ? -total : total;
}

/** 5400 → "1:30:00". */
export const hms = (secs: number) => {
  const s = Math.round(Math.abs(secs));
  return `${secs < 0 ? "-" : ""}${Math.floor(s / 3600)}:${String(Math.floor((s % 3600) / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;
};

/** 5400 → "PT1H30M". */
export function isoDuration(secs: number): string {
  let s = Math.round(Math.abs(secs));
  const d = Math.floor(s / 86400);
  s %= 86400;
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  const time = `${h ? `${h}H` : ""}${m ? `${m}M` : ""}${sec ? `${sec}S` : ""}`;
  return `${secs < 0 ? "-" : ""}P${d ? `${d}D` : ""}${time ? `T${time}` : d ? "" : "T0S"}`;
}

/* --------------------------------- Money & finance -------------------------------- */

export const CURRENCY_SYMBOLS: Record<string, string> = { USD: "$", EUR: "€", GBP: "£", INR: "₹", JPY: "¥", none: "" };

/** Money with 2 decimals; rupees use Indian grouping (12,34,567.00). */
export function money(n: number, cur = "USD"): string {
  if (!Number.isFinite(n)) return "—";
  const locale = cur === "INR" ? "en-IN" : "en-US";
  const digits = cur === "JPY" ? 0 : 2;
  const s = Math.abs(n).toLocaleString(locale, { minimumFractionDigits: digits, maximumFractionDigits: digits });
  return `${n < 0 ? "−" : ""}${CURRENCY_SYMBOLS[cur] ?? ""}${s}`;
}

/** Compound growth of a principal with optional end-of-month contributions. freq = compounding periods per year (0 = continuous). */
export function compoundGrowth(principal: number, ratePct: number, years: number, freq: number, monthly = 0) {
  const r = ratePct / 100;
  // Effective monthly growth factor matching the compounding frequency.
  const monthFactor = freq === 0 ? Math.exp(r / 12) : Math.pow(1 + r / freq, freq / 12);
  const rows: { year: number; contributions: number; interest: number; balance: number }[] = [];
  let balance = principal;
  let contributed = principal;
  const months = Math.round(years * 12);
  for (let m = 1; m <= months; m++) {
    balance = balance * monthFactor + monthly;
    contributed += monthly;
    if (m % 12 === 0 || m === months) rows.push({ year: Math.ceil(m / 12), contributions: contributed, interest: balance - contributed, balance });
  }
  return { balance, contributed, interest: balance - contributed, rows };
}

/** Level payment for a loan; falls back to principal ÷ months at 0% interest. */
export function loanPayment(principal: number, annualRatePct: number, months: number): number {
  const i = annualRatePct / 100 / 12;
  if (months <= 0) return NaN;
  if (i === 0) return principal / months;
  return (principal * i) / (1 - Math.pow(1 + i, -months));
}

/** Month-by-month amortization; `extra` is an optional extra principal payment each month. */
export function amortize(principal: number, annualRatePct: number, months: number, extra = 0) {
  const i = annualRatePct / 100 / 12;
  const pay = loanPayment(principal, annualRatePct, months);
  let bal = principal;
  let totalInterest = 0;
  const schedule: { month: number; payment: number; principal: number; interest: number; balance: number }[] = [];
  for (let m = 1; bal > 0.005 && m <= months * 2; m++) {
    const interest = bal * i;
    let princ = pay - interest + extra;
    if (princ > bal) princ = bal;
    bal -= princ;
    totalInterest += interest;
    schedule.push({ month: m, payment: princ + interest, principal: princ, interest, balance: Math.max(bal, 0) });
  }
  return { payment: pay, totalInterest, totalPaid: principal + totalInterest, months: schedule.length, schedule };
}

/** Group a monthly schedule by year for display. */
export const yearlyRows = (s: { month: number; payment: number; principal: number; interest: number; balance: number }[], cur: string) => {
  const out: string[][] = [];
  for (let y = 0; y * 12 < s.length; y++) {
    const part = s.slice(y * 12, y * 12 + 12);
    out.push([String(y + 1), money(part.reduce((a, r) => a + r.principal, 0), cur), money(part.reduce((a, r) => a + r.interest, 0), cur), money(part[part.length - 1].balance, cur)]);
  }
  return out;
};

/* ------------------------------------ Health ------------------------------------- */

/** WHO adult BMI categories. */
export function bmiCategory(bmi: number): string {
  if (bmi < 16) return "Severely underweight";
  if (bmi < 18.5) return "Underweight";
  if (bmi < 25) return "Healthy weight";
  if (bmi < 30) return "Overweight";
  if (bmi < 35) return "Obesity class I";
  if (bmi < 40) return "Obesity class II";
  return "Obesity class III";
}

/** Mifflin–St Jeor basal metabolic rate, kcal/day. */
export const bmrMifflin = (sex: "male" | "female", kg: number, cm: number, age: number) =>
  10 * kg + 6.25 * cm - 5 * age + (sex === "male" ? 5 : -161);

/* ---------------------------------- Unit price ----------------------------------- */

/** Lines of "name, price, quantity"; returns the price per unit for each, best first. */
export function compareUnitPrices(text: string) {
  const items: { name: string; price: number; qty: number; per: number }[] = [];
  const bad: number[] = [];
  text.split(/\r?\n/).forEach((line, i) => {
    if (!line.trim()) return;
    const parts = line.split(/[,;\t]/).map((p) => p.trim());
    if (parts.length < 3) return bad.push(i + 1);
    const price = Number(parts[parts.length - 2].replace(/[^\d.]/g, ""));
    const qty = Number(parts[parts.length - 1].replace(/[^\d.]/g, ""));
    if (!(price >= 0) || !(qty > 0)) return bad.push(i + 1);
    items.push({ name: parts.slice(0, -2).join(", ") || `Item ${i + 1}`, price, qty, per: price / qty });
  });
  return { items: [...items].sort((a, b) => a.per - b.per), bad };
}

/* ------------------------------------- Random ------------------------------------ */

/** Uniform integer in [0, max) from the Web Crypto API, without modulo bias. */
export function randInt(max: number): number {
  if (max <= 1) return 0;
  const c = globalThis.crypto;
  if (!c?.getRandomValues) return Math.floor(Math.random() * max);
  const limit = Math.floor(0x100000000 / max) * max;
  const buf = new Uint32Array(1);
  do c.getRandomValues(buf);
  while (buf[0] >= limit);
  return buf[0] % max;
}

/** Uniform integer in [lo, hi] inclusive (handles ranges beyond 2^32 by combining draws). */
export function randRange(lo: number, hi: number): number {
  const span = hi - lo + 1;
  if (span <= 0x100000000) return lo + randInt(span);
  const hiPart = randInt(Math.ceil(span / 0x100000000));
  const v = hiPart * 0x100000000 + randInt(0x100000000);
  return v < span ? lo + v : randRange(lo, hi);
}

/** Dice notation like "3d6+2", "d20", "2d10-1". */
export function rollDice(notation: string) {
  const m = notation.trim().toLowerCase().replace(/\s/g, "").match(/^(\d*)d(\d+)([+-]\d+)?$/);
  if (!m) throw new Error("Use dice notation like 2d6, d20 or 3d8+2.");
  const count = m[1] ? Number(m[1]) : 1;
  const sides = Number(m[2]);
  const mod = m[3] ? Number(m[3]) : 0;
  if (count < 1 || count > 100) throw new Error("Roll between 1 and 100 dice at once.");
  if (sides < 2 || sides > 1000) throw new Error("Dice need between 2 and 1000 sides.");
  const rolls = Array.from({ length: count }, () => 1 + randInt(sides));
  return { rolls, mod, total: rolls.reduce((a, b) => a + b, 0) + mod, min: count + mod, max: count * sides + mod };
}

/* --------------------------------- Random names ---------------------------------- */

const FIRST = "Ava Liam Mia Noah Zara Omar Lena Kai Nora Leo Ivy Ravi Sofia Mateo Amara Yuki Elena Hugo Aisha Felix Maya Ethan Chloe Arjun Lucia Theo Nia Samuel Freya Diego Hana Oscar Leila Jonah Priya Elias Clara Malik Ines Rafael".split(" ");
const LAST = "Smith Garcia Chen Patel Müller Kim Rossi Silva Nguyen Haddad Okafor Novak Tanaka Kowalski Johansson Dubois Martin Singh Ali Cohen Brown Lopez Ivanova Murphy Costa Andersen Yilmaz Rahman Moreau Fischer".split(" ");
const ADJ = "swift quiet bright clever brave sunny lucky calm bold gentle cosmic misty silver golden rapid tiny wild happy frosty noble".split(" ");
const NOUN = "otter falcon maple river comet panda tiger cedar harbor pixel lantern fox willow raven summit meadow ember orbit badger koala".split(" ");

const pick = <T,>(a: T[]) => a[randInt(a.length)];

export function randomName(kind: "full" | "first" | "username" | "email"): string {
  const f = pick(FIRST);
  const l = pick(LAST);
  if (kind === "first") return f;
  if (kind === "username") return `${pick(ADJ)}_${pick(NOUN)}${randInt(100)}`;
  if (kind === "email")
    return `${f}.${l}`.toLowerCase().normalize("NFKD").replace(/[̀-ͯ]/g, "").replace(/[^a-z.]/g, "") + "@example.com";
  return `${f} ${l}`;
}

/* --------------------------------- Random colours -------------------------------- */

export const toHex = (r: number, g: number, b: number) => "#" + [r, g, b].map((x) => x.toString(16).padStart(2, "0")).join("");

export function rgbToHslTriple(r: number, g: number, b: number): [number, number, number] {
  const [R, G, B] = [r / 255, g / 255, b / 255];
  const max = Math.max(R, G, B);
  const min = Math.min(R, G, B);
  const l = (max + min) / 2;
  if (max === min) return [0, 0, Math.round(l * 100)];
  const d = max - min;
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  const h = max === R ? (G - B) / d + (G < B ? 6 : 0) : max === G ? (B - R) / d + 2 : (R - G) / d + 4;
  return [Math.round(h * 60), Math.round(s * 100), Math.round(l * 100)];
}

export function hslToRgb(h: number, s: number, l: number): [number, number, number] {
  const S = s / 100;
  const L = l / 100;
  const k = (n: number) => (n + h / 30) % 12;
  const a = S * Math.min(L, 1 - L);
  const f = (n: number) => L - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)));
  return [Math.round(f(0) * 255), Math.round(f(8) * 255), Math.round(f(4) * 255)];
}

/** Random colour: fully random, or constrained to a pleasant pastel/vivid/dark band. */
export function randomColor(style: "any" | "pastel" | "vivid" | "dark"): [number, number, number] {
  if (style === "any") return [randInt(256), randInt(256), randInt(256)];
  const h = randInt(360);
  const [s, l] = style === "pastel" ? [55 + randInt(30), 78 + randInt(10)] : style === "vivid" ? [75 + randInt(25), 45 + randInt(12)] : [40 + randInt(40), 18 + randInt(14)];
  return hslToRgb(h, s, l);
}

/* ----------------------------- Stopwatch / timers --------------------------------- */

/** 754321 → "12:34.32" (mm:ss.cc), or "1:02:34.32" past an hour. */
export function clockFormat(ms: number, centis = true): string {
  const total = Math.max(0, Math.floor(ms));
  const h = Math.floor(total / 3_600_000);
  const m = Math.floor((total % 3_600_000) / 60_000);
  const s = Math.floor((total % 60_000) / 1000);
  const c = Math.floor((total % 1000) / 10);
  const base = `${h ? `${h}:${String(m).padStart(2, "0")}` : String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
  return centis ? `${base}.${String(c).padStart(2, "0")}` : base;
}

/** Laps from cumulative lap times: each lap's split, plus which are fastest and slowest. */
export function lapTable(cumulative: number[]) {
  const splits = cumulative.map((t, i) => t - (i ? cumulative[i - 1] : 0));
  const best = splits.length > 1 ? Math.min(...splits) : NaN;
  const worst = splits.length > 1 ? Math.max(...splits) : NaN;
  return splits.map((split, i) => ({ lap: i + 1, split, total: cumulative[i], best: split === best, worst: split === worst }));
}

export type PomodoroPhase = "focus" | "short" | "long";

/** Next Pomodoro phase: focus → short break, and every `every`th focus → long break. */
export function nextPomodoro(phase: PomodoroPhase, completedFocus: number, every = 4): { phase: PomodoroPhase; completedFocus: number } {
  if (phase !== "focus") return { phase: "focus", completedFocus };
  const done = completedFocus + 1;
  return { phase: done % every === 0 ? "long" : "short", completedFocus: done };
}

/* ------------------------------------ Barcodes ----------------------------------- */

/** Code 128 bar/space widths for values 0–106 (103–105 = Start A/B/C, 106 = Stop). */
const C128 =
  "212222 222122 222221 121223 121322 131222 122213 122312 132212 221213 221312 231212 112232 122132 122231 113222 123122 123221 223211 221132 221231 213212 223112 312131 311222 321122 321221 312212 322112 322211 212123 212321 232121 111323 131123 131321 112313 132113 132311 211313 231113 231311 112133 112331 132131 113123 113321 133121 313121 211331 231131 213113 213311 213131 311123 311321 331121 312113 312311 332111 314111 221411 431111 111224 111422 121124 121421 141122 141221 112214 112412 122114 122411 142112 142211 241211 221114 413111 241112 134111 111242 121142 121241 114212 124112 124211 411212 421112 421211 212141 214121 412121 111143 111341 131141 114113 114311 411113 411311 113141 114131 311141 411131 211412 211214 211232 2331112".split(
    " "
  );
export const CODE128_TABLE = C128;

const widthsToModules = (w: string) =>
  Array.from(w, (d, i) => (i % 2 === 0 ? "1" : "0").repeat(Number(d))).join("");

/** Code 128: Code C for all-digit even-length data, otherwise Code B (printable ASCII). */
export function encodeCode128(data: string): { modules: string; codes: number[] } {
  if (!data) throw new Error("Enter some text to encode.");
  const useC = /^\d+$/.test(data) && data.length % 2 === 0 && data.length >= 2;
  const codes: number[] = [useC ? 105 : 104];
  if (useC) for (let i = 0; i < data.length; i += 2) codes.push(Number(data.slice(i, i + 2)));
  else
    for (const ch of data) {
      const c = ch.charCodeAt(0);
      if (c < 32 || c > 127) throw new Error(`Code 128 can't encode “${ch}”. Use plain letters, digits and symbols.`);
      codes.push(c - 32);
    }
  const check = codes.reduce((sum, v, i) => sum + v * (i === 0 ? 1 : i), 0) % 103;
  codes.push(check, 106);
  return { modules: codes.map((c) => widthsToModules(C128[c])).join(""), codes };
}

const EAN_L = ["0001101", "0011001", "0010011", "0111101", "0100011", "0110001", "0101111", "0111011", "0110111", "0001011"];
const EAN_G = EAN_L.map((p) => Array.from(p, (b) => (b === "1" ? "0" : "1")).reverse().join(""));
const EAN_R = EAN_L.map((p) => Array.from(p, (b) => (b === "1" ? "0" : "1")).join(""));
const EAN_PARITY = ["LLLLLL", "LLGLGG", "LLGGLG", "LLGGGL", "LGLLGG", "LGGLLG", "LGGGLL", "LGLGLG", "LGLGGL", "LGGLGL"];

/** GS1 check digit for EAN/UPC: weights 3,1 from the right of the data digits. */
export const gs1CheckDigit = (digits: string) =>
  (10 - (Array.from(digits).reverse().reduce((s, d, i) => s + Number(d) * (i % 2 === 0 ? 3 : 1), 0) % 10)) % 10;

/** Normalize to the full number with check digit; validates a given check digit. */
export function withCheckDigit(input: string, len: number, name: string): string {
  const d = input.replace(/[\s-]/g, "");
  if (!/^\d+$/.test(d) || (d.length !== len - 1 && d.length !== len)) throw new Error(`${name} needs ${len - 1} digits (or ${len} with the check digit).`);
  const body = d.slice(0, len - 1);
  const check = gs1CheckDigit(body);
  if (d.length === len && Number(d[len - 1]) !== check) throw new Error(`The check digit should be ${check}, not ${d[len - 1]}. Check the number for typos.`);
  return body + check;
}

export function encodeEAN13(input: string): { modules: string; text: string } {
  const n = withCheckDigit(input, 13, "EAN-13");
  const parity = EAN_PARITY[Number(n[0])];
  let m = "101";
  for (let i = 1; i <= 6; i++) m += (parity[i - 1] === "L" ? EAN_L : EAN_G)[Number(n[i])];
  m += "01010";
  for (let i = 7; i <= 12; i++) m += EAN_R[Number(n[i])];
  return { modules: m + "101", text: n };
}

/** UPC-A is EAN-13 with a leading 0. */
export function encodeUPCA(input: string): { modules: string; text: string } {
  const n = withCheckDigit(input, 12, "UPC-A");
  return { modules: encodeEAN13("0" + n).modules, text: n };
}

export function encodeEAN8(input: string): { modules: string; text: string } {
  const n = withCheckDigit(input, 8, "EAN-8");
  let m = "101";
  for (let i = 0; i < 4; i++) m += EAN_L[Number(n[i])];
  m += "01010";
  for (let i = 4; i < 8; i++) m += EAN_R[Number(n[i])];
  return { modules: m + "101", text: n };
}

const C39_CHARS = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ-. $/+%";
/** Code 39 patterns (n = narrow, w = wide), bars and spaces alternating, in C39_CHARS order then '*'. */
const C39 =
  "nnnwwnwnn wnnwnnnnw nnwwnnnnw wnwwnnnnn nnnwwnnnw wnnwwnnnn nnwwwnnnn nnnwnnwnw wnnwnnwnn nnwwnnwnn wnnnnwnnw nnwnnwnnw wnwnnwnnn nnnnwwnnw wnnnwwnnn nnwnwwnnn nnnnnwwnw wnnnnwwnn nnwnnwwnn nnnnwwwnn wnnnnnnww nnwnnnnww wnwnnnnwn nnnnwnnww wnnnwnnwn nnwnwnnwn nnnnnnwww wnnnnnwwn nnwnnnwwn nnnnwnwwn wwnnnnnnw nwwnnnnnw wwwnnnnnn nwnnwnnnw wwnnwnnnn nwwnwnnnn nwnnnnwnw wwnnnnwnn nwwnnnwnn nwnwnwnnn nwnwnnnwn nwnnnwnwn nnnwnwnwn nwnnwnwnn".split(" ");

export function encodeCode39(data: string, checksum = false): { modules: string; text: string } {
  const t = data.toUpperCase();
  if (!t) throw new Error("Enter some text to encode.");
  for (const ch of t) if (!C39_CHARS.includes(ch)) throw new Error(`Code 39 can't encode “${ch}”. Use A–Z, 0–9, space and - . $ / + %.`);
  let full = t;
  if (checksum) full += C39_CHARS[Array.from(t).reduce((s, ch) => s + C39_CHARS.indexOf(ch), 0) % 43];
  const pat = (ch: string) => C39[ch === "*" ? 43 : C39_CHARS.indexOf(ch)];
  const enc = (p: string) => Array.from(p, (w, i) => (i % 2 === 0 ? "1" : "0").repeat(w === "w" ? 3 : 1)).join("");
  const modules = ["*", ...full, "*"].map((ch) => enc(pat(ch))).join("0");
  return { modules, text: full };
}

const escapeXml = (s: string) => s.replace(/[<>&"']/g, (c) => ({ "<": "&lt;", ">": "&gt;", "&": "&amp;", '"': "&quot;", "'": "&#39;" })[c]!);

/** Render a module string ("1" = bar) as an SVG with quiet zones and optional text below. */
export function barcodeSvg(modules: string, o: { text?: string; moduleWidth?: number; height?: number; quiet?: number } = {}): string {
  const mw = o.moduleWidth ?? 2;
  const h = o.height ?? 80;
  const q = (o.quiet ?? 10) * mw;
  const textH = o.text ? 22 : 0;
  const w = modules.length * mw + q * 2;
  let rects = "";
  for (let i = 0; i < modules.length; ) {
    if (modules[i] === "1") {
      let j = i;
      while (modules[j] === "1") j++;
      rects += `<rect x="${q + i * mw}" y="8" width="${(j - i) * mw}" height="${h}"/>`;
      i = j;
    } else i++;
  }
  const text = o.text ? `<text x="${w / 2}" y="${h + 8 + 18}" text-anchor="middle" font-family="ui-monospace,Menlo,monospace" font-size="16">${escapeXml(o.text)}</text>` : "";
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h + 16 + textH}" viewBox="0 0 ${w} ${h + 16 + textH}" role="img" aria-label="Barcode"><rect width="100%" height="100%" fill="#fff"/><g fill="#000">${rects}</g>${text}</svg>`;
}

/* ------------------------------------ QR payloads -------------------------------- */

/** Escape \ ; , : " for Wi-Fi QR fields. */
const wifiEscape = (s: string) => s.replace(/([\\;,:"])/g, "\\$1");

/** The WIFI: payload phone cameras understand. */
export function wifiPayload(o: { ssid: string; password: string; security: "WPA" | "WEP" | "nopass"; hidden?: boolean }): string {
  if (!o.ssid) throw new Error("Enter the network name (SSID).");
  if (o.security !== "nopass" && !o.password) throw new Error("Enter the Wi-Fi password, or choose “No password”.");
  return `WIFI:T:${o.security};S:${wifiEscape(o.ssid)};${o.security !== "nopass" ? `P:${wifiEscape(o.password)};` : ""}${o.hidden ? "H:true;" : ""};`;
}

/** Escape text for a vCard 3.0 value. */
const vEsc = (s: string) => s.replace(/\\/g, "\\\\").replace(/\n/g, "\\n").replace(/([,;])/g, "\\$1");

export interface Contact {
  first: string;
  last: string;
  org?: string;
  title?: string;
  phone?: string;
  email?: string;
  website?: string;
  street?: string;
  city?: string;
  region?: string;
  postcode?: string;
  country?: string;
}

/** A vCard 3.0 business card (the version phone contacts apps read most reliably). */
export function vcardPayload(c: Contact): string {
  if (!c.first && !c.last && !c.org) throw new Error("Enter at least a name or a company.");
  const lines = ["BEGIN:VCARD", "VERSION:3.0", `N:${vEsc(c.last)};${vEsc(c.first)};;;`, `FN:${vEsc([c.first, c.last].filter(Boolean).join(" ") || c.org || "")}`];
  if (c.org) lines.push(`ORG:${vEsc(c.org)}`);
  if (c.title) lines.push(`TITLE:${vEsc(c.title)}`);
  if (c.phone) lines.push(`TEL;TYPE=CELL:${c.phone.replace(/[^\d+]/g, "")}`);
  if (c.email) lines.push(`EMAIL:${c.email.trim()}`);
  if (c.website) lines.push(`URL:${c.website.trim()}`);
  if (c.street || c.city || c.region || c.postcode || c.country)
    lines.push(`ADR;TYPE=WORK:;;${[c.street, c.city, c.region, c.postcode, c.country].map((x) => vEsc(x ?? "")).join(";")}`);
  lines.push("END:VCARD");
  return lines.join("\r\n");
}

/** QR code as SVG markup (qrcode library, loaded on demand). */
export async function qrSvg(payload: string, ecl: "L" | "M" | "Q" | "H" = "M"): Promise<string> {
  const QR = (await import("qrcode")).default;
  return QR.toString(payload, { type: "svg", errorCorrectionLevel: ecl, margin: 2, width: 280, color: { dark: "#000000", light: "#ffffff" } });
}

/* ------------------------------- Expression evaluator ----------------------------- */

type Tok = { t: "num"; v: number } | { t: "op"; v: string } | { t: "fn"; v: string } | { t: "lp" } | { t: "rp" } | { t: "comma" } | { t: "bang" };

const FUNCS: Record<string, number> = {
  sin: 1, cos: 1, tan: 1, asin: 1, acos: 1, atan: 1, sinh: 1, cosh: 1, tanh: 1, ln: 1, log: 1, log2: 1,
  sqrt: 1, cbrt: 1, abs: 1, exp: 1, floor: 1, ceil: 1, round: 1, ncr: 2, npr: 2,
};

export interface EvalOptions {
  degrees?: boolean;
  ans?: number;
}

function tokenize(src: string, o: EvalOptions): Tok[] {
  const s = src.replace(/\s+/g, "").replace(/×/g, "*").replace(/÷/g, "/").replace(/−/g, "-").replace(/π/g, "pi").replace(/√/g, "sqrt");
  const out: Tok[] = [];
  let i = 0;
  const prevIsValue = () => {
    const p = out[out.length - 1];
    return p && (p.t === "num" || p.t === "rp" || p.t === "bang");
  };
  while (i < s.length) {
    const ch = s[i];
    const num = s.slice(i).match(/^(\d+\.?\d*|\.\d+)(e[+-]?\d+)?/i);
    if (num) {
      if (prevIsValue()) out.push({ t: "op", v: "*" });
      out.push({ t: "num", v: Number(num[0]) });
      i += num[0].length;
      continue;
    }
    // Names are letters only (so √9 → sqrt9 reads as sqrt 9); log2 is the one name with a digit.
    const word = s.slice(i).match(/^log2(?=\()|^[a-z]+/i);
    if (word) {
      const w = word[0].toLowerCase();
      if (prevIsValue()) out.push({ t: "op", v: "*" });
      if (w === "pi") out.push({ t: "num", v: Math.PI });
      else if (w === "e") out.push({ t: "num", v: Math.E });
      else if (w === "ans") out.push({ t: "num", v: o.ans ?? 0 });
      else if (w in FUNCS) out.push({ t: "fn", v: w });
      else throw new Error(`Unknown name “${word[0]}”.`);
      i += word[0].length;
      continue;
    }
    if (ch === "(") {
      if (prevIsValue()) out.push({ t: "op", v: "*" });
      out.push({ t: "lp" });
    } else if (ch === ")") out.push({ t: "rp" });
    else if (ch === ",") out.push({ t: "comma" });
    else if (ch === "!") out.push({ t: "bang" });
    else if ("+-*/^%".includes(ch)) {
      // Unary minus/plus at the start or after an operator or "(".
      if ((ch === "-" || ch === "+") && !prevIsValue()) out.push({ t: "op", v: ch === "-" ? "neg" : "pos" });
      else out.push({ t: "op", v: ch });
    } else throw new Error(`Unexpected “${ch}”.`);
    i++;
  }
  return out;
}

const PREC: Record<string, number> = { "+": 1, "-": 1, "*": 2, "/": 2, "%": 2, neg: 3, pos: 3, "^": 4 };
const RIGHT = new Set(["^", "neg", "pos"]);

const factorialNum = (n: number) => {
  if (!Number.isInteger(n) || n < 0) throw new Error("Factorial needs a whole number of 0 or more.");
  if (n > 170) return Infinity;
  let r = 1;
  for (let k = 2; k <= n; k++) r *= k;
  return r;
};

/** Evaluate a maths expression (no eval). Precedence: ^ (right-assoc) > unary − > × ÷ % > + −; "!" is postfix. */
export function evaluate(src: string, o: EvalOptions = {}): number {
  const toks = tokenize(src, o);
  if (!toks.length) throw new Error("Enter an expression.");
  const outQ: Tok[] = [];
  const ops: Tok[] = [];
  for (const tk of toks) {
    if (tk.t === "num" || tk.t === "bang") outQ.push(tk);
    else if (tk.t === "fn") ops.push(tk);
    else if (tk.t === "comma") {
      while (ops.length && ops[ops.length - 1].t !== "lp") outQ.push(ops.pop()!);
    } else if (tk.t === "op") {
      while (ops.length) {
        const top = ops[ops.length - 1];
        if (top.t === "fn" || (top.t === "op" && (PREC[top.v] > PREC[tk.v] || (PREC[top.v] === PREC[tk.v] && !RIGHT.has(tk.v))))) outQ.push(ops.pop()!);
        else break;
      }
      ops.push(tk);
    } else if (tk.t === "lp") ops.push(tk);
    else if (tk.t === "rp") {
      while (ops.length && ops[ops.length - 1].t !== "lp") outQ.push(ops.pop()!);
      if (!ops.length) throw new Error("A closing bracket has no matching opening bracket.");
      ops.pop();
      if (ops.length && ops[ops.length - 1].t === "fn") outQ.push(ops.pop()!);
    }
  }
  while (ops.length) {
    const top = ops.pop()!;
    if (top.t === "lp") throw new Error("An opening bracket is never closed.");
    outQ.push(top);
  }
  const st: number[] = [];
  const toRad = (x: number) => (o.degrees ? (x * Math.PI) / 180 : x);
  const fromRad = (x: number) => (o.degrees ? (x * 180) / Math.PI : x);
  const pop = () => {
    if (!st.length) throw new Error("The expression is incomplete.");
    return st.pop()!;
  };
  for (const tk of outQ) {
    if (tk.t === "num") st.push(tk.v);
    else if (tk.t === "bang") st.push(factorialNum(pop()));
    else if (tk.t === "op") {
      if (tk.v === "neg") st.push(-pop());
      else if (tk.v === "pos") st.push(pop());
      else {
        const b = pop();
        const a = pop();
        st.push(tk.v === "+" ? a + b : tk.v === "-" ? a - b : tk.v === "*" ? a * b : tk.v === "/" ? a / b : tk.v === "%" ? a % b : Math.pow(a, b));
      }
    } else if (tk.t === "fn") {
      if (FUNCS[tk.v] === 2) {
        const r = pop();
        const n = pop();
        if (![n, r].every((x) => Number.isInteger(x) && x >= 0) || r > n) throw new Error(`${tk.v === "ncr" ? "nCr" : "nPr"} needs whole numbers with r ≤ n.`);
        let p = 1;
        for (let k = 0; k < r; k++) p *= n - k;
        st.push(tk.v === "npr" ? p : Math.round(p / factorialNum(r)));
        continue;
      }
      const x = pop();
      const f: Record<string, () => number> = {
        sin: () => Math.sin(toRad(x)), cos: () => Math.cos(toRad(x)), tan: () => Math.tan(toRad(x)),
        asin: () => fromRad(Math.asin(x)), acos: () => fromRad(Math.acos(x)), atan: () => fromRad(Math.atan(x)),
        sinh: () => Math.sinh(x), cosh: () => Math.cosh(x), tanh: () => Math.tanh(x),
        ln: () => Math.log(x), log: () => Math.log10(x), log2: () => Math.log2(x), sqrt: () => Math.sqrt(x), cbrt: () => Math.cbrt(x),
        abs: () => Math.abs(x), exp: () => Math.exp(x), floor: () => Math.floor(x), ceil: () => Math.ceil(x), round: () => Math.round(x),
      };
      st.push(f[tk.v]());
    }
  }
  if (st.length !== 1) throw new Error("The expression is incomplete.");
  let r = st[0];
  // Trig at exact degree angles: sin(180°) should be 0, not 1.2e-16.
  if (Math.abs(r) < 1e-12) r = 0;
  if (Number.isNaN(r)) throw new Error("That has no real-number answer.");
  return r;
}

/* --------------------------------- QR content types ------------------------------- */

export type QrContent =
  | { kind: "url"; url: string }
  | { kind: "wifi"; ssid: string; password: string; security: string; hidden: boolean }
  | { kind: "email"; address: string }
  | { kind: "phone"; number: string }
  | { kind: "contact"; name: string }
  | { kind: "text"; text: string };

/** Recognise what a scanned QR code holds, so it can be shown readably. */
export function parseQrContent(text: string): QrContent {
  const t = text.trim();
  if (/^https?:\/\//i.test(t)) return { kind: "url", url: t };
  if (/^WIFI:/i.test(t)) {
    const field = (k: string) => {
      const m = t.match(new RegExp(`[:;]${k}:((?:\\\\.|[^;])*)`));
      return m ? m[1].replace(/\\(.)/g, "$1") : "";
    };
    return { kind: "wifi", ssid: field("S"), password: field("P"), security: field("T") || "nopass", hidden: field("H") === "true" };
  }
  if (/^mailto:/i.test(t)) return { kind: "email", address: t.slice(7).split("?")[0] };
  if (/^tel:/i.test(t)) return { kind: "phone", number: t.slice(4) };
  if (/^BEGIN:VCARD/i.test(t)) return { kind: "contact", name: (t.match(/^FN:(.*)$/im)?.[1] ?? "").replace(/\\(.)/g, "$1").trim() };
  return { kind: "text", text: t };
}
