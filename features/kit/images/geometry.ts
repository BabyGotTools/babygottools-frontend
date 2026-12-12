/** Sizes and layouts for the crop, rotate, split, combine, contact-sheet and sprite-sheet tools. Pure functions. */

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export const RATIOS: { id: string; label: string; r: number | null }[] = [
  { id: "free", label: "Free", r: null },
  { id: "1:1", label: "1:1 square", r: 1 },
  { id: "4:5", label: "4:5 portrait", r: 4 / 5 },
  { id: "3:4", label: "3:4", r: 3 / 4 },
  { id: "2:3", label: "2:3", r: 2 / 3 },
  { id: "9:16", label: "9:16 story", r: 9 / 16 },
  { id: "4:3", label: "4:3", r: 4 / 3 },
  { id: "3:2", label: "3:2 photo", r: 3 / 2 },
  { id: "16:9", label: "16:9 wide", r: 16 / 9 },
  { id: "21:9", label: "21:9 cinema", r: 21 / 9 },
];

/** "16:9", "1.5" or "4x5" → width / height; null when it can't be read. */
export function parseRatio(text: string): number | null {
  const t = text.trim();
  const m = /^(\d+(?:\.\d+)?)\s*[:x×/]\s*(\d+(?:\.\d+)?)$/i.exec(t);
  if (m) {
    const a = Number(m[1]), b = Number(m[2]);
    return a > 0 && b > 0 ? a / b : null;
  }
  const n = Number(t);
  return Number.isFinite(n) && n > 0 ? n : null;
}

/** The largest rect of a ratio inside w×h, placed by focus (0 = left/top, 0.5 = centre, 1 = right/bottom). */
export function ratioCrop(w: number, h: number, ratio: number, fx = 0.5, fy = 0.5): Rect {
  let cw = w, ch = Math.round(w / ratio);
  if (ch > h) {
    ch = h;
    cw = Math.round(h * ratio);
  }
  cw = Math.max(1, Math.min(w, cw));
  ch = Math.max(1, Math.min(h, ch));
  return { x: Math.round((w - cw) * fx), y: Math.round((h - ch) * fy), w: cw, h: ch };
}

/** Size of a canvas big enough to hold w×h rotated by `deg`. */
export function rotatedSize(w: number, h: number, deg: number): [number, number] {
  const r = (deg * Math.PI) / 180;
  const c = Math.abs(Math.cos(r)), s = Math.abs(Math.sin(r));
  // Snap tiny float noise so 90° turns give exact swaps.
  const W = w * c + h * s, H = w * s + h * c;
  return [Math.round(W - 1e-6), Math.round(H - 1e-6)];
}

/**
 * The largest rectangle with the image's own aspect ratio that fits inside the image rotated by `deg`,
 * centred: what "straighten and crop" keeps.
 */
export function straightenSize(w: number, h: number, deg: number): [number, number] {
  const r = Math.abs(((deg % 180) + 180) % 180);
  const a = ((r > 90 ? 180 - r : r) * Math.PI) / 180;
  if (a === 0) return [w, h];
  const c = Math.cos(a), s = Math.sin(a);
  // Scale k so the k·w × k·h rect, rotated back, fits inside w×h (for the quarter turn, swap sides).
  const k = Math.min(w / (w * c + h * s), h / (w * s + h * c));
  return [Math.max(1, Math.floor(w * k)), Math.max(1, Math.floor(h * k))];
}

/** Clamp a crop rect inside the image and to at least 1×1. */
export function clampRect(r: Rect, w: number, h: number): Rect {
  const cw = Math.max(1, Math.min(w, Math.round(r.w)));
  const ch = Math.max(1, Math.min(h, Math.round(r.h)));
  return { x: Math.max(0, Math.min(w - cw, Math.round(r.x))), y: Math.max(0, Math.min(h - ch, Math.round(r.y))), w: cw, h: ch };
}

/** Split w×h into rows × cols tiles; leftover pixels go to the first tiles so nothing is lost. */
export function splitGrid(w: number, h: number, rows: number, cols: number): (Rect & { row: number; col: number })[] {
  const R = Math.max(1, Math.min(h, Math.round(rows))), C = Math.max(1, Math.min(w, Math.round(cols)));
  const edges = (total: number, n: number) => {
    const base = Math.floor(total / n), extra = total % n;
    const out = [0];
    for (let i = 0; i < n; i++) out.push(out[i] + base + (i < extra ? 1 : 0));
    return out;
  };
  const xs = edges(w, C), ys = edges(h, R);
  const tiles: (Rect & { row: number; col: number })[] = [];
  for (let r = 0; r < R; r++) for (let c = 0; c < C; c++) tiles.push({ row: r + 1, col: c + 1, x: xs[c], y: ys[r], w: xs[c + 1] - xs[c], h: ys[r + 1] - ys[r] });
  return tiles;
}

export type Direction = "horizontal" | "vertical" | "grid";
export type Align = "start" | "center" | "end";

export interface CombineOptions {
  direction: Direction;
  gap: number;
  /** Outer margin around everything. */
  padding: number;
  /** Scale images to the same height (horizontal) or width (vertical); for grids, the same cell. */
  match: boolean;
  align: Align;
  /** Columns for a grid. */
  columns: number;
}

export interface Placed extends Rect {
  index: number;
}

/** Place images side by side, stacked or in a grid. Returns the canvas size and where each image goes. */
export function combineLayout(sizes: [number, number][], o: CombineOptions): { width: number; height: number; items: Placed[] } {
  const n = sizes.length;
  if (!n) return { width: 1, height: 1, items: [] };
  const gap = Math.max(0, o.gap), pad = Math.max(0, o.padding);
  const items: Placed[] = [];
  const off = (space: number, size: number) => (o.align === "start" ? 0 : o.align === "end" ? space - size : Math.round((space - size) / 2));

  if (o.direction === "grid") {
    const cols = Math.max(1, Math.min(n, Math.round(o.columns)));
    const rows = Math.ceil(n / cols);
    // Cell size: the largest image (or, when matching, the median-ish average) so nothing is cut off.
    const cw = o.match ? Math.round(sizes.reduce((s, [w]) => s + w, 0) / n) : Math.max(...sizes.map(([w]) => w));
    const ch = o.match ? Math.round(sizes.reduce((s, [, h]) => s + h, 0) / n) : Math.max(...sizes.map(([, h]) => h));
    sizes.forEach(([w, h], i) => {
      const k = o.match ? Math.min(cw / w, ch / h) : 1;
      const iw = Math.round(w * k), ih = Math.round(h * k);
      const cx = pad + (i % cols) * (cw + gap), cy = pad + Math.floor(i / cols) * (ch + gap);
      items.push({ index: i, x: cx + off(cw, iw), y: cy + off(ch, ih), w: iw, h: ih });
    });
    return { width: pad * 2 + cols * cw + (cols - 1) * gap, height: pad * 2 + rows * ch + (rows - 1) * gap, items };
  }

  const horizontal = o.direction === "horizontal";
  // The shared side (height for a row, width for a column) is the largest, or each is scaled to it.
  const cross = horizontal ? Math.max(...sizes.map(([, h]) => h)) : Math.max(...sizes.map(([w]) => w));
  let pos = pad;
  sizes.forEach(([w, h], i) => {
    const k = o.match ? cross / (horizontal ? h : w) : 1;
    const iw = Math.round(w * k), ih = Math.round(h * k);
    if (horizontal) items.push({ index: i, x: pos, y: pad + off(cross, ih), w: iw, h: ih });
    else items.push({ index: i, x: pad + off(cross, iw), y: pos, w: iw, h: ih });
    pos += (horizontal ? iw : ih) + gap;
  });
  const along = pos - gap + pad;
  return horizontal ? { width: along, height: cross + pad * 2, items } : { width: cross + pad * 2, height: along, items };
}

export interface SheetOptions {
  columns: number;
  /** Width of each thumbnail cell (images are fitted inside, keeping their shape). */
  cell: number;
  /** Cell height as a fraction of the width (0.75 = 4:3 cells). */
  cellRatio: number;
  gap: number;
  margin: number;
  /** Height reserved under each thumbnail for its caption (0 = no captions). */
  caption: number;
  /** Height reserved at the top for a title (0 = none). */
  title: number;
}

/** Contact sheet: each image fitted into a cell, with room for captions and a title. */
export function contactLayout(sizes: [number, number][], o: SheetOptions): { width: number; height: number; cells: (Rect & { image: Rect })[] } {
  const cols = Math.max(1, Math.round(o.columns));
  const rows = Math.max(1, Math.ceil(sizes.length / cols));
  const cw = Math.max(16, Math.round(o.cell));
  const ch = Math.max(16, Math.round(cw * o.cellRatio));
  const rowH = ch + o.caption;
  const cells = sizes.map(([w, h], i) => {
    const x = o.margin + (i % cols) * (cw + o.gap);
    const y = o.margin + o.title + Math.floor(i / cols) * (rowH + o.gap);
    const k = Math.min(cw / w, ch / h);
    const iw = Math.max(1, Math.round(w * k)), ih = Math.max(1, Math.round(h * k));
    return { x, y, w: cw, h: rowH, image: { x: x + Math.round((cw - iw) / 2), y: y + Math.round((ch - ih) / 2), w: iw, h: ih } };
  });
  return { width: o.margin * 2 + cols * cw + (cols - 1) * o.gap, height: o.margin * 2 + o.title + rows * rowH + (rows - 1) * o.gap, cells };
}

export type SpriteLayout = "packed" | "row" | "column" | "grid";

/** Pack sprites into one sheet. "packed" uses shelves (tallest first) under a width near the square root of the area. */
export function packSprites(sizes: [number, number][], layout: SpriteLayout, padding: number): { width: number; height: number; frames: Placed[] } {
  const p = Math.max(0, Math.round(padding));
  const n = sizes.length;
  if (!n) return { width: 1, height: 1, frames: [] };
  const frames: Placed[] = [];
  if (layout === "row" || layout === "column") {
    let pos = 0;
    sizes.forEach(([w, h], i) => {
      frames.push(layout === "row" ? { index: i, x: pos, y: 0, w, h } : { index: i, x: 0, y: pos, w, h });
      pos += (layout === "row" ? w : h) + p;
    });
    const W = layout === "row" ? pos - p : Math.max(...sizes.map(([w]) => w));
    const H = layout === "row" ? Math.max(...sizes.map(([, h]) => h)) : pos - p;
    return { width: W, height: H, frames };
  }
  if (layout === "grid") {
    const cols = Math.ceil(Math.sqrt(n));
    const cw = Math.max(...sizes.map(([w]) => w)), ch = Math.max(...sizes.map(([, h]) => h));
    sizes.forEach(([w, h], i) => frames.push({ index: i, x: (i % cols) * (cw + p), y: Math.floor(i / cols) * (ch + p), w, h }));
    const rows = Math.ceil(n / cols);
    return { width: cols * cw + (cols - 1) * p, height: rows * ch + (rows - 1) * p, frames };
  }
  const area = sizes.reduce((s, [w, h]) => s + (w + p) * (h + p), 0);
  const maxW = Math.max(Math.max(...sizes.map(([w]) => w)), Math.ceil(Math.sqrt(area) * 1.1));
  const order = sizes.map((s, i) => i).sort((a, b) => sizes[b][1] - sizes[a][1] || sizes[b][0] - sizes[a][0]);
  let x = 0, y = 0, shelf = 0, width = 0;
  for (const i of order) {
    const [w, h] = sizes[i];
    if (x > 0 && x + w > maxW) {
      y += shelf + p;
      x = 0;
      shelf = 0;
    }
    frames.push({ index: i, x, y, w, h });
    x += w + p;
    shelf = Math.max(shelf, h);
    width = Math.max(width, x - p);
  }
  frames.sort((a, b) => a.index - b.index);
  return { width, height: y + shelf, frames };
}

/** A safe CSS class part from a file name: "Icon Home@2x.png" → "icon-home-2x". */
export function cssName(file: string): string {
  return (
    file
      .replace(/\.[^.]+$/, "")
      .toLowerCase()
      .replace(/[^a-z0-9_-]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .replace(/^(\d)/, "_$1") || "sprite"
  );
}

/** Unique names: a second "icon" becomes "icon-2". */
export function uniqueNames(names: string[]): string[] {
  const seen = new Map<string, number>();
  return names.map((n) => {
    const c = (seen.get(n) ?? 0) + 1;
    seen.set(n, c);
    return c === 1 ? n : `${n}-${c}`;
  });
}

export function spriteCss(names: string[], frames: Placed[], sheet: { width: number; height: number }, prefix: string, image: string, retina: boolean): string {
  const k = retina ? 2 : 1;
  const base = `.${prefix} {\n  display: inline-block;\n  background-image: url("${image}");\n  background-repeat: no-repeat;${retina ? `\n  background-size: ${sheet.width / k}px ${sheet.height / k}px;` : ""}\n}\n`;
  const rules = frames.map((f) => `.${prefix}-${names[f.index]} {\n  width: ${f.w / k}px;\n  height: ${f.h / k}px;\n  background-position: ${f.x ? `-${f.x / k}px` : "0"} ${f.y ? `-${f.y / k}px` : "0"};\n}`);
  return base + "\n" + rules.join("\n\n") + "\n";
}

/** JSON in the widely used "hash" frame format (TexturePacker, Phaser, PixiJS). */
export function spriteJson(names: string[], files: string[], frames: Placed[], sheet: { width: number; height: number }, image: string): string {
  const out: Record<string, unknown> = {};
  for (const f of frames) out[files[f.index]] = { frame: { x: f.x, y: f.y, w: f.w, h: f.h }, rotated: false, trimmed: false, spriteSourceSize: { x: 0, y: 0, w: f.w, h: f.h }, sourceSize: { w: f.w, h: f.h }, name: names[f.index] };
  return JSON.stringify({ frames: out, meta: { image, size: { w: sheet.width, h: sheet.height }, scale: "1", app: "Baby Got Tools" } }, null, 2);
}
