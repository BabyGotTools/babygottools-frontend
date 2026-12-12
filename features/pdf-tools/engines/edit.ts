/**
 * Page editing for the Edit & Sign tools. Items are placed on the page as the reader sees it, in points from the
 * top-left corner, and mapped onto the page's own coordinates (rotation included) when saved.
 *
 * - `applyEdits` draws items into the page content: permanent, like ink on paper (Editor, Sign).
 * - `addAnnotations` adds them as PDF comments that viewers list and can remove (Annotate).
 * - `rasterizePages` replaces pages with images, which is how Redact removes what is under the boxes.
 */
import {
  LineCapStyle,
  PDFDict,
  PDFDocument,
  PDFFont,
  PDFHexString,
  PDFName,
  PDFPage,
  PDFArray,
  PDFRef,
  PDFStream,
  PDFString,
  BlendMode,
  degrees,
} from "pdf-lib";
import { embedPrunedFont } from "./pdfFonts";
import { hexColor, toPageSpace, visibleSize } from "./stamp";

export type EditFont = "sans" | "sans-bold" | "serif" | "serif-italic" | "mono";

interface Base {
  id: string;
  page: number;
}

export interface TextItem extends Base {
  kind: "text";
  x: number;
  y: number;
  text: string;
  size: number;
  color: string;
  font: EditFont;
}

export interface ImageItem extends Base {
  kind: "image";
  x: number;
  y: number;
  w: number;
  h: number;
  /** PNG or JPEG bytes. */
  data: Uint8Array;
}

export interface RectItem extends Base {
  kind: "rect";
  x: number;
  y: number;
  w: number;
  h: number;
  /** highlight: translucent marker; whiteout: covers content; box: outline only. */
  style: "highlight" | "whiteout" | "box" | "redact";
  color: string;
  strokeWidth: number;
}

export interface InkItem extends Base {
  kind: "ink";
  strokes: [number, number][][];
  color: string;
  width: number;
}

export interface NoteItem extends Base {
  kind: "note";
  x: number;
  y: number;
  text: string;
  color: string;
}

export type EditItem = TextItem | ImageItem | RectItem | InkItem | NoteItem;

export const LINE_HEIGHT = 1.25;

/** Bounding box of an item in visible points (top-left origin). */
export function itemBounds(it: EditItem, measure?: (t: TextItem) => { w: number; h: number }): { x: number; y: number; w: number; h: number } {
  if (it.kind === "text") {
    const m = measure?.(it) ?? { w: Math.max(...it.text.split("\n").map((l) => l.length)) * it.size * 0.55, h: it.text.split("\n").length * it.size * LINE_HEIGHT };
    return { x: it.x, y: it.y, w: m.w, h: m.h };
  }
  if (it.kind === "ink") {
    const pts = it.strokes.flat();
    const xs = pts.map((p) => p[0]);
    const ys = pts.map((p) => p[1]);
    const pad = it.width / 2;
    return { x: Math.min(...xs) - pad, y: Math.min(...ys) - pad, w: Math.max(...xs) - Math.min(...xs) + it.width, h: Math.max(...ys) - Math.min(...ys) + it.width };
  }
  if (it.kind === "note") return { x: it.x, y: it.y, w: 20, h: 20 };
  return { x: it.x, y: it.y, w: it.w, h: it.h };
}

/** Move an item by (dx, dy) points. */
export function moveItem<T extends EditItem>(it: T, dx: number, dy: number): T {
  if (it.kind === "ink") return { ...it, strokes: it.strokes.map((s) => s.map(([x, y]) => [x + dx, y + dy] as [number, number])) };
  return { ...it, x: (it as { x: number }).x + dx, y: (it as { y: number }).y + dy };
}

/* --------------------------------- geometry --------------------------------- */

interface PageGeo {
  page: PDFPage;
  rotation: number;
  box: { x: number; y: number; width: number; height: number };
  vw: number;
  vh: number;
}

function geo(page: PDFPage): PageGeo {
  const rotation = page.getRotation().angle;
  const box = page.getCropBox();
  const [vw, vh] = visibleSize(rotation, box);
  return { page, rotation, box, vw, vh };
}

/** A visible point (top-left origin, y down) in page coordinates. */
const at = (g: PageGeo, x: number, yTop: number) => toPageSpace(x, g.vh - yTop, g.rotation, g.box);

/** Visible rectangle → normalised page rectangle [x1, y1, x2, y2]. */
function pageRect(g: PageGeo, x: number, y: number, w: number, h: number): [number, number, number, number] {
  const a = at(g, x, y);
  const b = at(g, x + w, y + h);
  return [Math.min(a.x, b.x), Math.min(a.y, b.y), Math.max(a.x, b.x), Math.max(a.y, b.y)];
}

const isPng = (b: Uint8Array) => b[0] === 0x89 && b[1] === 0x50;

/* ------------------------------ draw into content ------------------------------ */

export type FontLoader = (f: EditFont) => Promise<Uint8Array>;

async function fontCache(doc: PDFDocument, load: FontLoader) {
  const cache = new Map<EditFont, PDFFont>();
  return async (f: EditFont) => {
    if (!cache.has(f)) cache.set(f, await embedPrunedFont(doc, await load(f)));
    return cache.get(f)!;
  };
}

/** Draw every item into its page's content. */
export async function applyEdits(bytes: Uint8Array, items: EditItem[], loadFont: FontLoader): Promise<Uint8Array> {
  const doc = await PDFDocument.load(bytes);
  const font = await fontCache(doc, loadFont);
  const images = new Map<Uint8Array, Awaited<ReturnType<typeof doc.embedPng>>>();
  for (const it of items) {
    if (it.page < 0 || it.page >= doc.getPageCount()) continue;
    const g = geo(doc.getPage(it.page));
    const p = g.page;
    if (it.kind === "rect") {
      const c = at(g, it.x, it.y + it.h);
      const col = hexColor(it.color);
      if (it.style === "box") p.drawRectangle({ x: c.x, y: c.y, width: it.w, height: it.h, rotate: degrees(c.rotate), borderColor: col, borderWidth: it.strokeWidth, opacity: 0 });
      else p.drawRectangle({ x: c.x, y: c.y, width: it.w, height: it.h, rotate: degrees(c.rotate), color: col, opacity: it.style === "highlight" ? 0.4 : 1, blendMode: it.style === "highlight" ? BlendMode.Multiply : undefined });
    } else if (it.kind === "image") {
      let img = images.get(it.data);
      if (!img) {
        img = isPng(it.data) ? await doc.embedPng(it.data) : await doc.embedJpg(it.data);
        images.set(it.data, img);
      }
      const c = at(g, it.x, it.y + it.h);
      p.drawImage(img, { x: c.x, y: c.y, width: it.w, height: it.h, rotate: degrees(c.rotate) });
    } else if (it.kind === "text") {
      const f = await font(it.font);
      const ascent = f.heightAtSize(it.size, { descender: false });
      it.text.split("\n").forEach((line, i) => {
        if (!line) return;
        const c = at(g, it.x, it.y + ascent + i * it.size * LINE_HEIGHT);
        p.drawText(line, { x: c.x, y: c.y, size: it.size, font: f, color: hexColor(it.color), rotate: degrees(c.rotate) });
      });
    } else if (it.kind === "ink") {
      for (const s of it.strokes) {
        if (s.length === 1) s.push([s[0][0] + 0.01, s[0][1]]);
        for (let i = 1; i < s.length; i++) {
          const a = at(g, ...s[i - 1]);
          const b = at(g, ...s[i]);
          p.drawLine({ start: { x: a.x, y: a.y }, end: { x: b.x, y: b.y }, thickness: it.width, color: hexColor(it.color), lineCap: LineCapStyle.Round });
        }
      }
    }
  }
  return doc.save();
}

/* --------------------------------- annotations --------------------------------- */

const rgbArr = (hex: string) => {
  const c = hexColor(hex) as unknown as { red: number; green: number; blue: number };
  return [c.red, c.green, c.blue];
};
const n = (v: number) => Math.round(v * 1000) / 1000;

/** PDF date string for "now". */
function pdfNow(d = new Date()) {
  const p = (v: number) => String(v).padStart(2, "0");
  return `D:${d.getUTCFullYear()}${p(d.getUTCMonth() + 1)}${p(d.getUTCDate())}${p(d.getUTCHours())}${p(d.getUTCMinutes())}${p(d.getUTCSeconds())}Z`;
}

/**
 * Add items as standard PDF annotations (comments) with appearance streams, so every viewer shows them and
 * Acrobat, Preview or Edge can still edit or delete them.
 */
export async function addAnnotations(bytes: Uint8Array, items: EditItem[], o: { author: string; loadFont: FontLoader }): Promise<Uint8Array> {
  const doc = await PDFDocument.load(bytes);
  const ctx = doc.context;
  const font = await fontCache(doc, o.loadFont);
  const now = pdfNow();
  let k = 0;
  const gsMultiply = (opacity: number) => ctx.obj({ GS0: ctx.obj({ Type: "ExtGState", BM: "Multiply", CA: opacity, ca: opacity }) });

  for (const it of items) {
    if (it.page < 0 || it.page >= doc.getPageCount()) continue;
    const g = geo(doc.getPage(it.page));
    const base: Record<string, unknown> = { Type: "Annot", F: 4, M: PDFString.of(now), NM: PDFString.of(`bgt-${Date.now().toString(36)}-${k++}`), P: g.page.ref };
    if (o.author) base.T = PDFHexString.fromText(o.author);
    let annot: PDFDict | null = null;

    if (it.kind === "rect") {
      const [x1, y1, x2, y2] = pageRect(g, it.x, it.y, it.w, it.h);
      const col = rgbArr(it.color);
      const w = x2 - x1;
      const h = y2 - y1;
      if (it.style === "box") {
        const sw = it.strokeWidth;
        const stream = ctx.stream(`${col.map(n).join(" ")} RG ${sw} w ${n(x1 + sw / 2)} ${n(y1 + sw / 2)} ${n(w - sw)} ${n(h - sw)} re S`, { Type: "XObject", Subtype: "Form", BBox: [x1, y1, x2, y2] });
        annot = ctx.obj({ ...base, Subtype: "Square", Rect: [x1, y1, x2, y2], C: col, BS: { W: sw }, AP: { N: ctx.register(stream) } });
      } else {
        const opacity = it.style === "highlight" ? 0.4 : 1;
        const stream = ctx.stream(`/GS0 gs ${col.map(n).join(" ")} rg ${n(x1)} ${n(y1)} ${n(w)} ${n(h)} re f`, { Type: "XObject", Subtype: "Form", BBox: [x1, y1, x2, y2], Resources: { ExtGState: gsMultiply(opacity) } });
        annot = ctx.obj({
          ...base,
          Subtype: it.style === "highlight" ? "Highlight" : "Square",
          Rect: [x1, y1, x2, y2],
          ...(it.style === "highlight" ? { QuadPoints: [x1, y2, x2, y2, x1, y1, x2, y1] } : { IC: col, BS: { W: 0 } }),
          C: col,
          CA: opacity,
          AP: { N: ctx.register(stream) },
        });
      }
    } else if (it.kind === "ink") {
      const strokes = it.strokes.map((s) => s.map(([x, y]) => at(g, x, y)));
      const xs = strokes.flat().map((p) => p.x);
      const ys = strokes.flat().map((p) => p.y);
      const pad = it.width;
      const rect = [Math.min(...xs) - pad, Math.min(...ys) - pad, Math.max(...xs) + pad, Math.max(...ys) + pad];
      const col = rgbArr(it.color);
      const path = strokes.map((s) => s.map((p, i) => `${n(p.x)} ${n(p.y)} ${i ? "l" : "m"}`).join(" ") + (s.length === 1 ? ` ${n(s[0].x + 0.01)} ${n(s[0].y)} l` : "")).join(" ");
      const stream = ctx.stream(`${col.map(n).join(" ")} RG ${it.width} w 1 J 1 j ${path} S`, { Type: "XObject", Subtype: "Form", BBox: rect });
      annot = ctx.obj({ ...base, Subtype: "Ink", Rect: rect, InkList: strokes.map((s) => s.flatMap((p) => [n(p.x), n(p.y)])), C: col, BS: { W: it.width }, AP: { N: ctx.register(stream) } });
    } else if (it.kind === "note") {
      const c = at(g, it.x, it.y + 20);
      const col = rgbArr(it.color);
      annot = ctx.obj({ ...base, Subtype: "Text", Rect: [c.x, c.y, c.x + 20, c.y + 20], Contents: PDFHexString.fromText(it.text), Name: "Comment", C: col, Open: false });
    } else if (it.kind === "text") {
      const f = await font(it.font);
      const lines = it.text.split("\n");
      const w = Math.max(...lines.map((l) => f.widthOfTextAtSize(l, it.size))) + 4;
      const h = lines.length * it.size * LINE_HEIGHT + 4;
      const [x1, y1, x2, y2] = pageRect(g, it.x - 2, it.y - 2, w, h);
      const ascent = f.heightAtSize(it.size, { descender: false });
      const col = rgbArr(it.color);
      const body = lines.map((l, i) => (l ? `BT /F0 ${it.size} Tf ${col.map(n).join(" ")} rg 2 ${n(h - 2 - ascent - i * it.size * LINE_HEIGHT)} Td ${f.encodeText(l).toString()} Tj ET` : "")).join("\n");
      // Drawn upright in a w×h box; the matrix turns it with the page so it reads correctly on rotated pages.
      const r = ((Math.round(g.rotation / 90) * 90) % 360 + 360) % 360;
      const cos = [1, 0, -1, 0][r / 90];
      const sin = [0, 1, 0, -1][r / 90];
      const stream = ctx.stream(body, { Type: "XObject", Subtype: "Form", BBox: [0, 0, n(w), n(h)], Matrix: [cos, sin, -sin, cos, 0, 0], Resources: { Font: { F0: f.ref } } });
      annot = ctx.obj({ ...base, Subtype: "FreeText", Rect: [x1, y1, x2, y2], Contents: PDFHexString.fromText(it.text), DA: PDFString.of(`/Helv ${it.size} Tf ${col.map(n).join(" ")} rg`), Rotate: r, BS: { W: 0 }, AP: { N: ctx.register(stream) } });
    } else if (it.kind === "image") {
      const img = isPng(it.data) ? await doc.embedPng(it.data) : await doc.embedJpg(it.data);
      const [x1, y1, x2, y2] = pageRect(g, it.x, it.y, it.w, it.h);
      const r = ((Math.round(g.rotation / 90) * 90) % 360 + 360) % 360;
      const cos = [1, 0, -1, 0][r / 90];
      const sin = [0, 1, 0, -1][r / 90];
      const stream = ctx.stream(`q ${n(it.w)} 0 0 ${n(it.h)} 0 0 cm /Im0 Do Q`, { Type: "XObject", Subtype: "Form", BBox: [0, 0, n(it.w), n(it.h)], Matrix: [cos, sin, -sin, cos, 0, 0], Resources: { XObject: { Im0: img.ref } } });
      annot = ctx.obj({ ...base, Subtype: "Stamp", Name: "Image", Rect: [x1, y1, x2, y2], AP: { N: ctx.register(stream) } });
    }
    if (annot) g.page.node.addAnnot(ctx.register(annot));
  }
  return doc.save();
}

/** Number of annotations on each page, for tests and summaries. */
export async function annotationCounts(bytes: Uint8Array): Promise<number[]> {
  const doc = await PDFDocument.load(bytes);
  return doc.getPages().map((p) => p.node.Annots()?.size() ?? 0);
}

/* ---------------------------------- redaction ---------------------------------- */

/** Point every reference to `from` at `to` instead (bookmarks, links, named destinations, form widgets…). */
function replaceRefs(doc: PDFDocument, from: PDFRef, to: PDFRef) {
  const same = (v: unknown) => v instanceof PDFRef && v.objectNumber === from.objectNumber && v.generationNumber === from.generationNumber;
  const walk = (o: unknown, depth: number) => {
    if (depth > 64) return;
    if (o instanceof PDFStream) return walk(o.dict, depth + 1);
    if (o instanceof PDFDict) {
      for (const [k, v] of o.entries()) {
        if (same(v)) o.set(k, to);
        else if (v instanceof PDFDict || v instanceof PDFArray) walk(v, depth + 1);
      }
    } else if (o instanceof PDFArray) {
      for (let i = 0; i < o.size(); i++) {
        const v = o.get(i);
        if (same(v)) o.set(i, to);
        else if (v instanceof PDFDict || v instanceof PDFArray) walk(v, depth + 1);
      }
    }
  };
  for (const [, o] of doc.context.enumerateIndirectObjects()) walk(o, 0);
  walk(doc.context.trailerInfo.Root, 0);
}

/** Remove form fields (or their widgets) that sat on a redacted page, so their values go too. */
function dropFields(doc: PDFDocument, widgets: Set<string>) {
  const acro = doc.catalog.lookupMaybe(PDFName.of("AcroForm"), PDFDict);
  const fields = acro?.lookupMaybe(PDFName.of("Fields"), PDFArray);
  if (!fields) return;
  const keep = (ref: unknown): boolean => {
    if (ref instanceof PDFRef && widgets.has(ref.toString())) return false;
    const f = ref instanceof PDFRef ? doc.context.lookup(ref) : ref;
    if (!(f instanceof PDFDict)) return true;
    const kids = f.lookupMaybe(PDFName.of("Kids"), PDFArray);
    if (!kids) return true;
    const left = kids.asArray().filter(keep);
    if (!left.length) return false;
    f.set(PDFName.of("Kids"), doc.context.obj(left));
    return true;
  };
  acro!.set(PDFName.of("Fields"), doc.context.obj(fields.asArray().filter(keep)));
}

/**
 * Replace pages with flat images (already rendered with the black boxes burned in). Everything that was on those
 * pages — text, vector shapes, hidden layers, comments, links, form values — is gone; other pages are untouched.
 *
 * `rewrite` must write only the objects still in use (qpdf does): pdf-lib alone would also save the old,
 * now-unused page content, leaving the redacted text inside the file.
 */
export async function rasterizePages(bytes: Uint8Array, pages: Map<number, { data: Uint8Array }>, opts: { stripMetadata: boolean; rewrite: (b: Uint8Array) => Promise<Uint8Array> }): Promise<Uint8Array> {
  const doc = await PDFDocument.load(bytes);
  for (const [i, { data }] of [...pages.entries()].sort((a, b) => a[0] - b[0])) {
    if (i < 0 || i >= doc.getPageCount()) continue;
    const old = doc.getPage(i);
    const g = geo(old);
    const widgets = new Set((old.node.Annots()?.asArray() ?? []).map((r) => r.toString()));
    const img = isPng(data) ? await doc.embedPng(data) : await doc.embedJpg(data);
    const fresh = doc.insertPage(i, [g.vw, g.vh]);
    fresh.drawImage(img, { x: 0, y: 0, width: g.vw, height: g.vh });
    doc.removePage(i + 1);
    replaceRefs(doc, old.ref, fresh.ref);
    dropFields(doc, widgets);
  }
  if (pages.size) {
    // Tags point into the old page content and can carry its text (ActualText, Alt): they no longer apply.
    doc.catalog.delete(PDFName.of("StructTreeRoot"));
    doc.catalog.delete(PDFName.of("MarkInfo"));
  }
  if (opts.stripMetadata) {
    for (const key of ["Title", "Author", "Subject", "Keywords", "Creator", "Producer"]) (doc as unknown as { getInfoDict(): PDFDict }).getInfoDict().delete(PDFName.of(key));
    doc.catalog.delete(PDFName.of("Metadata"));
  }
  return opts.rewrite(await doc.save({ updateFieldAppearances: false }));
}

/* ----------------------------------- search ----------------------------------- */

export interface TextRun {
  str: string;
  /** Visible box of the run in points, top-left origin. */
  x: number;
  y: number;
  w: number;
  h: number;
  /** Which way the text advances on screen (default left to right). Rotated pages show text running down or up. */
  dir?: "ltr" | "rtl" | "ttb" | "btt";
}

/**
 * A text item's visible box, from its matrix in viewport space (top-left origin, y down) and its advance length.
 * Returns null for skewed text that is not axis-aligned on screen.
 */
export function textRunFrom(str: string, tx: number[], advance: number): TextRun | null {
  const len = Math.hypot(tx[0], tx[1]);
  const h = Math.hypot(tx[2], tx[3]);
  if (!len || !h || !str) return null;
  const ax = tx[0] / len, ay = tx[1] / len;
  const ux = tx[2] / h, uy = tx[3] / h;
  let dir: TextRun["dir"];
  if (Math.abs(ay) < 0.01) dir = ax > 0 ? "ltr" : "rtl";
  else if (Math.abs(ax) < 0.01) dir = ay > 0 ? "ttb" : "btt";
  else return null;
  const xs: number[] = [], ys: number[] = [];
  for (const t of [0, advance]) for (const v of [-0.25 * h, 0.85 * h]) {
    xs.push(tx[4] + ax * t + ux * v);
    ys.push(tx[5] + ay * t + uy * v);
  }
  const x = Math.min(...xs), y = Math.min(...ys);
  return { str, x, y, w: Math.max(...xs) - x, h: Math.max(...ys) - y, dir };
}

/**
 * Boxes around every occurrence of `query` in a page's text runs (case-insensitive). Positions inside a run are
 * estimated from its width, as PDF.js doesn't give per-letter positions; a small margin covers the estimate.
 */
/**
 * Boxes over every match of `query` in the runs. `measure` gives the width of a string in any unit; it places a match
 * inside its run by letter widths (without it every letter counts as equally wide). Boxes reach a little past the
 * match on every side, because the PDF's own font may be narrower or wider than the measuring font.
 */
export function matchBoxes(runs: TextRun[], query: string, wholeWords = false, measure?: (s: string) => number): { x: number; y: number; w: number; h: number }[] {
  const q = query.trim().toLowerCase();
  if (!q) return [];
  const out: { x: number; y: number; w: number; h: number }[] = [];
  const re = new RegExp(wholeWords ? `(?<![\\p{L}\\p{N}])${q.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?![\\p{L}\\p{N}])` : q.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "giu");
  for (const r of runs) {
    if (!r.str) continue;
    const dir = r.dir ?? "ltr";
    const across = dir === "ltr" || dir === "rtl";
    const length = across ? r.w : r.h;
    const thick = across ? r.h : r.w;
    const total = measure?.(r.str) || 0;
    const at = (n: number) => (total > 0 ? (measure!(r.str.slice(0, n)) / total) * length : (n / r.str.length) * length);
    const pad = thick * 0.12;
    for (const m of r.str.toLowerCase().matchAll(re)) {
      const a0 = at(m.index!), a1 = at(m.index! + m[0].length);
      // Reach a third of the line height past each end, so the first and last letters are always covered.
      const slack = thick * 0.3;
      const start = Math.max(0, a0 - slack), size = Math.min(length, a1 + slack) - start;
      if (dir === "ltr") out.push({ x: r.x + start, y: r.y - pad, w: size, h: r.h + pad * 2 });
      else if (dir === "rtl") out.push({ x: r.x + r.w - start - size, y: r.y - pad, w: size, h: r.h + pad * 2 });
      else if (dir === "ttb") out.push({ x: r.x - pad, y: r.y + start, w: r.w + pad * 2, h: size });
      else out.push({ x: r.x - pad, y: r.y + r.h - start - size, w: r.w + pad * 2, h: size });
    }
  }
  return out;
}

