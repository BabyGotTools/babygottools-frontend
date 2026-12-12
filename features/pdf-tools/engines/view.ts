/** Pure helpers for the viewing tools: screenshot geometry, page diffing and text comparison. */
import { diffWordsWithSpace } from "diff";

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** A selection given as fractions of the page (0–1), clamped and normalised so w and h are positive. */
export function normaliseRect(a: { x: number; y: number }, b: { x: number; y: number }): Rect {
  const c = (v: number) => Math.min(1, Math.max(0, v));
  const x0 = c(Math.min(a.x, b.x));
  const y0 = c(Math.min(a.y, b.y));
  const x1 = c(Math.max(a.x, b.x));
  const y1 = c(Math.max(a.y, b.y));
  return { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
}

/** Pixel rectangle of a fractional selection on a page rendered at `dpi` (page size in points). */
export function pixelRect(sel: Rect, pageW: number, pageH: number, dpi: number): Rect {
  const s = dpi / 72;
  const W = Math.round(pageW * s);
  const H = Math.round(pageH * s);
  const x = Math.floor(sel.x * W);
  const y = Math.floor(sel.y * H);
  return { x, y, w: Math.max(1, Math.min(W - x, Math.round(sel.w * W))), h: Math.max(1, Math.min(H - y, Math.round(sel.h * H))) };
}

/** Largest render scale that keeps a page under the browser's canvas limit. */
export function safeScale(pageW: number, pageH: number, wanted: number, maxPixels = 16_000_000, maxSide = 16384): number {
  const byArea = Math.sqrt(maxPixels / (pageW * pageH));
  const bySide = maxSide / Math.max(pageW, pageH);
  return Math.min(wanted, byArea, bySide);
}

export interface Px {
  data: Uint8ClampedArray;
  width: number;
  height: number;
}

/** Place an image at the top-left of a white canvas of the given size, so two pages of different size can be compared. */
export function padTo(img: Px, width: number, height: number): Px {
  if (img.width === width && img.height === height) return img;
  const out = new Uint8ClampedArray(width * height * 4).fill(255);
  for (let y = 0; y < Math.min(height, img.height); y++) out.set(img.data.subarray(y * img.width * 4, y * img.width * 4 + Math.min(width, img.width) * 4), y * width * 4);
  return { data: out, width, height };
}

export interface TextChange {
  kind: "same" | "added" | "removed";
  text: string;
}

/** Word-level difference between two texts, with runs of whitespace treated as equal. */
export function textChanges(a: string, b: string): { parts: TextChange[]; added: number; removed: number } {
  const norm = (s: string) => s.replace(/[ \t]+/g, " ").replace(/\s*\n\s*/g, "\n").trim();
  const parts = diffWordsWithSpace(norm(a), norm(b)).map((p): TextChange => ({ kind: p.added ? "added" : p.removed ? "removed" : "same", text: p.value }));
  const words = (k: TextChange["kind"]) => parts.filter((p) => p.kind === k).reduce((n, p) => n + (p.text.match(/\S+/g)?.length ?? 0), 0);
  return { parts, added: words("added"), removed: words("removed") };
}

/** Pair pages of two documents for comparison: same index, with null where one runs out. */
export const pagePairs = (a: number, b: number) => Array.from({ length: Math.max(a, b) }, (_, i) => [i < a ? i : null, i < b ? i : null] as const);
