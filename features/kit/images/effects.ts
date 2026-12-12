/**
 * Pixel effects for the Image Effects tools. Every effect takes RGBA pixels (an ImageData or anything shaped
 * like one) and returns new pixels, leaving the input untouched. Alpha is kept unless an effect says otherwise.
 * Pure functions with no DOM use, so they are unit-tested directly.
 */

export interface Px {
  data: Uint8ClampedArray;
  width: number;
  height: number;
}

export const px = (width: number, height: number, data?: Uint8ClampedArray): Px => ({ width, height, data: data ?? new Uint8ClampedArray(width * height * 4) });
const copy = (s: Px): Px => px(s.width, s.height, new Uint8ClampedArray(s.data));
const clamp = (v: number, lo = 0, hi = 255) => (v < lo ? lo : v > hi ? hi : v);
/** Rec. 709 luma, the brightness people perceive. */
export const luma = (r: number, g: number, b: number) => 0.2126 * r + 0.7152 * g + 0.0722 * b;

/** "#1e3a8a" or "#abc" → [r, g, b]; anything else → black. */
export function hexRgb(hex: string): [number, number, number] {
  let h = hex.trim().replace(/^#/, "");
  if (/^[0-9a-f]{3}$/i.test(h)) h = h.replace(/./g, (c) => c + c);
  if (!/^[0-9a-f]{6}$/i.test(h)) return [0, 0, 0];
  const n = parseInt(h, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

/** Apply a per-pixel function to RGB, then blend with the original by `amount` (0–1). */
function perPixel(s: Px, amount: number, f: (r: number, g: number, b: number) => [number, number, number]): Px {
  const o = copy(s);
  const d = o.data;
  const a = Math.max(0, Math.min(1, amount));
  for (let i = 0; i < d.length; i += 4) {
    const r = d[i], g = d[i + 1], b = d[i + 2];
    const [nr, ng, nb] = f(r, g, b);
    d[i] = r + (nr - r) * a;
    d[i + 1] = g + (ng - g) * a;
    d[i + 2] = b + (nb - b) * a;
  }
  return o;
}

/* ------------------------------- colour effects ------------------------------- */

export const grayscale = (s: Px, amount = 1) => perPixel(s, amount, (r, g, b) => { const y = luma(r, g, b); return [y, y, y]; });

export const sepia = (s: Px, amount = 1) =>
  perPixel(s, amount, (r, g, b) => [
    clamp(0.393 * r + 0.769 * g + 0.189 * b),
    clamp(0.349 * r + 0.686 * g + 0.168 * b),
    clamp(0.272 * r + 0.534 * g + 0.131 * b),
  ]);

export const invert = (s: Px, amount = 1) => perPixel(s, amount, (r, g, b) => [255 - r, 255 - g, 255 - b]);

/** Pure black and white at a brightness cutoff; optional Floyd–Steinberg dithering for photos. */
export function threshold(s: Px, cutoff = 128, dither = false, dark = "#000000", light = "#ffffff"): Px {
  const o = copy(s);
  const d = o.data;
  const [dr, dg, db] = hexRgb(dark);
  const [lr, lg, lb] = hexRgb(light);
  const w = s.width, h = s.height;
  const lum = new Float32Array(w * h);
  for (let i = 0, p = 0; p < lum.length; i += 4, p++) lum[p] = luma(d[i], d[i + 1], d[i + 2]);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const p = y * w + x;
      const v = lum[p];
      const on = v >= cutoff;
      if (dither) {
        const err = v - (on ? 255 : 0);
        if (x + 1 < w) lum[p + 1] += (err * 7) / 16;
        if (y + 1 < h) {
          if (x > 0) lum[p + w - 1] += (err * 3) / 16;
          lum[p + w] += (err * 5) / 16;
          if (x + 1 < w) lum[p + w + 1] += err / 16;
        }
      }
      const i = p * 4;
      d[i] = on ? lr : dr;
      d[i + 1] = on ? lg : dg;
      d[i + 2] = on ? lb : db;
    }
  }
  return o;
}

/** Reduce each channel to `levels` evenly spaced values (2–32). */
export function posterize(s: Px, levels = 4): Px {
  const n = Math.max(2, Math.min(32, Math.round(levels)));
  const step = 255 / (n - 1);
  const q = (v: number) => Math.round(Math.round(v / step) * step);
  return perPixel(s, 1, (r, g, b) => [q(r), q(g), q(b)]);
}

/** Invert channels brighter than the threshold (the Sabattier look). */
export const solarize = (s: Px, at = 128) => perPixel(s, 1, (r, g, b) => [r > at ? 255 - r : r, g > at ? 255 - g : g, b > at ? 255 - b : b]);

/** Gamma > 1 brightens midtones, < 1 darkens them; black and white stay put. */
export function gamma(s: Px, g = 1): Px {
  const inv = 1 / Math.max(0.05, g);
  const lut = new Uint8ClampedArray(256);
  for (let i = 0; i < 256; i++) lut[i] = Math.round(255 * Math.pow(i / 255, inv));
  return perPixel(s, 1, (r, gg, b) => [lut[r], lut[gg], lut[b]]);
}

export function rgbToHsl(r: number, g: number, b: number): [number, number, number] {
  r /= 255; g /= 255; b /= 255;
  const max = Math.max(r, g, b), min = Math.min(r, g, b);
  const l = (max + min) / 2;
  if (max === min) return [0, 0, l];
  const d = max - min;
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  let h = max === r ? (g - b) / d + (g < b ? 6 : 0) : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  h *= 60;
  return [h, s, l];
}

export function hslToRgb(h: number, s: number, l: number): [number, number, number] {
  h = ((h % 360) + 360) % 360;
  const c = (1 - Math.abs(2 * l - 1)) * s;
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
  const m = l - c / 2;
  const [r, g, b] = h < 60 ? [c, x, 0] : h < 120 ? [x, c, 0] : h < 180 ? [0, c, x] : h < 240 ? [0, x, c] : h < 300 ? [x, 0, c] : [c, 0, x];
  return [Math.round((r + m) * 255), Math.round((g + m) * 255), Math.round((b + m) * 255)];
}

/** Rotate every hue by `degrees`, and scale saturation (100 = unchanged). */
export const hueShift = (s: Px, degrees = 90, saturation = 100) =>
  perPixel(s, 1, (r, g, b) => {
    const [h, sat, l] = rgbToHsl(r, g, b);
    return hslToRgb(h + degrees, clamp(sat * (saturation / 100), 0, 1), l);
  });

/** Tint: keep each pixel's brightness, take hue and saturation from one colour. */
export function colorize(s: Px, color = "#2563eb", amount = 1): Px {
  const [cr, cg, cb] = hexRgb(color);
  const [h, sat] = rgbToHsl(cr, cg, cb);
  return perPixel(s, amount, (r, g, b) => hslToRgb(h, sat, luma(r, g, b) / 255));
}

/** Map shadows to one colour and highlights to another, through brightness. */
export function duotone(s: Px, shadow = "#1e1b4b", highlight = "#fbbf24", contrastPct = 0): Px {
  const a = hexRgb(shadow), b = hexRgb(highlight);
  const k = 1 + contrastPct / 100;
  return perPixel(s, 1, (r, g, bl) => {
    let t = luma(r, g, bl) / 255;
    t = clamp((t - 0.5) * k + 0.5, 0, 1);
    return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
  });
}

/* ------------------------------ neighbourhood effects ------------------------------ */

/** One horizontal + vertical box blur pass of radius r over RGBA (alpha included, premultiplication skipped for speed). */
function boxPass(src: Float32Array, dst: Float32Array, w: number, h: number, r: number) {
  const tmp = new Float32Array(src.length);
  const win = 2 * r + 1;
  for (let y = 0; y < h; y++) {
    for (let c = 0; c < 4; c++) {
      let acc = 0;
      const row = y * w;
      for (let k = -r; k <= r; k++) acc += src[(row + Math.min(w - 1, Math.max(0, k))) * 4 + c];
      for (let x = 0; x < w; x++) {
        tmp[(row + x) * 4 + c] = acc / win;
        const add = Math.min(w - 1, x + r + 1);
        const sub = Math.max(0, x - r);
        acc += src[(row + add) * 4 + c] - src[(row + sub) * 4 + c];
      }
    }
  }
  for (let x = 0; x < w; x++) {
    for (let c = 0; c < 4; c++) {
      let acc = 0;
      for (let k = -r; k <= r; k++) acc += tmp[(Math.min(h - 1, Math.max(0, k)) * w + x) * 4 + c];
      for (let y = 0; y < h; y++) {
        dst[(y * w + x) * 4 + c] = acc / win;
        const add = Math.min(h - 1, y + r + 1);
        const sub = Math.max(0, y - r);
        acc += tmp[(add * w + x) * 4 + c] - tmp[(sub * w + x) * 4 + c];
      }
    }
  }
}

/** Gaussian-like blur: three box passes (radius in pixels; 0 returns a copy). */
export function blur(s: Px, radius = 8): Px {
  const r = Math.max(0, Math.round(radius));
  if (r === 0 || s.width * s.height === 0) return copy(s);
  // Three boxes whose combined variance matches a Gaussian of sigma ≈ radius / 2.
  const sigma = r / 2;
  const box = Math.max(1, Math.round(Math.sqrt((12 * sigma * sigma) / 3 + 1) / 2 - 0.5));
  let a = Float32Array.from(s.data);
  let b = new Float32Array(a.length);
  for (let i = 0; i < 3; i++) {
    boxPass(a, b, s.width, s.height, box);
    [a, b] = [b, a];
  }
  return px(s.width, s.height, Uint8ClampedArray.from(a, (v) => Math.round(v)));
}

/** Unsharp mask: add back the difference between the image and a blurred copy. */
export function sharpen(s: Px, amount = 100, radius = 1.5): Px {
  const blurred = blur(s, Math.max(1, radius * 2));
  const o = copy(s);
  const k = amount / 100;
  for (let i = 0; i < o.data.length; i += 4) {
    for (let c = 0; c < 3; c++) o.data[i + c] = s.data[i + c] + (s.data[i + c] - blurred.data[i + c]) * k;
  }
  return o;
}

function lumaPlane(s: Px): Float32Array {
  const out = new Float32Array(s.width * s.height);
  for (let p = 0, i = 0; p < out.length; p++, i += 4) out[p] = luma(s.data[i], s.data[i + 1], s.data[i + 2]);
  return out;
}

/** Sobel edges. `dark` draws dark lines on white (like a drawing) instead of light lines on black. */
export function edges(s: Px, strength = 100, dark = true): Px {
  const { width: w, height: h } = s;
  const L = lumaPlane(s);
  const o = copy(s);
  const k = strength / 100;
  const at = (x: number, y: number) => L[Math.min(h - 1, Math.max(0, y)) * w + Math.min(w - 1, Math.max(0, x))];
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const gx = -at(x - 1, y - 1) - 2 * at(x - 1, y) - at(x - 1, y + 1) + at(x + 1, y - 1) + 2 * at(x + 1, y) + at(x + 1, y + 1);
      const gy = -at(x - 1, y - 1) - 2 * at(x, y - 1) - at(x + 1, y - 1) + at(x - 1, y + 1) + 2 * at(x, y + 1) + at(x + 1, y + 1);
      const m = clamp(Math.hypot(gx, gy) * k);
      const v = dark ? 255 - m : m;
      const i = (y * w + x) * 4;
      o.data[i] = o.data[i + 1] = o.data[i + 2] = v;
    }
  }
  return o;
}

/** Raised-relief look: brightness difference along a light direction, around mid grey. `color` keeps the hues. */
export function emboss(s: Px, strength = 100, color = false): Px {
  const { width: w, height: h } = s;
  const L = lumaPlane(s);
  const o = copy(s);
  const k = (strength / 100) * 2;
  const at = (x: number, y: number) => L[Math.min(h - 1, Math.max(0, y)) * w + Math.min(w - 1, Math.max(0, x))];
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const diff = (at(x + 1, y + 1) - at(x - 1, y - 1)) * k;
      const i = (y * w + x) * 4;
      if (color) for (let c = 0; c < 3; c++) o.data[i + c] = s.data[i + c] + diff;
      else o.data[i] = o.data[i + 1] = o.data[i + 2] = 128 + diff;
    }
  }
  return o;
}

/** Small fast seeded random generator, so grain looks the same in the preview and the download. */
export function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Analog grain: noise strongest in the midtones. `size` > 1 makes clumpier grain. */
export function grain(s: Px, amount = 30, size = 1, mono = true, seed = 7): Px {
  const rnd = mulberry32(seed);
  const { width: w, height: h } = s;
  const cell = Math.max(1, Math.round(size));
  const gw = Math.ceil(w / cell), gh = Math.ceil(h / cell);
  const noise = new Float32Array(gw * gh * 3);
  for (let i = 0; i < noise.length; i++) noise[i] = (rnd() + rnd() + rnd() - 1.5) / 1.5; // roughly −1…1, centre-weighted
  const o = copy(s);
  const k = amount * 1.2;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const n = (Math.floor(y / cell) * gw + Math.floor(x / cell)) * 3;
      const i = (y * w + x) * 4;
      const l = luma(s.data[i], s.data[i + 1], s.data[i + 2]) / 255;
      const weight = 0.35 + 0.65 * (1 - Math.abs(l - 0.5) * 2);
      for (let c = 0; c < 3; c++) o.data[i + c] = s.data[i + c] + noise[n + (mono ? 0 : c)] * k * weight;
    }
  }
  return o;
}

/** Darken (or tint) the edges. `size` is where the fade starts, as % of the distance from centre to corner. */
export function vignette(s: Px, amount = 60, size = 50, color = "#000000"): Px {
  const { width: w, height: h } = s;
  const [vr, vg, vb] = hexRgb(color);
  const o = copy(s);
  const cx = w / 2, cy = h / 2;
  const start = clamp(size / 100, 0, 0.99);
  const a = amount / 100;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      // Elliptical distance so the vignette follows the frame's shape; 1 at the corners.
      const d = Math.hypot((x + 0.5 - cx) / cx, (y + 0.5 - cy) / cy) / Math.SQRT2;
      let t = d <= start ? 0 : (d - start) / (1 - start);
      t = t * t * (3 - 2 * t) * a; // smoothstep
      const i = (y * w + x) * 4;
      o.data[i] = s.data[i] + (vr - s.data[i]) * t;
      o.data[i + 1] = s.data[i + 1] + (vg - s.data[i + 1]) * t;
      o.data[i + 2] = s.data[i + 2] + (vb - s.data[i + 2]) * t;
    }
  }
  return o;
}

/** Blocky pixel-art look: average each block; optional colour levels per channel (0 = keep all). */
export function pixelate(s: Px, block = 12, levels = 0): Px {
  const { width: w, height: h } = s;
  const b = Math.max(1, Math.round(block));
  const o = copy(s);
  const step = levels >= 2 ? 255 / (levels - 1) : 0;
  for (let by = 0; by < h; by += b) {
    for (let bx = 0; bx < w; bx += b) {
      let r = 0, g = 0, bl = 0, a = 0, n = 0;
      const ye = Math.min(h, by + b), xe = Math.min(w, bx + b);
      for (let y = by; y < ye; y++) for (let x = bx; x < xe; x++) {
        const i = (y * w + x) * 4;
        r += s.data[i]; g += s.data[i + 1]; bl += s.data[i + 2]; a += s.data[i + 3]; n++;
      }
      let c = [r / n, g / n, bl / n];
      if (step) c = c.map((v) => Math.round(v / step) * step);
      for (let y = by; y < ye; y++) for (let x = bx; x < xe; x++) {
        const i = (y * w + x) * 4;
        o.data[i] = c[0]; o.data[i + 1] = c[1]; o.data[i + 2] = c[2]; o.data[i + 3] = a / n;
      }
    }
  }
  return o;
}

/**
 * Halftone: a grid of round dots on a paper colour, each sized by the darkness under it. The grid can be
 * rotated (45° is the classic print angle). Edges are anti-aliased by sampling 4 points per pixel.
 */
export function halftone(s: Px, cell = 10, angle = 45, ink = "#111111", paper = "#ffffff", colorDots = false): Px {
  const { width: w, height: h } = s;
  const c = Math.max(3, Math.round(cell));
  const [ir, ig, ib] = hexRgb(ink);
  const [pr, pg, pb] = hexRgb(paper);
  const rad = (angle * Math.PI) / 180;
  const cos = Math.cos(rad), sin = Math.sin(rad);
  const L = lumaPlane(s);
  const o = copy(s);
  // Average darkness (and colour) per rotated cell, sampled at the cell centre's neighbourhood.
  const sample = (ux: number, uy: number) => {
    // cell centre in rotated space → image space
    const x = ux * cos - uy * sin, y = ux * sin + uy * cos;
    let sum = 0, r = 0, g = 0, b = 0, n = 0;
    const half = c / 2;
    for (let dy = -half; dy < half; dy += Math.max(1, c / 4)) for (let dx = -half; dx < half; dx += Math.max(1, c / 4)) {
      const sx = Math.round(x + dx), sy = Math.round(y + dy);
      if (sx < 0 || sy < 0 || sx >= w || sy >= h) continue;
      const p = sy * w + sx;
      sum += L[p]; r += s.data[p * 4]; g += s.data[p * 4 + 1]; b += s.data[p * 4 + 2]; n++;
    }
    return n ? { dark: 1 - sum / n / 255, r: r / n, g: g / n, b: b / n } : { dark: 0, r: pr, g: pg, b: pb };
  };
  const cache = new Map<number, ReturnType<typeof sample>>();
  const offs = [0.25, 0.75];
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      let cover = 0, cr = 0, cg = 0, cb = 0;
      for (const oy of offs) for (const ox of offs) {
        const X = x + ox, Y = y + oy;
        // image → rotated grid space
        const u = X * cos + Y * sin, v = -X * sin + Y * cos;
        const gx = Math.floor(u / c), gy = Math.floor(v / c);
        const key = (gx + 100000) * 400000 + (gy + 100000);
        let cellInfo = cache.get(key);
        if (!cellInfo) { cellInfo = sample((gx + 0.5) * c, (gy + 0.5) * c); cache.set(key, cellInfo); }
        const r = (c / 2) * Math.SQRT2 * Math.sqrt(cellInfo.dark); // area ∝ darkness
        const du = u - (gx + 0.5) * c, dv = v - (gy + 0.5) * c;
        if (du * du + dv * dv <= r * r) { cover++; cr += cellInfo.r; cg += cellInfo.g; cb += cellInfo.b; }
      }
      const t = cover / 4;
      const i = (y * w + x) * 4;
      const dr = colorDots && cover ? cr / cover : ir, dg = colorDots && cover ? cg / cover : ig, db = colorDots && cover ? cb / cover : ib;
      o.data[i] = pr + (dr - pr) * t;
      o.data[i + 1] = pg + (dg - pg) * t;
      o.data[i + 2] = pb + (db - pb) * t;
    }
  }
  return o;
}

/** Pencil sketch: grey, inverted and blurred, then colour-dodged onto the grey copy. */
export function sketch(s: Px, detail = 8, darkness = 100): Px {
  const g = grayscale(s);
  const inv = blur(invert(g), Math.max(1, detail));
  const o = copy(s);
  const k = darkness / 100;
  for (let i = 0; i < o.data.length; i += 4) {
    const base = g.data[i];
    const top = inv.data[i];
    let v = top >= 255 ? 255 : Math.min(255, (base * 255) / (255 - top));
    v = 255 - (255 - v) * k; // darkness scales how strong the lines are
    o.data[i] = o.data[i + 1] = o.data[i + 2] = v;
  }
  return o;
}

/* ----------------------------------- adjustments ----------------------------------- */

export interface Adjust {
  brightness?: number; // −100…100
  contrast?: number; // −100…100
  saturation?: number; // −100…100
  temperature?: number; // −100 (cool) … 100 (warm)
  tint?: number; // −100 (green) … 100 (magenta)
  fade?: number; // 0…100, lifts the blacks
}

/** Basic adjustments in one pass (used by the film looks). */
export function adjust(s: Px, a: Adjust): Px {
  const br = ((a.brightness ?? 0) / 100) * 255 * 0.5;
  const ct = (a.contrast ?? 0) / 100;
  const cf = ct >= 0 ? 1 + ct * 1.5 : 1 + ct;
  const sat = 1 + (a.saturation ?? 0) / 100;
  const temp = ((a.temperature ?? 0) / 100) * 30;
  const tint = ((a.tint ?? 0) / 100) * 20;
  const fade = ((a.fade ?? 0) / 100) * 70;
  return perPixel(s, 1, (r, g, b) => {
    r += br + temp; g += br - tint; b += br - temp;
    r = (r - 128) * cf + 128; g = (g - 128) * cf + 128; b = (b - 128) * cf + 128;
    const y = luma(r, g, b);
    r = y + (r - y) * sat; g = y + (g - y) * sat; b = y + (b - y) * sat;
    r = fade + (r * (255 - fade)) / 255; g = fade + (g * (255 - fade)) / 255; b = fade + (b * (255 - fade)) / 255;
    return [clamp(r), clamp(g), clamp(b)];
  });
}

/** Blend `top` over `base` by `amount` (0–1). Both must be the same size. */
export function mix(base: Px, top: Px, amount: number): Px {
  const o = copy(base);
  const a = Math.max(0, Math.min(1, amount));
  for (let i = 0; i < o.data.length; i++) o.data[i] = base.data[i] + (top.data[i] - base.data[i]) * a;
  return o;
}
