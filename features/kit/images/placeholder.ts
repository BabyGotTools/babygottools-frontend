/** Pure SVG for the Placeholder Image tool. */

export interface PlaceholderOptions {
  width: number;
  height: number;
  background: string;
  color: string;
  /** Empty = "W × H". */
  text: string;
  /** Font size in px; 0 = automatic. */
  fontSize: number;
  bold: boolean;
}

export const PLACEHOLDER_DEFAULTS: PlaceholderOptions = { width: 1200, height: 630, background: "#cbd5e1", color: "#334155", text: "", fontSize: 0, bold: true };

export const placeholderText = (o: Pick<PlaceholderOptions, "width" | "height" | "text">) => o.text.trim() || `${o.width} × ${o.height}`;

/** Automatic font size: fits the text in about 80% of the width and 40% of the height. */
export function autoFontSize(text: string, w: number, h: number): number {
  const lines = text.split("\n");
  const longest = Math.max(1, ...lines.map((l) => [...l].length));
  return Math.max(6, Math.floor(Math.min((w * 0.8) / (longest * 0.58), (h * 0.4) / lines.length)));
}

const xml = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const hex = (c: string, fallback: string) => (/^#[0-9a-f]{3}([0-9a-f]{3})?$/i.test(c) ? c : fallback);

export function placeholderSvg(o: PlaceholderOptions): string {
  const w = Math.max(1, Math.round(o.width)), h = Math.max(1, Math.round(o.height));
  const text = placeholderText(o);
  const size = o.fontSize > 0 ? o.fontSize : autoFontSize(text, w, h);
  const lines = text.split("\n");
  const lh = size * 1.2;
  const y0 = h / 2 - ((lines.length - 1) * lh) / 2;
  const tspans = lines.map((l, i) => `<tspan x="${w / 2}" y="${Math.round((y0 + i * lh) * 100) / 100}">${xml(l)}</tspan>`).join("");
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}"><rect width="100%" height="100%" fill="${hex(o.background, "#cccccc")}"/><text fill="${hex(o.color, "#333333")}" font-family="Arial, Helvetica, sans-serif" font-size="${size}" font-weight="${o.bold ? 700 : 400}" text-anchor="middle" dominant-baseline="central">${tspans}</text></svg>`;
}

/** Data URI for `src=""` or CSS, URL-encoded (smaller than base64 for SVG). */
export const svgDataUri = (svg: string) => `data:image/svg+xml,${encodeURIComponent(svg).replace(/%20/g, " ").replace(/%3D/g, "=").replace(/%3A/g, ":").replace(/%2F/g, "/").replace(/'/g, "%27")}`;

export const PLACEHOLDER_PRESETS: { label: string; w: number; h: number }[] = [
  { label: "Open Graph 1200 × 630", w: 1200, h: 630 },
  { label: "Full HD 1920 × 1080", w: 1920, h: 1080 },
  { label: "HD 1280 × 720", w: 1280, h: 720 },
  { label: "Square 1080 × 1080", w: 1080, h: 1080 },
  { label: "Portrait 1080 × 1350", w: 1080, h: 1350 },
  { label: "Story 1080 × 1920", w: 1080, h: 1920 },
  { label: "Banner 728 × 90", w: 728, h: 90 },
  { label: "Medium rectangle 300 × 250", w: 300, h: 250 },
  { label: "Thumbnail 400 × 300", w: 400, h: 300 },
  { label: "Avatar 256 × 256", w: 256, h: 256 },
];
