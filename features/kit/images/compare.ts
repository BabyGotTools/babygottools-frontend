/** Pure pixel comparison for the Image Compare tool. */
import { px, type Px } from "./effects";

export interface DiffResult {
  /** Changed pixels in `color` over a faded copy of A. */
  image: Px;
  changed: number;
  total: number;
  /** Largest per-channel difference seen, 0–255. */
  maxDelta: number;
}

/**
 * Compare two images of the same size. A pixel counts as changed when any channel (including alpha)
 * differs by more than `tolerance` (0–255).
 */
export function diffPx(a: Px, b: Px, tolerance = 0, color: [number, number, number] = [255, 0, 80]): DiffResult {
  if (a.width !== b.width || a.height !== b.height) throw new Error("Images must be the same size");
  const out = px(a.width, a.height);
  let changed = 0, maxDelta = 0;
  for (let i = 0; i < a.data.length; i += 4) {
    const d = Math.max(Math.abs(a.data[i] - b.data[i]), Math.abs(a.data[i + 1] - b.data[i + 1]), Math.abs(a.data[i + 2] - b.data[i + 2]), Math.abs(a.data[i + 3] - b.data[i + 3]));
    if (d > maxDelta) maxDelta = d;
    if (d > tolerance) {
      changed++;
      out.data[i] = color[0]; out.data[i + 1] = color[1]; out.data[i + 2] = color[2]; out.data[i + 3] = 255;
    } else {
      // Faded greyscale of A so the changes stand out.
      const y = (0.2126 * a.data[i] + 0.7152 * a.data[i + 1] + 0.0722 * a.data[i + 2]) * 0.35 + 255 * 0.65;
      out.data[i] = out.data[i + 1] = out.data[i + 2] = y;
      out.data[i + 3] = 255;
    }
  }
  return { image: out, changed, total: a.width * a.height, maxDelta };
}

/** Bounding box of the changed pixels, or null when nothing changed. */
export function changedBounds(a: Px, b: Px, tolerance = 0): { x: number; y: number; w: number; h: number } | null {
  let x0 = Infinity, y0 = Infinity, x1 = -1, y1 = -1;
  for (let y = 0; y < a.height; y++) for (let x = 0; x < a.width; x++) {
    const i = (y * a.width + x) * 4;
    let d = 0;
    for (let c = 0; c < 4; c++) d = Math.max(d, Math.abs(a.data[i + c] - b.data[i + c]));
    if (d > tolerance) {
      if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
    }
  }
  return x1 < 0 ? null : { x: x0, y: y0, w: x1 - x0 + 1, h: y1 - y0 + 1 };
}
