/** Pure helpers for the GIF Maker: frame order and fitting frames into one size. */

/** Frame indexes to play. Boomerang plays forward then back without repeating the end frames. */
export function frameOrder(n: number, boomerang: boolean, reverse = false): number[] {
  const fwd = Array.from({ length: n }, (_, i) => i);
  const base = reverse ? fwd.reverse() : fwd;
  if (!boomerang || n < 3) return base;
  return [...base, ...base.slice(1, -1).reverse()];
}

/** Output size: the first frame's shape scaled so its long side is `maxSide` (never enlarged). */
export function gifSize(first: [number, number], maxSide: number): [number, number] {
  const [w, h] = first;
  const k = Math.min(1, maxSide / Math.max(w, h));
  return [Math.max(1, Math.round(w * k)), Math.max(1, Math.round(h * k))];
}

export type Fit = "contain" | "cover" | "stretch";

/** Where to draw a `sw`×`sh` frame inside a `W`×`H` box. */
export function fitRect(sw: number, sh: number, W: number, H: number, fit: Fit): { x: number; y: number; w: number; h: number } {
  if (fit === "stretch") return { x: 0, y: 0, w: W, h: H };
  const k = fit === "contain" ? Math.min(W / sw, H / sh) : Math.max(W / sw, H / sh);
  const w = sw * k, h = sh * k;
  return { x: (W - w) / 2, y: (H - h) / 2, w, h };
}

/** gifenc's repeat value: 0 = forever, -1 = play once, n = repeat n more times. */
export const repeatValue = (loops: number) => (loops <= 0 ? 0 : loops === 1 ? -1 : loops - 1);

/** GIF delays are stored in hundredths of a second; browsers treat under 20 ms as 100 ms. */
export const safeDelay = (ms: number) => Math.max(20, Math.round(ms / 10) * 10);
