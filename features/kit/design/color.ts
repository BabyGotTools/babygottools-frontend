/**
 * Shared colour engine for the Design tools. Pure functions, no DOM.
 *
 * Everything is held as sRGB with alpha (r, g, b in 0–255, a in 0–1). Parsing covers the CSS colour
 * syntaxes people paste: hex (3/4/6/8 digits), rgb()/rgba(), hsl()/hsla(), hwb(), oklab(), oklch(),
 * lab(), lch(), named colours and `transparent`, in both comma and space-separated forms.
 */

export interface RGBA {
  r: number;
  g: number;
  b: number;
  a: number;
}

/** The 148 CSS named colours. */
export const NAMED_COLORS: Record<string, string> = {
  aliceblue: "f0f8ff", antiquewhite: "faebd7", aqua: "00ffff", aquamarine: "7fffd4", azure: "f0ffff", beige: "f5f5dc",
  bisque: "ffe4c4", black: "000000", blanchedalmond: "ffebcd", blue: "0000ff", blueviolet: "8a2be2", brown: "a52a2a",
  burlywood: "deb887", cadetblue: "5f9ea0", chartreuse: "7fff00", chocolate: "d2691e", coral: "ff7f50",
  cornflowerblue: "6495ed", cornsilk: "fff8dc", crimson: "dc143c", cyan: "00ffff", darkblue: "00008b", darkcyan: "008b8b",
  darkgoldenrod: "b8860b", darkgray: "a9a9a9", darkgreen: "006400", darkgrey: "a9a9a9", darkkhaki: "bdb76b",
  darkmagenta: "8b008b", darkolivegreen: "556b2f", darkorange: "ff8c00", darkorchid: "9932cc", darkred: "8b0000",
  darksalmon: "e9967a", darkseagreen: "8fbc8f", darkslateblue: "483d8b", darkslategray: "2f4f4f", darkslategrey: "2f4f4f",
  darkturquoise: "00ced1", darkviolet: "9400d3", deeppink: "ff1493", deepskyblue: "00bfff", dimgray: "696969",
  dimgrey: "696969", dodgerblue: "1e90ff", firebrick: "b22222", floralwhite: "fffaf0", forestgreen: "228b22",
  fuchsia: "ff00ff", gainsboro: "dcdcdc", ghostwhite: "f8f8ff", gold: "ffd700", goldenrod: "daa520", gray: "808080",
  green: "008000", greenyellow: "adff2f", grey: "808080", honeydew: "f0fff0", hotpink: "ff69b4", indianred: "cd5c5c",
  indigo: "4b0082", ivory: "fffff0", khaki: "f0e68c", lavender: "e6e6fa", lavenderblush: "fff0f5", lawngreen: "7cfc00",
  lemonchiffon: "fffacd", lightblue: "add8e6", lightcoral: "f08080", lightcyan: "e0ffff", lightgoldenrodyellow: "fafad2",
  lightgray: "d3d3d3", lightgreen: "90ee90", lightgrey: "d3d3d3", lightpink: "ffb6c1", lightsalmon: "ffa07a",
  lightseagreen: "20b2aa", lightskyblue: "87cefa", lightslategray: "778899", lightslategrey: "778899",
  lightsteelblue: "b0c4de", lightyellow: "ffffe0", lime: "00ff00", limegreen: "32cd32", linen: "faf0e6", magenta: "ff00ff",
  maroon: "800000", mediumaquamarine: "66cdaa", mediumblue: "0000cd", mediumorchid: "ba55d3", mediumpurple: "9370db",
  mediumseagreen: "3cb371", mediumslateblue: "7b68ee", mediumspringgreen: "00fa9a", mediumturquoise: "48d1cc",
  mediumvioletred: "c71585", midnightblue: "191970", mintcream: "f5fffa", mistyrose: "ffe4e1", moccasin: "ffe4b5",
  navajowhite: "ffdead", navy: "000080", oldlace: "fdf5e6", olive: "808000", olivedrab: "6b8e23", orange: "ffa500",
  orangered: "ff4500", orchid: "da70d6", palegoldenrod: "eee8aa", palegreen: "98fb98", paleturquoise: "afeeee",
  palevioletred: "db7093", papayawhip: "ffefd5", peachpuff: "ffdab9", peru: "cd853f", pink: "ffc0cb", plum: "dda0dd",
  powderblue: "b0e0e6", purple: "800080", rebeccapurple: "663399", red: "ff0000", rosybrown: "bc8f8f",
  royalblue: "4169e1", saddlebrown: "8b4513", salmon: "fa8072", sandybrown: "f4a460", seagreen: "2e8b57",
  seashell: "fff5ee", sienna: "a0522d", silver: "c0c0c0", skyblue: "87ceeb", slateblue: "6a5acd", slategray: "708090",
  slategrey: "708090", snow: "fffafa", springgreen: "00ff7f", steelblue: "4682b4", tan: "d2b48c", teal: "008080",
  thistle: "d8bfd8", tomato: "ff6347", turquoise: "40e0d0", violet: "ee82ee", wheat: "f5deb3", white: "ffffff",
  whitesmoke: "f5f5f5", yellow: "ffff00", yellowgreen: "9acd32",
};

const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n));
const round = (n: number, d = 0) => {
  const f = 10 ** d;
  return Math.round(n * f) / f;
};
/** Number formatting without trailing zeros (and no "-0"). */
export const fmt = (n: number, d = 2) => {
  const v = round(n, d);
  return String(Object.is(v, -0) ? 0 : v);
};

/* ---------------- transfer functions and matrices ---------------- */

const toLinear = (c: number) => {
  const s = c / 255;
  return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
};
const fromLinear = (l: number) => 255 * (l <= 0.0031308 ? 12.92 * l : 1.055 * Math.abs(l) ** (1 / 2.4) * Math.sign(l) - 0.055);

type Vec3 = [number, number, number];
const mul = (m: number[][], v: Vec3): Vec3 => [
  m[0][0] * v[0] + m[0][1] * v[1] + m[0][2] * v[2],
  m[1][0] * v[0] + m[1][1] * v[1] + m[1][2] * v[2],
  m[2][0] * v[0] + m[2][1] * v[1] + m[2][2] * v[2],
];

/* OKLab (Björn Ottosson), from linear sRGB. */
const LMS_FROM_LRGB = [
  [0.4122214708, 0.5363325363, 0.0514459929],
  [0.2119034982, 0.6806995451, 0.1073969566],
  [0.0883024619, 0.2817188376, 0.6299787005],
];
const OKLAB_FROM_LMS = [
  [0.2104542553, 0.793617785, -0.0040720468],
  [1.9779984951, -2.428592205, 0.4505937099],
  [0.0259040371, 0.7827717662, -0.808675766],
];
const LMS_FROM_OKLAB = [
  [1, 0.3963377774, 0.2158037573],
  [1, -0.1055613458, -0.0638541728],
  [1, -0.0894841775, -1.291485548],
];
const LRGB_FROM_LMS = [
  [4.0767416621, -3.3077115913, 0.2309699292],
  [-1.2684380046, 2.6097574011, -0.3413193965],
  [-0.0041960863, -0.7034186147, 1.707614701],
];

/* CIE Lab (D50, as CSS defines it) via XYZ, with Bradford adaptation from sRGB's D65. */
const XYZ_D50_FROM_LRGB = [
  [0.4360747, 0.3850649, 0.1430804],
  [0.2225045, 0.7168786, 0.0606169],
  [0.0139322, 0.0971045, 0.7141733],
];
const LRGB_FROM_XYZ_D50 = [
  [3.1338561, -1.6168667, -0.4906146],
  [-0.9787684, 1.9161415, 0.033454],
  [0.0719453, -0.2289914, 1.4052427],
];
/* The white point the matrix above was built for, so white maps to exactly lab(100% 0 0). */
const D50: Vec3 = [0.96422, 1, 0.82521];

/** Linear-light sRGB (0–1) of a colour. */
export const linearRgb = (c: RGBA): Vec3 => [toLinear(c.r), toLinear(c.g), toLinear(c.b)];
const fromLinearRgb = (v: Vec3, a = 1): RGBA => ({ r: fromLinear(v[0]), g: fromLinear(v[1]), b: fromLinear(v[2]), a });

export function toOklab(c: RGBA): Vec3 {
  const lms = mul(LMS_FROM_LRGB, linearRgb(c)).map((x) => Math.cbrt(x)) as Vec3;
  return mul(OKLAB_FROM_LMS, lms);
}
/** OKLab → sRGB, unclamped (values outside 0–255 mean out of gamut). */
export function fromOklab(L: number, a: number, b: number, alpha = 1): RGBA {
  const lms = mul(LMS_FROM_OKLAB, [L, a, b]).map((x) => x ** 3) as Vec3;
  return fromLinearRgb(mul(LRGB_FROM_LMS, lms), alpha);
}
export function toOklch(c: RGBA): Vec3 {
  const [L, a, b] = toOklab(c);
  const C = Math.hypot(a, b);
  let h = (Math.atan2(b, a) * 180) / Math.PI;
  if (h < 0) h += 360;
  return [L, C, C < 1e-4 ? 0 : h];
}
export function fromOklchRaw(L: number, C: number, h: number, alpha = 1): RGBA {
  const r = (h * Math.PI) / 180;
  return fromOklab(L, C * Math.cos(r), C * Math.sin(r), alpha);
}

const inGamut = (c: RGBA, eps = 0.5) => [c.r, c.g, c.b].every((v) => v >= -eps && v <= 255 + eps);

/** OKLCH → sRGB, reducing chroma (keeping lightness and hue) until the colour fits the sRGB gamut. */
export function fromOklch(L: number, C: number, h: number, alpha = 1): RGBA {
  L = clamp(L, 0, 1);
  let c = fromOklchRaw(L, C, h, alpha);
  if (inGamut(c)) return clampRgb(c);
  let lo = 0;
  let hi = C;
  for (let i = 0; i < 24; i++) {
    const mid = (lo + hi) / 2;
    if (inGamut(fromOklchRaw(L, mid, h, alpha))) lo = mid;
    else hi = mid;
  }
  c = fromOklchRaw(L, lo, h, alpha);
  return clampRgb(c);
}

export function toLab(c: RGBA): Vec3 {
  const xyz = mul(XYZ_D50_FROM_LRGB, linearRgb(c));
  const f = (t: number) => (t > 216 / 24389 ? Math.cbrt(t) : (24389 / 27 * t + 16) / 116);
  const [fx, fy, fz] = xyz.map((v, i) => f(v / D50[i]));
  return [116 * fy - 16, 500 * (fx - fy), 200 * (fy - fz)];
}
export function fromLab(L: number, a: number, b: number, alpha = 1): RGBA {
  const fy = (L + 16) / 116;
  const fx = fy + a / 500;
  const fz = fy - b / 200;
  const inv = (t: number) => (t ** 3 > 216 / 24389 ? t ** 3 : (116 * t - 16) / (24389 / 27));
  const xyz: Vec3 = [inv(fx) * D50[0], (L > 8 ? fy ** 3 : L / (24389 / 27)) * D50[1], inv(fz) * D50[2]];
  return fromLinearRgb(mul(LRGB_FROM_XYZ_D50, xyz), alpha);
}

export const clampRgb = (c: RGBA): RGBA => ({ r: clamp(c.r, 0, 255), g: clamp(c.g, 0, 255), b: clamp(c.b, 0, 255), a: clamp(c.a, 0, 1) });

/* ---------------- HSL / HSV / HWB / CMYK ---------------- */

export function toHsl({ r, g, b }: RGBA): Vec3 {
  const [R, G, B] = [r / 255, g / 255, b / 255];
  const max = Math.max(R, G, B);
  const min = Math.min(R, G, B);
  const l = (max + min) / 2;
  const d = max - min;
  if (d === 0) return [0, 0, l * 100];
  const s = d / (1 - Math.abs(2 * l - 1));
  let h = max === R ? ((G - B) / d) % 6 : max === G ? (B - R) / d + 2 : (R - G) / d + 4;
  h *= 60;
  if (h < 0) h += 360;
  return [h, s * 100, l * 100];
}
export function fromHsl(h: number, s: number, l: number, a = 1): RGBA {
  h = ((h % 360) + 360) % 360;
  s = clamp(s, 0, 100) / 100;
  l = clamp(l, 0, 100) / 100;
  const k = (n: number) => (n + h / 30) % 12;
  const A = s * Math.min(l, 1 - l);
  const f = (n: number) => l - A * Math.max(-1, Math.min(k(n) - 3, 9 - k(n), 1));
  return { r: f(0) * 255, g: f(8) * 255, b: f(4) * 255, a };
}
export function toHsv({ r, g, b }: RGBA): Vec3 {
  const [R, G, B] = [r / 255, g / 255, b / 255];
  const max = Math.max(R, G, B);
  const d = max - Math.min(R, G, B);
  const [h] = toHsl({ r, g, b, a: 1 });
  return [d === 0 ? 0 : h, max === 0 ? 0 : (d / max) * 100, max * 100];
}
export function fromHsv(h: number, s: number, v: number, a = 1): RGBA {
  s = clamp(s, 0, 100) / 100;
  v = clamp(v, 0, 100) / 100;
  const l = v * (1 - s / 2);
  const sl = l === 0 || l === 1 ? 0 : (v - l) / Math.min(l, 1 - l);
  return fromHsl(h, sl * 100, l * 100, a);
}
export function toHwb(c: RGBA): Vec3 {
  const [h] = toHsl(c);
  const w = Math.min(c.r, c.g, c.b) / 255;
  const bl = 1 - Math.max(c.r, c.g, c.b) / 255;
  return [w + bl >= 1 ? 0 : h, w * 100, bl * 100];
}
export function fromHwb(h: number, w: number, bl: number, a = 1): RGBA {
  w = clamp(w, 0, 100) / 100;
  bl = clamp(bl, 0, 100) / 100;
  if (w + bl >= 1) {
    const g = (w / (w + bl)) * 255;
    return { r: g, g, b: g, a };
  }
  const base = fromHsl(h, 100, 50);
  const f = (x: number) => (x / 255) * (1 - w - bl) * 255 + w * 255;
  return { r: f(base.r), g: f(base.g), b: f(base.b), a };
}
export function toCmyk({ r, g, b }: RGBA): [number, number, number, number] {
  const [R, G, B] = [r / 255, g / 255, b / 255];
  const k = 1 - Math.max(R, G, B);
  if (k >= 1) return [0, 0, 0, 100];
  return [((1 - R - k) / (1 - k)) * 100, ((1 - G - k) / (1 - k)) * 100, ((1 - B - k) / (1 - k)) * 100, k * 100];
}
export function fromCmyk(c: number, m: number, y: number, k: number): RGBA {
  const K = clamp(k, 0, 100) / 100;
  const f = (x: number) => 255 * (1 - clamp(x, 0, 100) / 100) * (1 - K);
  return { r: f(c), g: f(m), b: f(y), a: 1 };
}

/* ---------------- parsing ---------------- */

/** Read one CSS number token: plain, percentage (scaled to `pct`), or an angle for hues. */
function num(tok: string | undefined, pct = 100, isHue = false): number {
  if (tok === undefined) throw new Error("missing value");
  const t = tok.trim().toLowerCase();
  if (t === "none") return 0;
  const m = t.match(/^([+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?)(%|deg|rad|grad|turn)?$/);
  if (!m) throw new Error(`"${tok}" is not a number`);
  const v = parseFloat(m[1]);
  switch (m[2]) {
    case "%":
      return (v / 100) * pct;
    case "rad":
      return (v * 180) / Math.PI;
    case "grad":
      return v * 0.9;
    case "turn":
      return v * 360;
    default:
      return isHue || !m[2] ? v : v;
  }
}

function alphaOf(tok: string | undefined): number {
  if (tok === undefined) return 1;
  return clamp(num(tok, 1), 0, 1);
}

/** Split the inside of a colour function into its channel tokens and optional alpha. */
function channels(inner: string): { parts: string[]; alpha?: string } {
  const slash = inner.split("/");
  if (slash.length > 2) throw new Error("too many slashes");
  const main = slash[0].trim();
  const parts = main.includes(",") ? main.split(",").map((s) => s.trim()) : main.split(/\s+/).filter(Boolean);
  if (slash.length === 2) return { parts, alpha: slash[1].trim() };
  if (parts.length === 4) return { parts: parts.slice(0, 3), alpha: parts[3] };
  return { parts };
}

function parseHex(h: string): RGBA | null {
  if (!/^[0-9a-f]+$/i.test(h) || ![3, 4, 6, 8].includes(h.length)) return null;
  const full = h.length <= 4 ? [...h].map((c) => c + c).join("") : h;
  const n = (i: number) => parseInt(full.slice(i, i + 2), 16);
  return { r: n(0), g: n(2), b: n(4), a: full.length === 8 ? round(n(6) / 255, 3) : 1 };
}

/** Parse any CSS colour string. Throws a readable error when it can't. */
export function parseColor(input: string): RGBA {
  const s = input.trim().toLowerCase().replace(/;$/, "");
  if (!s) throw new Error("Enter a colour, for example #3b82f6, rgb(59 130 246) or tomato.");
  if (s === "transparent") return { r: 0, g: 0, b: 0, a: 0 };
  if (NAMED_COLORS[s]) return parseHex(NAMED_COLORS[s])!;
  const hex = s.startsWith("#") ? s.slice(1) : /^[0-9a-f]{3,8}$/.test(s) ? s : null;
  if (hex !== null) {
    const c = parseHex(hex);
    if (c) return c;
    throw new Error(`"${input.trim()}" is not a valid hex colour. Use 3, 4, 6 or 8 hex digits.`);
  }
  const m = s.match(/^([a-z]+)\((.*)\)$/);
  if (!m) throw new Error(`"${input.trim()}" isn't a colour this tool recognises.`);
  const [, fn, inner] = m;
  try {
    const { parts: p, alpha } = channels(inner);
    if (p.length !== 3) throw new Error("expected three values");
    const a = alphaOf(alpha);
    switch (fn) {
      case "rgb":
      case "rgba":
        return clampRgb({ r: num(p[0], 255), g: num(p[1], 255), b: num(p[2], 255), a });
      case "hsl":
      case "hsla":
        return fromHsl(num(p[0], 360, true), num(p[1], 100), num(p[2], 100), a);
      case "hwb":
        return fromHwb(num(p[0], 360, true), num(p[1], 100), num(p[2], 100), a);
      case "oklab":
        return clampRgb(fromOklab(num(p[0], 1), num(p[1], 0.4), num(p[2], 0.4), a));
      case "oklch":
        return fromOklch(num(p[0], 1), num(p[1], 0.4), num(p[2], 360, true), a);
      case "lab":
        return clampRgb(fromLab(num(p[0], 100), num(p[1], 125), num(p[2], 125), a));
      case "lch": {
        const L = num(p[0], 100);
        const C = num(p[1], 150);
        const h = (num(p[2], 360, true) * Math.PI) / 180;
        return clampRgb(fromLab(L, C * Math.cos(h), C * Math.sin(h), a));
      }
      default:
        throw new Error(`${fn}() is not supported`);
    }
  } catch (e) {
    throw new Error(`"${input.trim()}" couldn't be read: ${e instanceof Error ? e.message : e}.`);
  }
}

/** Parse, returning null instead of throwing. */
export const tryColor = (s: string): RGBA | null => {
  try {
    return parseColor(s);
  } catch {
    return null;
  }
};

/* ---------------- formatting ---------------- */

const hex2 = (n: number) => Math.round(clamp(n, 0, 255)).toString(16).padStart(2, "0");
export function toHex(c: RGBA, withAlpha = c.a < 1): string {
  return `#${hex2(c.r)}${hex2(c.g)}${hex2(c.b)}${withAlpha ? hex2(c.a * 255) : ""}`;
}
const alphaPart = (a: number) => (a < 1 ? ` / ${fmt(a, 3)}` : "");
export const rgbString = (c: RGBA) => `rgb(${Math.round(c.r)} ${Math.round(c.g)} ${Math.round(c.b)}${alphaPart(c.a)})`;
export const rgbLegacy = (c: RGBA) =>
  c.a < 1 ? `rgba(${Math.round(c.r)}, ${Math.round(c.g)}, ${Math.round(c.b)}, ${fmt(c.a, 3)})` : `rgb(${Math.round(c.r)}, ${Math.round(c.g)}, ${Math.round(c.b)})`;
export function hslString(c: RGBA): string {
  const [h, s, l] = toHsl(c);
  return `hsl(${fmt(h, 1)} ${fmt(s, 1)}% ${fmt(l, 1)}%${alphaPart(c.a)})`;
}
export function hsvString(c: RGBA): string {
  const [h, s, v] = toHsv(c);
  return `hsv(${fmt(h, 1)}, ${fmt(s, 1)}%, ${fmt(v, 1)}%)`;
}
export function hwbString(c: RGBA): string {
  const [h, w, b] = toHwb(c);
  return `hwb(${fmt(h, 1)} ${fmt(w, 1)}% ${fmt(b, 1)}%${alphaPart(c.a)})`;
}
export function oklchString(c: RGBA): string {
  const [L, C, h] = toOklch(c);
  return `oklch(${fmt(L * 100, 2)}% ${fmt(C, 4)} ${fmt(h, 2)}${alphaPart(c.a)})`;
}
export function oklabString(c: RGBA): string {
  const [L, a, b] = toOklab(c);
  return `oklab(${fmt(L * 100, 2)}% ${fmt(a, 4)} ${fmt(b, 4)}${alphaPart(c.a)})`;
}
export function labString(c: RGBA): string {
  const [L, a, b] = toLab(c);
  return `lab(${fmt(L, 2)}% ${fmt(a, 2)} ${fmt(b, 2)}${alphaPart(c.a)})`;
}
export function cmykString(c: RGBA): string {
  return `cmyk(${toCmyk(c).map((v) => fmt(v, 1) + "%").join(", ")})`;
}

/** Closest CSS named colour, by distance in OKLab. */
export function nearestNamed(c: RGBA): { name: string; exact: boolean } {
  const [L, a, b] = toOklab(c);
  let best = "black";
  let bestD = Infinity;
  for (const [name, hex] of Object.entries(NAMED_COLORS)) {
    const [L2, a2, b2] = toOklab(parseHex(hex)!);
    const d = (L - L2) ** 2 + (a - a2) ** 2 + (b - b2) ** 2;
    if (d < bestD) {
      bestD = d;
      best = name;
    }
  }
  return { name: best, exact: toHex({ ...c, a: 1 }) === "#" + NAMED_COLORS[best] };
}

/* ---------------- contrast ---------------- */

/** WCAG 2 relative luminance. */
export function luminance(c: RGBA): number {
  const [r, g, b] = linearRgb(c);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** Composite a (possibly translucent) colour over an opaque background. */
export function over(fg: RGBA, bg: RGBA): RGBA {
  const a = fg.a;
  return { r: fg.r * a + bg.r * (1 - a), g: fg.g * a + bg.g * (1 - a), b: fg.b * a + bg.b * (1 - a), a: 1 };
}

/** WCAG 2 contrast ratio (1–21). A translucent foreground is composited over the background first. */
export function contrastRatio(fg: RGBA, bg: RGBA): number {
  const b = { ...bg, a: 1 };
  const f = fg.a < 1 ? over(fg, b) : fg;
  const [l1, l2] = [luminance(f), luminance(b)].sort((x, y) => y - x);
  return (l1 + 0.05) / (l2 + 0.05);
}

export interface WcagVerdict {
  ratio: number;
  normalAA: boolean;
  normalAAA: boolean;
  largeAA: boolean;
  largeAAA: boolean;
  /** Non-text: UI components and graphics (1.4.11). */
  ui: boolean;
}
export function wcag(fg: RGBA, bg: RGBA): WcagVerdict {
  const ratio = contrastRatio(fg, bg);
  /* WCAG compares the unrounded ratio; 4.499 fails 4.5. */
  return { ratio, normalAA: ratio >= 4.5, normalAAA: ratio >= 7, largeAA: ratio >= 3, largeAAA: ratio >= 4.5, ui: ratio >= 3 };
}

/** The ratio as WCAG tools show it: truncated (not rounded) to 2 decimals, so 4.499 never reads "4.50". */
export const ratioText = (r: number) => `${(Math.floor(r * 100) / 100).toFixed(2)}:1`;

/**
 * Nearest colour to `fg` (same hue and chroma in OKLCH, lightness moved) that reaches `target` against `bg`.
 * Returns null when not even black or white reaches it.
 */
export function fixContrast(fg: RGBA, bg: RGBA, target: number): RGBA | null {
  if (contrastRatio(fg, bg) >= target) return fg;
  const [L, C, h] = toOklch(fg);
  let best: RGBA | null = null;
  let bestDist = Infinity;
  for (const dir of [-1, 1]) {
    const end = dir < 0 ? 0 : 1;
    if (contrastRatio(fromOklch(end, C, h, fg.a), bg) < target) continue;
    let lo = L;
    let hi = end;
    for (let i = 0; i < 30; i++) {
      const mid = (lo + hi) / 2;
      if (contrastRatio(fromOklch(mid, C, h, fg.a), bg) >= target) hi = mid;
      else lo = mid;
    }
    const d = Math.abs(hi - L);
    if (d < bestDist) {
      bestDist = d;
      best = fromOklch(hi, C, h, fg.a);
    }
  }
  /* Rounding to 8-bit can land just under the target: nudge until it passes. */
  if (best) {
    const out = { ...best, r: Math.round(best.r), g: Math.round(best.g), b: Math.round(best.b) };
    const step = luminance(out) > luminance(bg) ? 1 : -1;
    for (let i = 0; i < 6 && contrastRatio(out, bg) < target; i++) {
      out.r = clamp(out.r + step, 0, 255);
      out.g = clamp(out.g + step, 0, 255);
      out.b = clamp(out.b + step, 0, 255);
    }
    return out;
  }
  return null;
}

/* ---------------- colour vision deficiency ---------------- */

export type CvdType = "protanopia" | "deuteranopia" | "tritanopia" | "protanomaly" | "deuteranomaly" | "tritanomaly" | "achromatopsia" | "achromatomaly";

/** Machado, Oliveira & Fernandes (2009) matrices at severity 1.0, applied in linear RGB. */
const CVD_FULL: Record<"protan" | "deutan" | "tritan", number[][]> = {
  protan: [
    [0.152286, 1.052583, -0.204868],
    [0.114503, 0.786281, 0.099216],
    [-0.003882, -0.048116, 1.051998],
  ],
  deutan: [
    [0.367322, 0.860646, -0.227968],
    [0.280085, 0.672501, 0.047413],
    [-0.01182, 0.04294, 0.968881],
  ],
  tritan: [
    [1.255528, -0.076749, -0.178779],
    [-0.078411, 0.930809, 0.147602],
    [0.004733, 0.691367, 0.3039],
  ],
};
const ID = [
  [1, 0, 0],
  [0, 1, 0],
  [0, 0, 1],
];
const blendM = (m: number[][], t: number) => m.map((row, i) => row.map((v, j) => ID[i][j] * (1 - t) + v * t));

export const CVD_INFO: Record<CvdType, { label: string; desc: string; prevalence: string }> = {
  protanopia: { label: "Protanopia", desc: "No red cones. Reds look dark and are confused with greens and browns.", prevalence: "about 1% of men" },
  deuteranopia: { label: "Deuteranopia", desc: "No green cones. Reds and greens are hard to tell apart.", prevalence: "about 1% of men" },
  tritanopia: { label: "Tritanopia", desc: "No blue cones. Blues and greens, and yellows and pinks, are confused.", prevalence: "under 0.01% of people" },
  protanomaly: { label: "Protanomaly", desc: "Weak red cones: a milder form of protanopia.", prevalence: "about 1% of men" },
  deuteranomaly: { label: "Deuteranomaly", desc: "Weak green cones, the most common colour vision deficiency.", prevalence: "about 5% of men" },
  tritanomaly: { label: "Tritanomaly", desc: "Weak blue cones: a milder form of tritanopia.", prevalence: "rare" },
  achromatopsia: { label: "Achromatopsia", desc: "No colour vision at all: only lightness.", prevalence: "about 1 in 30,000 people" },
  achromatomaly: { label: "Achromatomaly", desc: "Very weak colour vision: colours look washed out.", prevalence: "rare" },
};

/** A 3×3 matrix (linear RGB) that simulates the given deficiency. */
export function cvdMatrix(type: CvdType): number[][] {
  switch (type) {
    case "protanopia":
      return CVD_FULL.protan;
    case "deuteranopia":
      return CVD_FULL.deutan;
    case "tritanopia":
      return CVD_FULL.tritan;
    case "protanomaly":
      return blendM(CVD_FULL.protan, 0.6);
    case "deuteranomaly":
      return blendM(CVD_FULL.deutan, 0.6);
    case "tritanomaly":
      return blendM(CVD_FULL.tritan, 0.6);
    case "achromatopsia":
    case "achromatomaly": {
      const gray = [
        [0.2126, 0.7152, 0.0722],
        [0.2126, 0.7152, 0.0722],
        [0.2126, 0.7152, 0.0722],
      ];
      return type === "achromatopsia" ? gray : blendM(gray, 0.6);
    }
  }
}

export function simulateCvd(c: RGBA, type: CvdType): RGBA {
  return clampRgb(fromLinearRgb(mul(cvdMatrix(type), linearRgb(c)), c.a));
}

/**
 * Lookup tables for simulating a deficiency on image pixels quickly: linear value of each 8-bit level,
 * and 8-bit value of each of 4096 linear steps.
 */
export function cvdTables() {
  const toLin = new Float32Array(256);
  for (let i = 0; i < 256; i++) toLin[i] = toLinear(i);
  const toSrgb = new Uint8ClampedArray(4097);
  for (let i = 0; i <= 4096; i++) toSrgb[i] = Math.round(fromLinear(i / 4096));
  return { toLin, toSrgb };
}

/** Simulate a deficiency on RGBA pixel data in place. */
export function simulateCvdPixels(data: Uint8ClampedArray, type: CvdType, tables = cvdTables()): void {
  const m = cvdMatrix(type);
  const { toLin, toSrgb } = tables;
  const q = (v: number) => toSrgb[v <= 0 ? 0 : v >= 1 ? 4096 : Math.round(v * 4096)];
  for (let i = 0; i < data.length; i += 4) {
    const r = toLin[data[i]];
    const g = toLin[data[i + 1]];
    const b = toLin[data[i + 2]];
    data[i] = q(m[0][0] * r + m[0][1] * g + m[0][2] * b);
    data[i + 1] = q(m[1][0] * r + m[1][1] * g + m[1][2] * b);
    data[i + 2] = q(m[2][0] * r + m[2][1] * g + m[2][2] * b);
  }
}

/** Perceptual difference in OKLab (×100: about 2 is the smallest difference most people notice). */
export function deltaE(a: RGBA, b: RGBA): number {
  const [L1, a1, b1] = toOklab(a);
  const [L2, a2, b2] = toOklab(b);
  return Math.hypot(L1 - L2, a1 - a2, b1 - b2) * 100;
}

/* ---------------- palettes ---------------- */

export type Harmony = "complementary" | "analogous" | "triadic" | "split" | "tetradic" | "square" | "monochrome";

export const HARMONY_LABELS: Record<Harmony, string> = {
  complementary: "Complementary",
  analogous: "Analogous",
  triadic: "Triadic",
  split: "Split complementary",
  tetradic: "Tetradic (rectangle)",
  square: "Square",
  monochrome: "Monochromatic",
};

/** Colour harmonies, rotating hue in OKLCH so lightness and chroma stay even across the set. */
export function harmony(base: RGBA, kind: Harmony): RGBA[] {
  const [L, C, h] = toOklch(base);
  const at = (dh: number) => fromOklch(L, C, (h + dh + 360) % 360, base.a);
  switch (kind) {
    case "complementary":
      return [base, at(180)];
    case "analogous":
      return [at(-60), at(-30), base, at(30), at(60)];
    case "triadic":
      return [base, at(120), at(240)];
    case "split":
      return [base, at(150), at(210)];
    case "tetradic":
      return [base, at(60), at(180), at(240)];
    case "square":
      return [base, at(90), at(180), at(270)];
    case "monochrome":
      return [0.3, 0.45, L, 0.75, 0.9]
        .map((l, i) => (i === 2 ? base : fromOklch(l, C * (1 - Math.abs(l - L) * 0.5), h, base.a)))
        .sort((a, b) => toOklch(a)[0] - toOklch(b)[0]);
  }
}

/** Mix two colours in OKLab (t = 0 → a, 1 → b). */
export function mixOklab(a: RGBA, b: RGBA, t: number): RGBA {
  const A = toOklab(a);
  const B = toOklab(b);
  return clampRgb(fromOklab(A[0] + (B[0] - A[0]) * t, A[1] + (B[1] - A[1]) * t, A[2] + (B[2] - A[2]) * t, a.a + (b.a - a.a) * t));
}

/** Tints (towards white) and shades (towards black), `steps` each, mixed in OKLab. */
export function tintsAndShades(base: RGBA, steps: number) {
  const white = { r: 255, g: 255, b: 255, a: 1 };
  const black = { r: 0, g: 0, b: 0, a: 1 };
  const n = clamp(Math.round(steps), 1, 20);
  return {
    tints: Array.from({ length: n }, (_, i) => mixOklab(base, white, (i + 1) / (n + 1))),
    shades: Array.from({ length: n }, (_, i) => mixOklab(base, black, (i + 1) / (n + 1))),
  };
}

export const SCALE_STEPS = [50, 100, 200, 300, 400, 500, 600, 700, 800, 900, 950] as const;
/** OKLCH lightness for each scale step (close to Tailwind's v4 palette). */
const SCALE_L = [0.97, 0.936, 0.885, 0.808, 0.704, 0.637, 0.577, 0.505, 0.444, 0.396, 0.258];
const SCALE_C = [0.15, 0.3, 0.55, 0.8, 0.95, 1, 0.97, 0.88, 0.75, 0.62, 0.45];

/**
 * A 50–950 scale around a brand colour. The step whose lightness is closest to the brand colour is the
 * brand colour itself; the others follow a fixed lightness curve with chroma tapering at both ends.
 */
export function colorScale(base: RGBA): { step: number; color: RGBA; isBase: boolean }[] {
  const [L, C, h] = toOklch(base);
  let anchor = 0;
  SCALE_L.forEach((l, i) => {
    if (Math.abs(l - L) < Math.abs(SCALE_L[anchor] - L)) anchor = i;
  });
  const shift = L - SCALE_L[anchor];
  return SCALE_STEPS.map((step, i) => {
    if (i === anchor) return { step, color: { ...base, a: 1 }, isBase: true };
    /* Spread the lightness shift so the ends stay near white and near black. */
    const weight = 1 - Math.abs(i - anchor) / SCALE_STEPS.length;
    const l = clamp(SCALE_L[i] + shift * weight, 0.12, 0.985);
    return { step, color: fromOklch(l, (C * SCALE_C[i]) / SCALE_C[anchor], h), isBase: false };
  });
}

/** Deterministic pseudo-random numbers (mulberry32) for generators with a "New" button. */
export function seeded(seed: number) {
  let t = seed >>> 0;
  return () => {
    t = (t + 0x6d2b79f5) >>> 0;
    let x = t;
    x = Math.imul(x ^ (x >>> 15), x | 1);
    x ^= x + Math.imul(x ^ (x >>> 7), x | 61);
    return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
  };
}
