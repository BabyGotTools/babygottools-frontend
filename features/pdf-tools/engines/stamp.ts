/**
 * Stamping text and images onto PDF pages: page numbers, Bates numbers, headers and footers, dates and
 * watermarks. Pure pdf-lib; the font bytes are passed in so the same code runs in the browser and in tests.
 * Positions are measured on the page as it is shown (after /Rotate), so a stamp at the bottom right stays
 * at the bottom right of a landscape or rotated page.
 */
import { PDFDocument, degrees, rgb, type PDFFont, type PDFImage, type PDFPage } from "pdf-lib";
import { embedPrunedFont } from "./pdfFonts";

export type Slot = "top-left" | "top-center" | "top-right" | "bottom-left" | "bottom-center" | "bottom-right";
export const SLOTS: Slot[] = ["top-left", "top-center", "top-right", "bottom-left", "bottom-center", "bottom-right"];

export interface TemplateContext {
  /** The number shown for this page (after "start at"), already formatted (1, iv, C…). */
  page: number | string;
  /** Total pages in the document. */
  pages: number;
  /** Total numbered pages (pages − skipped). */
  numbered: number;
  date: string;
  file: string;
  bates: string;
}

/** Fill {page} {pages} {total} {date} {file} {bates}; unknown tokens stay as written. */
export function fillTemplate(template: string, c: TemplateContext): string {
  return template.replace(/\{(page|pages|total|date|file|bates)\}/g, (_, k: string) =>
    k === "page" ? String(c.page) : k === "pages" ? String(c.pages) : k === "total" ? String(c.numbered) : k === "date" ? c.date : k === "file" ? c.file : c.bates
  );
}

export interface BatesOptions {
  prefix: string;
  suffix: string;
  start: number;
  digits: number;
}

export const batesLabel = (b: BatesOptions, n: number) => `${b.prefix}${String(Math.max(0, Math.floor(n))).padStart(Math.max(1, b.digits), "0")}${b.suffix}`;

/** Roman numerals for "i, ii, iii" page numbering (1–3999). */
export function roman(n: number, upper = false): string {
  if (n < 1 || n > 3999) return String(n);
  const t: [number, string][] = [[1000, "m"], [900, "cm"], [500, "d"], [400, "cd"], [100, "c"], [90, "xc"], [50, "l"], [40, "xl"], [10, "x"], [9, "ix"], [5, "v"], [4, "iv"], [1, "i"]];
  let out = "";
  for (const [v, s] of t) while (n >= v) (out += s), (n -= v);
  return upper ? out.toUpperCase() : out;
}

export type NumberStyle = "arabic" | "roman" | "ROMAN" | "alpha" | "ALPHA";
export function formatNumber(n: number, style: NumberStyle): string {
  if (style === "roman" || style === "ROMAN") return roman(n, style === "ROMAN");
  if (style === "alpha" || style === "ALPHA") {
    let s = "";
    for (let k = n; k > 0; k = Math.floor((k - 1) / 26)) s = String.fromCharCode(97 + ((k - 1) % 26)) + s;
    return style === "ALPHA" ? s.toUpperCase() : s || String(n);
  }
  return String(n);
}

export interface Box {
  x: number;
  y: number;
  width: number;
  height: number;
}

/**
 * Convert a point measured on the page as displayed (origin bottom-left of the visible page) into the page's own
 * coordinates, with the text angle that makes it read left to right on screen.
 */
export function toPageSpace(vx: number, vy: number, rotation: number, box: Box): { x: number; y: number; rotate: number } {
  const r = ((Math.round(rotation / 90) * 90) % 360 + 360) % 360;
  const { x, y, width: W, height: H } = box;
  if (r === 90) return { x: x + W - vy, y: y + vx, rotate: 90 };
  if (r === 180) return { x: x + W - vx, y: y + H - vy, rotate: 180 };
  if (r === 270) return { x: x + vy, y: y + H - vx, rotate: 270 };
  return { x: x + vx, y: y + vy, rotate: 0 };
}

/** Width and height of the page as displayed. */
export function visibleSize(rotation: number, box: Box): [number, number] {
  const r = ((Math.round(rotation / 90) * 90) % 360 + 360) % 360;
  return r === 90 || r === 270 ? [box.height, box.width] : [box.width, box.height];
}

export function hexColor(hex: string) {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex.trim());
  const v = m ? parseInt(m[1], 16) : 0;
  return rgb(((v >> 16) & 255) / 255, ((v >> 8) & 255) / 255, (v & 255) / 255);
}

/* --------------------------------- text stamps --------------------------------- */

export interface StampItem {
  slot: Slot;
  template: string;
}

export interface StampOptions {
  items: StampItem[];
  fontSize: number;
  color: string;
  /** Distance from the page edge, in points. */
  margin: number;
  opacity: number;
  /** Zero-based pages to stamp; undefined = every page. */
  pages?: number[];
  /** The first stamped page shows this number. */
  startAt: number;
  numberStyle: NumberStyle;
  date: string;
  file: string;
  bates?: BatesOptions;
  /** White box behind the text (covers whatever was printed there). */
  background?: boolean;
  /** Preview: number pages as usual but draw only on this zero-based page. */
  drawOnly?: number;
}

function drawStamp(page: PDFPage, font: PDFFont, text: string, slot: Slot, o: StampOptions) {
  const box = page.getCropBox();
  const rot = page.getRotation().angle;
  const [W, H] = visibleSize(rot, box);
  const size = o.fontSize;
  const lines = text.split("\n");
  const lh = size * 1.2;
  const height = font.heightAtSize(size, { descender: false });
  const blockH = (lines.length - 1) * lh + height;
  const top = slot.startsWith("top");
  // Baseline of the first line, measured from the bottom of the visible page.
  const firstBaseline = top ? H - o.margin - height : o.margin + blockH - height;
  lines.forEach((line, i) => {
    if (!line) return;
    const tw = font.widthOfTextAtSize(line, size);
    const vx = slot.endsWith("left") ? o.margin : slot.endsWith("right") ? W - o.margin - tw : (W - tw) / 2;
    const vy = firstBaseline - i * lh;
    if (o.background) {
      const pad = size * 0.25;
      const bl = toPageSpace(vx - pad, vy - font.heightAtSize(size) + height - pad, rot, box);
      page.drawRectangle({ x: bl.x, y: bl.y, width: tw + pad * 2, height: font.heightAtSize(size) + pad * 2, rotate: degrees(bl.rotate), color: rgb(1, 1, 1) });
    }
    const p = toPageSpace(vx, vy, rot, box);
    page.drawText(line, { x: p.x, y: p.y, size, font, color: hexColor(o.color), opacity: o.opacity, rotate: degrees(p.rotate) });
  });
}

/** Stamp text on pages. `fontBytes` is a TrueType font (Arimo etc.) so any language can be written. */
export async function stampPdf(bytes: Uint8Array | ArrayBuffer, o: StampOptions, fontBytes: Uint8Array): Promise<Uint8Array> {
  const doc = await PDFDocument.load(bytes, { updateMetadata: false });
  const font = await embedPrunedFont(doc, fontBytes);
  const pages = doc.getPages();
  const chosen = o.pages ? [...new Set(o.pages)].filter((i) => i >= 0 && i < pages.length).sort((a, b) => a - b) : pages.map((_, i) => i);
  chosen.forEach((pi, k) => {
    if (o.drawOnly !== undefined && o.drawOnly !== pi) return;
    const ctx: TemplateContext = {
      page: formatNumber(o.startAt + k, o.numberStyle),
      pages: pages.length,
      numbered: chosen.length,
      date: o.date,
      file: o.file,
      bates: o.bates ? batesLabel(o.bates, o.bates.start + k) : "",
    };
    for (const it of o.items) {
      const text = fillTemplate(it.template, ctx);
      if (text.trim()) drawStamp(pages[pi], font, text, it.slot, o);
    }
  });
  return doc.save();
}

/* --------------------------------- watermark --------------------------------- */

export interface WatermarkOptions {
  kind: "text" | "image";
  text: string;
  fontSize: number;
  color: string;
  opacity: number;
  /** Degrees counter-clockwise on the visible page. */
  angle: number;
  /** Repeat across the page in a grid. */
  tiled: boolean;
  /** Image width as a fraction of the page width. */
  imageScale: number;
  pages?: number[];
}

/** Watermark text or an image (PNG/JPG bytes) across pages, centred or tiled. */
export async function watermarkPdf(bytes: Uint8Array | ArrayBuffer, o: WatermarkOptions, fontBytes: Uint8Array | null, image?: { bytes: Uint8Array; type: "png" | "jpg" }): Promise<Uint8Array> {
  const doc = await PDFDocument.load(bytes, { updateMetadata: false });
  let font: PDFFont | null = null;
  let img: PDFImage | null = null;
  if (o.kind === "text") {
    if (!fontBytes) throw new Error("A font is needed for text watermarks");
    font = await embedPrunedFont(doc, fontBytes);
  } else {
    if (!image) throw new Error("Choose an image for the watermark");
    img = image.type === "png" ? await doc.embedPng(image.bytes) : await doc.embedJpg(image.bytes);
  }
  const pages = doc.getPages();
  const chosen = o.pages ? o.pages.filter((i) => i >= 0 && i < pages.length) : pages.map((_, i) => i);
  for (const pi of chosen) {
    const page = pages[pi];
    const box = page.getCropBox();
    const rot = page.getRotation().angle;
    const [W, H] = visibleSize(rot, box);
    let w: number, h: number;
    if (font) {
      w = font.widthOfTextAtSize(o.text, o.fontSize);
      h = font.heightAtSize(o.fontSize, { descender: false });
    } else {
      w = W * o.imageScale;
      h = (w * img!.height) / img!.width;
    }
    const a = (o.angle * Math.PI) / 180;
    const centres: [number, number][] = [];
    if (o.tiled) {
      const stepX = Math.max(w * Math.abs(Math.cos(a)) + h * Math.abs(Math.sin(a)), 40) * 1.4;
      const stepY = Math.max(w * Math.abs(Math.sin(a)) + h * Math.abs(Math.cos(a)), 40) * 1.6;
      for (let cy = stepY / 2, row = 0; cy < H + stepY; cy += stepY, row++) for (let cx = (row % 2) * (stepX / 2); cx < W + stepX; cx += stepX) centres.push([cx, cy]);
    } else centres.push([W / 2, H / 2]);
    for (const [cx, cy] of centres) {
      // Bottom-left corner of the (rotated) block so that its centre lands on (cx, cy).
      const vx = cx - (w / 2) * Math.cos(a) + (h / 2) * Math.sin(a);
      const vy = cy - (w / 2) * Math.sin(a) - (h / 2) * Math.cos(a);
      const p = toPageSpace(vx, vy, rot, box);
      if (font) page.drawText(o.text, { x: p.x, y: p.y, size: o.fontSize, font, color: hexColor(o.color), opacity: o.opacity, rotate: degrees(p.rotate + o.angle) });
      else page.drawImage(img!, { x: p.x, y: p.y, width: w, height: h, opacity: o.opacity, rotate: degrees(p.rotate + o.angle) });
    }
  }
  return doc.save();
}
