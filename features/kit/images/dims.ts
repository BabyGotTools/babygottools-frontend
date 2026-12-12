/** Pure helpers for the Image Dimensions tool. */

const gcd = (a: number, b: number): number => (b ? gcd(b, a % b) : a);

const COMMON: [string, number][] = [
  ["1:1", 1], ["4:3", 4 / 3], ["3:4", 3 / 4], ["3:2", 3 / 2], ["2:3", 2 / 3], ["16:9", 16 / 9], ["9:16", 9 / 16],
  ["16:10", 16 / 10], ["10:16", 10 / 16], ["5:4", 5 / 4], ["4:5", 4 / 5], ["21:9", 21 / 9], ["2:1", 2], ["1:2", 1 / 2], ["1.91:1", 1.91],
];

/** Exact ratio when it's small ("16:9"), otherwise the nearest common one with "≈" ("≈ 4:3"), or a decimal. */
export function ratioLabel(w: number, h: number): string {
  if (w <= 0 || h <= 0) return "–";
  const g = gcd(w, h);
  const a = w / g, b = h / g;
  if (a <= 32 && b <= 32) return `${a}:${b}`;
  const r = w / h;
  const near = COMMON.reduce((best, c) => (Math.abs(c[1] - r) < Math.abs(best[1] - r) ? c : best));
  if (Math.abs(near[1] - r) / r < 0.015) return `≈ ${near[0]}`;
  return r >= 1 ? `${(Math.round(r * 100) / 100).toString()}:1` : `1:${(Math.round((1 / r) * 100) / 100).toString()}`;
}

export const megapixels = (w: number, h: number) => Math.round((w * h) / 10_000) / 100;

/** Print size at `dpi`, in inches and centimetres, to one decimal. */
export function printSize(w: number, h: number, dpi: number): { in: [number, number]; cm: [number, number] } {
  const r = (v: number) => Math.round(v * 10) / 10;
  return { in: [r(w / dpi), r(h / dpi)], cm: [r((w / dpi) * 2.54), r((h / dpi) * 2.54)] };
}

export const orientation = (w: number, h: number) => (w === h ? "Square" : w > h ? "Landscape" : "Portrait");

/** A CSV cell: quoted when it holds a comma, quote or line break; formula-looking text is defused. */
export function csvCell(v: string | number): string {
  let s = String(v);
  if (typeof v === "string" && /^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}
