import fontkit from "@pdf-lib/fontkit";
import type { PDFDocument, PDFFont } from "pdf-lib";
import { pruneFont } from "./pruneFont";

const fontCache = new Map<string, Uint8Array>();

export async function loadFontBytes(path: string): Promise<Uint8Array> {
  const cached = fontCache.get(path);
  if (cached) return cached;

  const response = await fetch(path);
  if (!response.ok) {
    throw new Error(`Could not load font ${path}`);
  }
  const bytes = new Uint8Array(await response.arrayBuffer());
  fontCache.set(path, bytes);
  return bytes;
}

type Glyph = { id: number };
/** The parts of pdf-lib's CustomFontEmbedder this file relies on. */
interface EmbedderShape {
  font: { layout(text: string, features?: unknown): { glyphs: Glyph[] }; getGlyph(id: number): Glyph };
  fontFeatures?: unknown;
  encodeText(text: string): unknown;
  serializeFont(): Promise<Uint8Array>;
  glyphCache: { access(): Glyph[] };
}

/**
 * Embed a TrueType font so that only the glyphs actually drawn end up in the PDF.
 *
 * Don't use pdf-lib's `subset: true`: its fontkit subsetter corrupts outlines, so most letters of
 * Arimo (and other bundled fonts) render blank while copying the text still works. Instead the
 * font is embedded whole (glyph ids unchanged), each glyph is recorded as text is drawn, and when
 * the PDF is saved the font is replaced by a copy with every other outline emptied (pruneFont),
 * and the widths and copy-text tables list only the glyphs used.
 *
 * If pdf-lib's internals ever change shape, this falls back to the full font: larger, still correct.
 */
export async function embedPrunedFont(doc: PDFDocument, bytes: Uint8Array): Promise<PDFFont> {
  doc.registerFontkit(fontkit);
  const font = await doc.embedFont(bytes, { subset: false });
  const e = (font as unknown as { embedder?: Partial<EmbedderShape> }).embedder;
  if (!e || typeof e.encodeText !== "function" || typeof e.serializeFont !== "function" || !e.glyphCache || typeof e.font?.getGlyph !== "function" || typeof e.font.layout !== "function") {
    return font;
  }
  const emb = e as EmbedderShape;
  const used = new Map<number, Glyph>([[0, emb.font.getGlyph(0)]]);
  const encode = emb.encodeText.bind(emb);
  emb.encodeText = (text: string) => {
    for (const g of emb.font.layout(text, emb.fontFeatures).glyphs) used.set(g.id, g);
    return encode(text);
  };
  emb.serializeFont = async () => pruneFont(bytes, used.keys());
  emb.glyphCache = { access: () => [...used.values()].sort((a, b) => a.id - b.id) };
  return font;
}

export async function embedPdfFont(doc: PDFDocument, path: string): Promise<PDFFont> {
  return embedPrunedFont(doc, await loadFontBytes(path));
}
