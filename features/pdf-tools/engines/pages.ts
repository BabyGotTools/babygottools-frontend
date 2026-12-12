/**
 * Page-geometry tools added in Phase 2: margins, resize, crop, booklet, duplicate, reverse and front/back
 * interleave. Everything works on the page as the reader sees it, so a page with /Rotate is handled the
 * same as an upright one. Pure functions over bytes; the qpdf ones take the toolkit so tests can pass their own.
 */
import { PDFArray, PDFDict, PDFDocument, PDFNumber, PDFName, PDFPage, degrees, pushGraphicsState, popGraphicsState, concatTransformationMatrix } from "pdf-lib";

export interface Sides {
  top: number;
  right: number;
  bottom: number;
  left: number;
}

export const NO_SIDES: Sides = { top: 0, right: 0, bottom: 0, left: 0 };

const norm = (r: number) => ((Math.round(r / 90) * 90) % 360 + 360) % 360;

/** Map sides as the reader sees them onto the page's unrotated box (/Rotate turns the page clockwise). */
export function visibleToBox(s: Sides, rotation: number): Sides {
  switch (norm(rotation)) {
    case 90:
      return { left: s.top, top: s.right, right: s.bottom, bottom: s.left };
    case 180:
      return { left: s.right, top: s.bottom, right: s.left, bottom: s.top };
    case 270:
      return { left: s.bottom, top: s.left, right: s.top, bottom: s.right };
    default:
      return { ...s };
  }
}

const quarter = (p: PDFPage) => norm(p.getRotation().angle) % 180 === 90;

/** Size of the page as the reader sees it (crop box, rotation applied). */
export function visibleSize(p: PDFPage): { width: number; height: number } {
  const b = p.getCropBox();
  return quarter(p) ? { width: b.height, height: b.width } : { width: b.width, height: b.height };
}

const pick = (count: number, pages?: number[]) => new Set(pages ?? Array.from({ length: count }, (_, i) => i));

/* ---------------------------------- margins ---------------------------------- */

/** Add white space around pages by growing their boxes outwards. Content is untouched, so nothing is resampled. */
export async function addMargins(bytes: Uint8Array, margins: Sides, pages?: number[]): Promise<Uint8Array> {
  const doc = await PDFDocument.load(bytes);
  const use = pick(doc.getPageCount(), pages);
  doc.getPages().forEach((p, i) => {
    if (!use.has(i)) return;
    const m = visibleToBox(margins, p.getRotation().angle);
    const b = p.getCropBox();
    const x = b.x - m.left;
    const y = b.y - m.bottom;
    const w = b.width + m.left + m.right;
    const h = b.height + m.bottom + m.top;
    p.setMediaBox(x, y, w, h);
    p.setCropBox(x, y, w, h);
    clearBox(p, "BleedBox");
    clearBox(p, "TrimBox");
    clearBox(p, "ArtBox");
  });
  return doc.save();
}

function clearBox(p: PDFPage, name: string) {
  p.node.delete(PDFName.of(name));
}

/* ---------------------------------- resize ---------------------------------- */

export type FitMode = "fit" | "fill" | "stretch";

export interface ResizeOptions {
  /** Target size as the reader sees it, in points. */
  width: number;
  height: number;
  fit: FitMode;
  /** Turn the target to match each page's orientation (a landscape page gets a landscape sheet). */
  matchOrientation: boolean;
  pages?: number[];
}

/** Numbers in an annotation that are page coordinates, as [x, y, x, y…] arrays. */
const POINT_KEYS = ["Rect", "QuadPoints", "L", "Vertices", "CL"];

function transformAnnots(p: PDFPage, sx: number, sy: number, tx: number, ty: number) {
  const annots = p.node.Annots();
  if (!annots) return;
  const map = (arr: PDFArray) => {
    for (let k = 0; k + 1 < arr.size(); k += 2) {
      const x = arr.lookup(k);
      const y = arr.lookup(k + 1);
      if (x instanceof PDFNumber && y instanceof PDFNumber) {
        arr.set(k, PDFNumber.of(x.asNumber() * sx + tx));
        arr.set(k + 1, PDFNumber.of(y.asNumber() * sy + ty));
      }
    }
  };
  for (let i = 0; i < annots.size(); i++) {
    const a = annots.lookup(i);
    if (!(a instanceof PDFDict)) continue;
    for (const key of POINT_KEYS) {
      const v = a.lookup(PDFName.of(key));
      if (v instanceof PDFArray) map(v);
    }
    const ink = a.lookup(PDFName.of("InkList"));
    if (ink instanceof PDFArray) for (let j = 0; j < ink.size(); j++) {
      const path = ink.lookup(j);
      if (path instanceof PDFArray) map(path);
    }
  }
}

/** Put the page's content through a transform: x' = sx·x + tx, y' = sy·y + ty. Links and notes move with it. */
function transformPage(p: PDFPage, sx: number, sy: number, tx: number, ty: number) {
  p.node.normalize();
  // Makes sure the page has a content stream to wrap (pdf-lib's own scaleContent does the same).
  (p as unknown as { getContentStream(): unknown }).getContentStream();
  const start = p.doc.context.register(p.doc.context.contentStream([pushGraphicsState(), concatTransformationMatrix(sx, 0, 0, sy, tx, ty)]));
  const end = p.doc.context.register(p.doc.context.contentStream([popGraphicsState()]));
  p.node.wrapContentStreams(start, end);
  transformAnnots(p, sx, sy, tx, ty);
}

/** Change the paper size of pages, scaling the content to fit, fill or stretch, centred on the new sheet. */
export async function resizePdf(bytes: Uint8Array, o: ResizeOptions): Promise<Uint8Array> {
  const doc = await PDFDocument.load(bytes);
  const use = pick(doc.getPageCount(), o.pages);
  doc.getPages().forEach((p, i) => {
    if (!use.has(i)) return;
    const b = p.getCropBox();
    const vis = visibleSize(p);
    let tw = o.width;
    let th = o.height;
    if (o.matchOrientation && (vis.width > vis.height) !== (tw > th) && vis.width !== vis.height) [tw, th] = [th, tw];
    // Work in the unrotated box: a quarter-turned page shows its box sideways.
    const [W, H] = quarter(p) ? [th, tw] : [tw, th];
    let sx = W / b.width;
    let sy = H / b.height;
    if (o.fit === "fit") sx = sy = Math.min(sx, sy);
    else if (o.fit === "fill") sx = sy = Math.max(sx, sy);
    const tx = (W - b.width * sx) / 2 - b.x * sx;
    const ty = (H - b.height * sy) / 2 - b.y * sy;
    transformPage(p, sx, sy, tx, ty);
    p.setMediaBox(0, 0, W, H);
    p.setCropBox(0, 0, W, H);
    clearBox(p, "BleedBox");
    clearBox(p, "TrimBox");
    clearBox(p, "ArtBox");
  });
  return doc.save();
}

/* ----------------------------------- crop ----------------------------------- */

/** Trim pages by moving their visible edges in. `margins` may differ per page (auto-trim). */
export async function cropPdf(bytes: Uint8Array, margins: Sides | ((index: number) => Sides | null), pages?: number[]): Promise<Uint8Array> {
  const doc = await PDFDocument.load(bytes);
  const use = pick(doc.getPageCount(), pages);
  doc.getPages().forEach((p, i) => {
    if (!use.has(i)) return;
    const vis = typeof margins === "function" ? margins(i) : margins;
    if (!vis) return;
    const m = visibleToBox(vis, p.getRotation().angle);
    const b = p.getCropBox();
    const w = b.width - m.left - m.right;
    const h = b.height - m.top - m.bottom;
    if (w < 1 || h < 1) throw new Error(`The crop leaves nothing of page ${i + 1}. Use smaller margins.`);
    const x = b.x + m.left;
    const y = b.y + m.bottom;
    p.setMediaBox(x, y, w, h);
    p.setCropBox(x, y, w, h);
    clearBox(p, "BleedBox");
    clearBox(p, "TrimBox");
    clearBox(p, "ArtBox");
  });
  return doc.save();
}

/**
 * Where the ink is on a rendered page: margins (in pixels) from each edge to the first pixel that is not near-white.
 * Returns null for a blank page.
 */
export function inkMargins(data: Uint8ClampedArray, width: number, height: number, tolerance = 16): Sides | null {
  const limit = 255 - tolerance;
  let top = height,
    bottom = -1,
    left = width,
    right = -1;
  for (let y = 0; y < height; y++) {
    let row = y * width * 4;
    for (let x = 0; x < width; x++, row += 4) {
      if (data[row + 3] < 16) continue;
      if (data[row] < limit || data[row + 1] < limit || data[row + 2] < limit) {
        if (y < top) top = y;
        if (y > bottom) bottom = y;
        if (x < left) left = x;
        if (x > right) right = x;
      }
    }
  }
  if (bottom < 0) return null;
  return { top, left, bottom: height - 1 - bottom, right: width - 1 - right };
}

/* ---------------------------------- booklet ---------------------------------- */

/**
 * Saddle-stitch order: for each sheet, [front-left, front-right, back-left, back-right] as zero-based page
 * indexes, with -1 for a blank. Pages are padded to a multiple of four. Right-to-left binding mirrors each side.
 */
export function bookletOrder(count: number, rightToLeft = false): number[][] {
  const n = Math.max(4, Math.ceil(count / 4) * 4);
  const at = (i: number) => (i < count ? i : -1);
  const sheets: number[][] = [];
  for (let s = 0; s < n / 4; s++) {
    const front = [at(n - 1 - 2 * s), at(2 * s)];
    const back = [at(2 * s + 1), at(n - 2 - 2 * s)];
    sheets.push(rightToLeft ? [front[1], front[0], back[1], back[0]] : [...front, ...back]);
  }
  return sheets;
}

export interface BookletOptions {
  /** Sheet size in points, portrait (it is laid landscape). null = twice the first page's width. */
  sheet: { width: number; height: number } | null;
  rightToLeft: boolean;
  /** Space between the page and the fold, in points. */
  gutter: number;
}

/** Arrange pages 2-up on landscape sheets in booklet order: print double-sided (flip on short edge), fold, staple. */
export async function bookletPdf(bytes: Uint8Array, o: BookletOptions): Promise<Uint8Array> {
  const src = await PDFDocument.load(bytes);
  const count = src.getPageCount();
  if (!count) throw new Error("The PDF has no pages");
  const first = visibleSize(src.getPage(0));
  const sheetW = o.sheet ? Math.max(o.sheet.width, o.sheet.height) : first.width * 2;
  const sheetH = o.sheet ? Math.min(o.sheet.width, o.sheet.height) : first.height;
  const out = await PDFDocument.create();
  const copies = await out.copyPages(src, src.getPageIndices());
  const embedded = new Map<number, Awaited<ReturnType<typeof out.embedPage>> | null>();
  const half = sheetW / 2;
  const cellW = half - o.gutter;

  const place = async (target: PDFPage, index: number, side: 0 | 1) => {
    if (index < 0) return;
    const page = copies[index];
    const rot = norm(page.getRotation().angle);
    if (!embedded.has(index)) {
      page.setRotation(degrees(0));
      const b = page.getCropBox();
      embedded.set(index, page.node.Contents() === undefined ? null : await out.embedPage(page, { left: b.x, bottom: b.y, right: b.x + b.width, top: b.y + b.height }));
    }
    const e = embedded.get(index);
    if (!e) return;
    const { width, height } = e;
    const q = rot % 180 === 90;
    const vw = q ? height : width;
    const vh = q ? width : height;
    const s = Math.min(cellW / vw, sheetH / vh);
    // Inner edge sits at the fold; centre vertically.
    const cx = side === 0 ? half - o.gutter - (vw * s) / 2 : half + o.gutter + (vw * s) / 2;
    const cy = sheetH / 2;
    // drawPage rotates counter-clockwise about (x, y); /Rotate is clockwise, so turn by -rot around the corner
    // that lands bottom-left.
    const r = (360 - rot) % 360;
    const w = width * s;
    const h = height * s;
    const corner = r === 0 ? [cx - w / 2, cy - h / 2] : r === 90 ? [cx + h / 2, cy - w / 2] : r === 180 ? [cx + w / 2, cy + h / 2] : [cx - h / 2, cy + w / 2];
    target.drawPage(e, { x: corner[0], y: corner[1], xScale: s, yScale: s, rotate: degrees(r) });
  };

  for (const [fl, fr, bl, br] of bookletOrder(count, o.rightToLeft)) {
    const front = out.addPage([sheetW, sheetH]);
    await place(front, fl, 0);
    await place(front, fr, 1);
    const back = out.addPage([sheetW, sheetH]);
    await place(back, bl, 0);
    await place(back, br, 1);
  }
  return out.save();
}

/* --------------------------------- duplicate --------------------------------- */

export type DuplicateMode = "each" | "whole";

/** Order of pages after duplicating: "each" puts the copies next to the page, "whole" repeats the document. */
export function duplicateOrder(count: number, copies: number, mode: DuplicateMode, pages?: number[]): number[] {
  const use = pick(count, pages);
  const all = Array.from({ length: count }, (_, i) => i);
  if (mode === "whole") {
    const sel = all.filter((i) => use.has(i));
    return [...all, ...Array.from({ length: copies }, () => sel).flat()];
  }
  return all.flatMap((i) => (use.has(i) ? Array(copies + 1).fill(i) : [i]));
}

export async function duplicatePages(bytes: Uint8Array, order: number[]): Promise<Uint8Array> {
  const src = await PDFDocument.load(bytes);
  const out = await PDFDocument.create();
  const pages = await out.copyPages(src, order);
  pages.forEach((p) => out.addPage(p));
  const t = src.getTitle();
  if (t) out.setTitle(t);
  return out.save();
}

/* ------------------------------ reverse / interleave ------------------------------ */

interface Toolkit {
  reversePages(pdf: Uint8Array): Promise<Uint8Array>;
  collate(sources: ReadonlyArray<Uint8Array | { data: Uint8Array; pages?: string }>, options?: { groupSize?: number }): Promise<Uint8Array>;
}

/** Last page first. qpdf keeps bookmarks, links and forms. */
export const reversePdf = (tk: Toolkit, bytes: Uint8Array) => tk.reversePages(bytes);

/**
 * Merge separately scanned fronts and backs: front 1, back 1, front 2… A duplex-less scanner feeds the stack
 * flipped, so the backs usually come out last-first: `backsReversed` undoes that.
 */
export const interleavePdf = (tk: Toolkit, fronts: Uint8Array, backs: Uint8Array, backsReversed: boolean) =>
  tk.collate([fronts, backsReversed ? { data: backs, pages: "z-1" } : backs]);
