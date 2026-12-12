import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { inflateSync } from "node:zlib";
import fontkit from "@pdf-lib/fontkit";
import { PDFDocument, PDFRawStream } from "pdf-lib";
import { embedPrunedFont } from "@/features/pdf-tools/engines/pdfFonts";

type FkFont = { glyphForCodePoint(cp: number): { id: number; path: { commands: unknown[] } }; numGlyphs: number };

/** Every TrueType font program embedded in a PDF, parsed back with fontkit. */
async function embeddedFonts(bytes: Uint8Array): Promise<FkFont[]> {
  const pdf = await PDFDocument.load(bytes);
  const out: FkFont[] = [];
  for (const [, obj] of pdf.context.enumerateIndirectObjects()) {
    if (!(obj instanceof PDFRawStream)) continue;
    let data: Uint8Array;
    try {
      data = inflateSync(Buffer.from(obj.contents));
    } catch {
      continue;
    }
    if (data.length > 12 && data[0] === 0 && data[1] === 1 && data[2] === 0 && data[3] === 0) out.push(fontkit.create(data) as unknown as FkFont);
  }
  return out;
}

async function text(bytes: Uint8Array): Promise<string> {
  const pdfjs = await import("pdfjs-dist/legacy/build/pdf.mjs");
  const d = await pdfjs.getDocument({ data: bytes.slice() }).promise;
  return (await (await d.getPage(1)).getTextContent()).items.map((x) => ("str" in x ? x.str : "")).join("");
}

describe("embedPrunedFont (PDF tools and Business documents)", () => {
  for (const file of ["Arimo-Regular", "Tinos-Regular", "Cousine-Regular", "Arimo-Bold"]) {
    it(`${file}: drawn letters keep their outlines, others are emptied, text stays copyable`, async () => {
      const bytes = new Uint8Array(readFileSync(`public/fonts/${file}.ttf`));
      const pdf = await PDFDocument.create();
      const font = await embedPrunedFont(pdf, bytes);
      const page = pdf.addPage([400, 200]);
      const line = "Bright Pixel Studio 1,200.00 €";
      page.drawText(line, { x: 10, y: 120, size: 14, font });
      page.drawText("éàü", { x: 10, y: 80, size: 14, font });
      const out = await pdf.save();

      expect(out.length).toBeLessThan(bytes.length / 3);
      const [embedded] = await embeddedFonts(out);
      const orig = fontkit.create(bytes) as unknown as FkFont;
      expect(embedded.numGlyphs).toBe(orig.numGlyphs);
      for (const ch of new Set("BrightPixelStudio1,20.€éàü")) {
        const g = embedded.glyphForCodePoint(ch.codePointAt(0)!);
        expect(g.id, ch).toBe(orig.glyphForCodePoint(ch.codePointAt(0)!).id);
        expect(g.path.commands.length, `${file} ${ch}`).toBe(orig.glyphForCodePoint(ch.codePointAt(0)!).path.commands.length);
        expect(g.path.commands.length, `${file} ${ch}`).toBeGreaterThan(0);
      }
      expect(embedded.glyphForCodePoint("Z".codePointAt(0)!).path.commands.length).toBe(0);
      expect((await text(out)).replace(/\s+/g, " ")).toContain("Bright Pixel Studio 1,200.00 €");
    });
  }

  it("measuring text doesn't add glyphs; only drawing does", async () => {
    const bytes = new Uint8Array(readFileSync("public/fonts/Arimo-Regular.ttf"));
    const pdf = await PDFDocument.create();
    const font = await embedPrunedFont(pdf, bytes);
    font.widthOfTextAtSize("QQQ", 12);
    pdf.addPage().drawText("abc", { x: 10, y: 10, size: 12, font });
    const [embedded] = await embeddedFonts(await pdf.save());
    expect(embedded.glyphForCodePoint("Q".codePointAt(0)!).path.commands.length).toBe(0);
    expect(embedded.glyphForCodePoint("a".codePointAt(0)!).path.commands.length).toBeGreaterThan(0);
  });
});
