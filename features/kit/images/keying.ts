/**
 * Making backgrounds transparent: a plain colour (flood fill from the edges or everywhere), a green or blue
 * screen (chroma key with spill suppression) and ink on paper (signature extraction). Pure pixel functions.
 */
import { blur, hexRgb, luma, type Px } from "./effects";

const copy = (s: Px): Px => ({ width: s.width, height: s.height, data: new Uint8ClampedArray(s.data) });
const clamp01 = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v);

/** Perceptual-ish RGB distance ("redmean"), 0 … ~765, scaled here to 0–100. */
export function colorDistance(r1: number, g1: number, b1: number, r2: number, g2: number, b2: number): number {
  const rm = (r1 + r2) / 2;
  const dr = r1 - r2, dg = g1 - g2, db = b1 - b2;
  return (Math.sqrt((2 + rm / 256) * dr * dr + 4 * dg * dg + (2 + (255 - rm) / 256) * db * db) / 765) * 100;
}

/** The most common colour along the image border (rounded to 8 levels per channel), as #rrggbb. */
export function borderColor(s: Px): string {
  const { width: w, height: h, data: d } = s;
  const counts = new Map<number, { n: number; r: number; g: number; b: number }>();
  const add = (x: number, y: number) => {
    const i = (y * w + x) * 4;
    if (d[i + 3] < 128) return;
    const key = ((d[i] >> 3) << 10) | ((d[i + 1] >> 3) << 5) | (d[i + 2] >> 3);
    const c = counts.get(key) ?? { n: 0, r: 0, g: 0, b: 0 };
    c.n++; c.r += d[i]; c.g += d[i + 1]; c.b += d[i + 2];
    counts.set(key, c);
  };
  for (let x = 0; x < w; x++) { add(x, 0); add(x, h - 1); }
  for (let y = 0; y < h; y++) { add(0, y); add(w - 1, y); }
  let best: { n: number; r: number; g: number; b: number } | null = null;
  for (const c of counts.values()) if (!best || c.n > best.n) best = c;
  if (!best) return "#ffffff";
  const hx = (v: number) => Math.round(v / best!.n).toString(16).padStart(2, "0");
  return `#${hx(best.r)}${hx(best.g)}${hx(best.b)}`;
}

export interface RemoveOptions {
  color: string;
  /** 0–100: how different a colour can be and still count as background. */
  tolerance: number;
  /** 0–100: width of the soft edge above the tolerance. */
  softness: number;
  /** edges: only background connected to the image border (keeps white inside a logo); all: every matching pixel. */
  mode: "edges" | "all";
  /** Remove the background colour's tint from semi-transparent edge pixels. */
  defringe: boolean;
}

/** Make a plain background colour transparent. */
export function removeColor(s: Px, o: RemoveOptions): Px {
  const { width: w, height: h } = s;
  const out = copy(s);
  const d = out.data;
  const [kr, kg, kb] = hexRgb(o.color);
  const tol = o.tolerance, soft = Math.max(0.0001, o.softness);
  const n = w * h;
  const dist = new Float32Array(n);
  for (let p = 0, i = 0; p < n; p++, i += 4) dist[p] = colorDistance(d[i], d[i + 1], d[i + 2], kr, kg, kb);
  const alphaFor = (v: number) => clamp01((v - tol) / soft);
  let keep: Uint8Array | null = null;
  if (o.mode === "edges") {
    // Flood from the border through pixels within tolerance + softness.
    keep = new Uint8Array(n).fill(1);
    const limit = tol + o.softness;
    const stack: number[] = [];
    const push = (p: number) => {
      if (keep![p] && dist[p] <= limit && s.data[p * 4 + 3] > 0) {
        keep![p] = 0;
        stack.push(p);
      }
    };
    for (let x = 0; x < w; x++) { push(x); push((h - 1) * w + x); }
    for (let y = 0; y < h; y++) { push(y * w); push(y * w + w - 1); }
    while (stack.length) {
      const p = stack.pop()!;
      // Only spread out of pixels that are clearly background, so soft edges don't leak inward.
      if (dist[p] > tol) continue;
      const x = p % w;
      if (x > 0) push(p - 1);
      if (x < w - 1) push(p + 1);
      if (p >= w) push(p - w);
      if (p < n - w) push(p + w);
    }
  }
  for (let p = 0, i = 0; p < n; p++, i += 4) {
    if (keep && keep[p]) continue;
    const a = alphaFor(dist[p]);
    if (a < 1 && o.defringe && a > 0) {
      // Un-mix the key colour: observed = a·fg + (1−a)·key  →  fg = (observed − (1−a)·key) / a
      d[i] = (d[i] - (1 - a) * kr) / a;
      d[i + 1] = (d[i + 1] - (1 - a) * kg) / a;
      d[i + 2] = (d[i + 2] - (1 - a) * kb) / a;
    }
    d[i + 3] = Math.round(d[i + 3] * a);
  }
  return out;
}

/** BT.601 chroma (Cb, Cr) of an RGB colour, centred on 0. */
const chroma = (r: number, g: number, b: number): [number, number] => [-0.168736 * r - 0.331264 * g + 0.5 * b, 0.5 * r - 0.418688 * g - 0.081312 * b];

export interface KeyOptions {
  color: string;
  /** 0–100. */
  tolerance: number;
  softness: number;
  /** 0–100: how much of the key colour's cast to remove from what stays. */
  spill: number;
}

/** Chroma key: remove a green (or any) screen by colour, ignoring brightness, and suppress colour spill. */
export function chromaKey(s: Px, o: KeyOptions): Px {
  const out = copy(s);
  const d = out.data;
  const [kr, kg, kb] = hexRgb(o.color);
  const [kcb, kcr] = chroma(kr, kg, kb);
  const kLen = Math.hypot(kcb, kcr) || 1;
  const tol = (o.tolerance / 100) * kLen * 1.6;
  const soft = Math.max(1, (o.softness / 100) * kLen * 1.2);
  // The key's dominant channel, for spill suppression.
  const dom = kg >= kr && kg >= kb ? 1 : kb >= kr ? 2 : 0;
  const sp = o.spill / 100;
  for (let i = 0; i < d.length; i += 4) {
    const [cb, cr] = chroma(d[i], d[i + 1], d[i + 2]);
    const dist = Math.hypot(cb - kcb, cr - kcr);
    const a = clamp01((dist - tol) / soft);
    d[i + 3] = Math.round(d[i + 3] * a);
    if (sp > 0 && a > 0) {
      const c = [d[i], d[i + 1], d[i + 2]];
      const others = dom === 1 ? Math.max(c[0], c[2]) : dom === 2 ? Math.max(c[0], c[1]) : Math.max(c[1], c[2]);
      if (c[dom] > others) {
        c[dom] = c[dom] - (c[dom] - others) * sp;
        d[i] = c[0]; d[i + 1] = c[1]; d[i + 2] = c[2];
      }
    }
  }
  return out;
}

/** Otsu's method: the brightness that best splits an image into dark and light (for ink on paper). */
export function otsu(s: Px): number {
  const hist = new Float64Array(256);
  const d = s.data;
  let total = 0;
  for (let i = 0; i < d.length; i += 4) {
    if (d[i + 3] < 128) continue;
    hist[Math.round(luma(d[i], d[i + 1], d[i + 2]))]++;
    total++;
  }
  if (!total) return 128;
  let sum = 0;
  for (let t = 0; t < 256; t++) sum += t * hist[t];
  let sumB = 0, wB = 0, best = 0, first = 128, last = 128;
  for (let t = 0; t < 256; t++) {
    wB += hist[t];
    if (!wB) continue;
    const wF = total - wB;
    if (!wF) break;
    sumB += t * hist[t];
    const mB = sumB / wB, mF = (sum - sumB) / wF;
    const between = wB * wF * (mB - mF) * (mB - mF);
    if (between > best * (1 + 1e-9)) {
      best = between;
      first = last = t;
    } else if (between >= best * (1 - 1e-9)) last = t;
  }
  // Every cutoff in a gap between the two groups splits them equally well; use the middle of the gap.
  return Math.round((first + last) / 2);
}

export interface InkOptions {
  /** Brightness cutoff 0–255: darker than this is ink. */
  threshold: number;
  /** 0–100: soft edge width. */
  softness: number;
  /** "" keeps the original ink colour. */
  ink: string;
  /** Smooth scanner noise before cutting (px). */
  smooth: number;
}

/** Lift dark ink (a signature, a stamp, line art) off light paper as a transparent image. */
export function extractInk(s: Px, o: InkOptions): Px {
  const src = o.smooth > 0 ? blur(s, o.smooth) : s;
  const out = copy(s);
  const d = out.data;
  const soft = Math.max(1, (o.softness / 100) * 120);
  const ink = o.ink ? hexRgb(o.ink) : null;
  for (let i = 0; i < d.length; i += 4) {
    const l = luma(src.data[i], src.data[i + 1], src.data[i + 2]);
    // Fully opaque well below the cutoff, fading to transparent across `soft` levels above it.
    const a = clamp01((o.threshold + soft / 2 - l) / soft);
    if (ink) {
      d[i] = ink[0]; d[i + 1] = ink[1]; d[i + 2] = ink[2];
    } else if (a > 0 && a < 1) {
      // Darken partly-covered pixels so the paper doesn't tint the edges.
      const k = 1 / Math.max(0.35, a);
      d[i] = Math.max(0, 255 - (255 - d[i]) * k);
      d[i + 1] = Math.max(0, 255 - (255 - d[i + 1]) * k);
      d[i + 2] = Math.max(0, 255 - (255 - d[i + 2]) * k);
    }
    d[i + 3] = Math.round(s.data[i + 3] * a);
  }
  return out;
}

/** The smallest box around pixels more than `minAlpha` opaque, plus a margin; null when everything is clear. */
export function opaqueBounds(s: Px, margin = 0, minAlpha = 12): { x: number; y: number; w: number; h: number } | null {
  const { width: w, height: h, data: d } = s;
  let x0 = w, y0 = h, x1 = -1, y1 = -1;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    if (d[(y * w + x) * 4 + 3] > minAlpha) {
      if (x < x0) x0 = x;
      if (x > x1) x1 = x;
      if (y < y0) y0 = y;
      if (y > y1) y1 = y;
    }
  }
  if (x1 < 0) return null;
  x0 = Math.max(0, x0 - margin);
  y0 = Math.max(0, y0 - margin);
  x1 = Math.min(w - 1, x1 + margin);
  y1 = Math.min(h - 1, y1 + margin);
  return { x: x0, y: y0, w: x1 - x0 + 1, h: y1 - y0 + 1 };
}

/** Cut a region out of pixels. */
export function cropPx(s: Px, r: { x: number; y: number; w: number; h: number }): Px {
  const out = { width: r.w, height: r.h, data: new Uint8ClampedArray(r.w * r.h * 4) };
  for (let y = 0; y < r.h; y++) out.data.set(s.data.subarray(((r.y + y) * s.width + r.x) * 4, ((r.y + y) * s.width + r.x + r.w) * 4), y * r.w * 4);
  return out;
}
