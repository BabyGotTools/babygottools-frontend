import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { PDFDocument, PDFHexString, PDFName, StandardFonts, degrees } from "pdf-lib";
import { inflateSync } from "node:zlib";
import { createPdfToolkit } from "pdfstudio";
import * as ed from "@/features/pdf-tools/engines/edit";

const FONTS: Record<ed.EditFont, string> = { sans: "Arimo-Regular", "sans-bold": "Arimo-Bold", serif: "Tinos-Regular", "serif-italic": "Tinos-Italic", mono: "Cousine-Regular" };
const loadFont: ed.FontLoader = async (f) => new Uint8Array(readFileSync(`public/fonts/${FONTS[f]}.ttf`));

async function blank(rotate = 0, text?: string) {
  const d = await PDFDocument.create();
  const p = d.addPage([600, 800]);
  if (text) p.drawText(text, { x: 100, y: 700, size: 20, font: await d.embedFont(StandardFonts.Helvetica) });
  if (rotate) p.setRotation(degrees(rotate));
  return d.save();
}

async function seen(bytes: Uint8Array) {
  const pdfjs = await import("pdfjs-dist/legacy/build/pdf.mjs");
  const d = await pdfjs.getDocument({ data: bytes.slice(), verbosity: 0 }).promise;
  const page = await d.getPage(1);
  const vp = page.getViewport({ scale: 1 });
  const items = ((await page.getTextContent()).items as { str: string; transform: number[] }[]).filter((i) => i.str.trim()).map((i) => {
    const [x, y] = vp.convertToViewportPoint(i.transform[4], i.transform[5]);
    return { str: i.str, x: Math.round(x), y: Math.round(y) };
  });
  const annots = (await page.getAnnotations()).map((a) => ({ type: a.subtype as string, rect: vp.convertToViewportRectangle(a.rect).map(Math.round) }));
  return { items, annots, width: vp.width, height: vp.height };
}

/** True when "Secret" appears anywhere in the file, as plain or hex text, in any stream. */
function leaks(bytes: Uint8Array): boolean {
  const hit = (t: string) => t.includes("Secret") || t.toLowerCase().includes("536563726574");
  const s = Buffer.from(bytes).toString("latin1");
  if (hit(s)) return true;
  for (const m of s.matchAll(/stream\r?\n/g)) {
    const start = m.index! + m[0].length;
    try {
      if (hit(inflateSync(Buffer.from(bytes.subarray(start, s.indexOf("endstream", start))), { finishFlush: 2 }).toString("latin1"))) return true;
    } catch {
      /* not a Flate stream */
    }
  }
  return false;
}

const text = (o: Partial<ed.TextItem> = {}): ed.TextItem => ({ id: "t", kind: "text", page: 0, x: 50, y: 100, text: "Signed here", size: 20, color: "#112233", font: "sans", ...o });

describe("edit engine", () => {
  it.each([0, 90, 270])("draws text where it was placed on a page rotated %i°", async (rot) => {
    const out = await seen(await ed.applyEdits(await blank(rot), [text({ text: "Line one\nLine two" })], loadFont));
    // Baseline sits one ascent below the box top; the second line 1.25 × size lower.
    expect(out.items.map((i) => i.str)).toEqual(["Line one", "Line two"]);
    expect(out.items[0].x).toBe(50);
    expect(out.items[0].y).toBeGreaterThan(110);
    expect(out.items[0].y).toBeLessThan(120);
    expect(out.items[1].y - out.items[0].y).toBe(25);
  });

  it("draws rectangles, images and ink without errors and keeps the page count", async () => {
    const png = new Uint8Array(readFileSync("public/profile-avatar.png"));
    const items: ed.EditItem[] = [
      { id: "r", kind: "rect", page: 0, x: 10, y: 10, w: 100, h: 20, style: "whiteout", color: "#ffffff", strokeWidth: 0 },
      { id: "h", kind: "rect", page: 0, x: 10, y: 40, w: 100, h: 20, style: "highlight", color: "#ffeb3b", strokeWidth: 0 },
      { id: "i", kind: "image", page: 0, x: 200, y: 200, w: 64, h: 64, data: png },
      { id: "k", kind: "ink", page: 0, strokes: [[[10, 300], [60, 320], [90, 310]], [[100, 100]]], color: "#0000ff", width: 2 },
    ];
    const out = await ed.applyEdits(await blank(90), items, loadFont);
    expect((await PDFDocument.load(out)).getPageCount()).toBe(1);
  });

  it("adds editable annotations with the right types and positions", async () => {
    const items: ed.EditItem[] = [
      { id: "h", kind: "rect", page: 0, x: 100, y: 100, w: 200, h: 30, style: "highlight", color: "#ffeb3b", strokeWidth: 0 },
      { id: "b", kind: "rect", page: 0, x: 50, y: 200, w: 80, h: 40, style: "box", color: "#ff0000", strokeWidth: 2 },
      { id: "n", kind: "note", page: 0, x: 400, y: 50, text: "Check this", color: "#ffcc00" },
      { id: "k", kind: "ink", page: 0, strokes: [[[10, 400], [60, 420]]], color: "#0000ff", width: 3 },
      text({ id: "t", x: 300, y: 500, text: "Comment text" }),
    ];
    for (const rot of [0, 90]) {
      const out = await ed.addAnnotations(await blank(rot), items, { author: "Ana", loadFont });
      const s = await seen(out);
      expect(s.annots.map((a) => a.type).sort()).toEqual(["FreeText", "Highlight", "Ink", "Square", "Text"]);
      const hl = s.annots.find((a) => a.type === "Highlight")!.rect;
      const [x1, y1, x2, y2] = [Math.min(hl[0], hl[2]), Math.min(hl[1], hl[3]), Math.max(hl[0], hl[2]), Math.max(hl[1], hl[3])];
      expect([x1, y1, x2, y2]).toEqual([100, 100, 300, 130]);
    }
    expect(await ed.annotationCounts(await ed.addAnnotations(await blank(), items, { author: "", loadFont }))).toEqual([5]);
  });

  it("replaces redacted pages with images and leaves no trace of the text in the file", async () => {
    // A page with text, a bookmark and a link pointing at it, and a filled form field: all can keep old content alive.
    const d = await PDFDocument.create();
    const helv = await d.embedFont(StandardFonts.Helvetica);
    const p = d.addPage([600, 800]);
    p.drawText("Secret account 1234", { x: 100, y: 700, size: 20, font: helv });
    p.setRotation(degrees(90));
    const other = d.addPage([600, 800]);
    other.drawText("Public page", { x: 100, y: 700, size: 20, font: helv });
    const field = d.getForm().createTextField("acct");
    field.setText("Secret field value");
    field.addToPage(p, { x: 50, y: 50, width: 200, height: 20 });
    const ctx = d.context;
    const link = ctx.register(ctx.obj({ Type: "Annot", Subtype: "Link", Rect: [0, 0, 50, 50], Dest: [p.ref, "Fit"] }));
    other.node.addAnnot(link);
    const outline = ctx.register(ctx.obj({ Title: PDFHexString.fromText("Go"), Dest: [p.ref, "Fit"] }));
    d.catalog.set(PDFName.of("Outlines"), ctx.obj({ Type: "Outlines", First: outline, Last: outline, Count: 1 }));
    const src = await d.save({ useObjectStreams: false });
    expect(leaks(src)).toBe(true);

    const tk = await createPdfToolkit();
    const png = new Uint8Array(readFileSync("public/profile-avatar.png"));
    const out = await ed.rasterizePages(src, new Map([[0, { data: png }]]), { stripMetadata: true, rewrite: (b) => tk.compress(b, { objectStreams: false }) });
    expect(leaks(out)).toBe(false);
    const s = await seen(out);
    expect(s.items).toEqual([]);
    expect([Math.round(s.width), Math.round(s.height)]).toEqual([800, 600]);
    // The bookmark and link now open the new page.
    const back = await PDFDocument.load(out);
    expect(back.getPageCount()).toBe(2);
  });

  it("finds boxes for search matches inside text runs", () => {
    const runs = [{ str: "Pay John Smith 100", x: 0, y: 10, w: 180, h: 10 }, { str: "johnny", x: 0, y: 30, w: 60, h: 10 }];
    const all = ed.matchBoxes(runs, "John");
    expect(all).toHaveLength(2);
    // "John" starts at letter 4 of 18 (x = 40); the box reaches 0.3 × the line height (3) further.
    expect(Math.round(all[0].x)).toBe(37);
    // With real letter widths the box follows the measured text, not equal-width letters.
    const wide = ed.matchBoxes([{ str: "iiiiW", x: 0, y: 0, w: 100, h: 10 }], "W", false, (t) => [...t].reduce((n, c) => n + (c === "W" ? 6 : 1), 0));
    expect(Math.round(wide[0].x)).toBe(37);
    expect(ed.matchBoxes(runs, "john", true)).toHaveLength(1);
    expect(ed.matchBoxes(runs, "  ")).toEqual([]);
    expect(ed.matchBoxes([{ str: "a+b", x: 0, y: 0, w: 30, h: 10 }], "a+b")).toHaveLength(1);
  });

  it("boxes search matches on rotated pages, where text runs up or down the screen", async () => {
    const pdfjs = await import("pdfjs-dist/legacy/build/pdf.mjs");
    for (const rotate of [0, 90, 180, 270]) {
      const d = await pdfjs.getDocument({ data: (await blank(rotate, "Pay John Smith")).slice(), verbosity: 0 }).promise;
      const page = await d.getPage(1);
      const vp = page.getViewport({ scale: 1 });
      const runs = ((await page.getTextContent()).items as { str: string; transform: number[]; width: number }[])
        .filter((i) => i.str)
        .map((i) => ed.textRunFrom(i.str, pdfjs.Util.transform(vp.transform, i.transform), i.width * vp.scale))
        .filter((r): r is ed.TextRun => !!r);
      const font = await PDFDocument.create().then((x) => x.embedFont(StandardFonts.Helvetica));
      const [box] = ed.matchBoxes(runs, "John", false, (t) => font.widthOfTextAtSize(t, 20));
      expect(box, `rotate ${rotate}`).toBeDefined();
      // Map the box back to unrotated page space and check it covers "John": drawn from x ≈ 141 to 186, baseline 700.
      const [x1, y1, x2, y2] = vp.convertToPdfPoint(box.x, box.y).concat(vp.convertToPdfPoint(box.x + box.w, box.y + box.h));
      const [lx, hx, ly, hy] = [Math.min(x1, x2), Math.max(x1, x2), Math.min(y1, y2), Math.max(y1, y2)];
      expect(lx, `rotate ${rotate}`).toBeLessThan(143);
      expect(hx, `rotate ${rotate}`).toBeGreaterThan(184);
      expect(hx - lx, `rotate ${rotate}`).toBeLessThan(60);
      expect(ly, `rotate ${rotate}`).toBeLessThan(697);
      expect(hy, `rotate ${rotate}`).toBeGreaterThan(714);
    }
    expect(ed.textRunFrom("x", [1, 1, -1, 1, 0, 0], 10)).toBeNull();
  });
});
