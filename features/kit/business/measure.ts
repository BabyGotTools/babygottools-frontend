/** Font measurements for business documents, straight from the font files (fontkit). */
import fontkit from "@pdf-lib/fontkit";
import type { Measure } from "./layout";

export interface FontBytes {
  regular: Uint8Array;
  bold: Uint8Array;
}

type FkFont = { layout(s: string): { glyphs: { id: number; advanceWidth: number }[] }; unitsPerEm: number; hasGlyphForCodePoint(cp: number): boolean };

export interface FontMeasure extends Measure {
  /** Glyph ids the text uses, as pdf-lib will encode them. */
  glyphIds(text: string, bold: boolean): number[];
}

/**
 * Measurements from the font files themselves, summed the way pdf-lib draws: glyph advances
 * without kerning (the SVG preview turns kerning off to match).
 */
export function fontMeasure(fonts: FontBytes): FontMeasure {
  const reg = fontkit.create(fonts.regular) as unknown as FkFont;
  const bold = fontkit.create(fonts.bold) as unknown as FkFont;
  const cache = new Map<string, number>();
  return {
    width(text, size, isBold) {
      const key = `${isBold ? 1 : 0}${text}`;
      let w = cache.get(key);
      if (w === undefined) {
        const f = isBold ? bold : reg;
        w = f.layout(text).glyphs.reduce((s, g) => s + g.advanceWidth, 0) / f.unitsPerEm;
        if (cache.size > 5000) cache.clear();
        cache.set(key, w);
      }
      return w * size;
    },
    has(ch) {
      const cp = ch.codePointAt(0)!;
      return cp < 32 || reg.hasGlyphForCodePoint(cp);
    },
    glyphIds(text, isBold) {
      return (isBold ? bold : reg).layout(text).glyphs.map((g) => g.id);
    },
  };
}
