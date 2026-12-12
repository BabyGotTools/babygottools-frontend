import { describe, expect, it } from "vitest";
import { PDFDocument, StandardFonts, degrees } from "pdf-lib";
import { createPdfToolkit } from "pdfstudio";
import * as pg from "@/features/pdf-tools/engines/pages";

/** One text label per page, drawn at the given box position. */
async function labelled(labels: string[], size: [number, number] = [600, 800], rotate = 0, at: [number, number] = [100, 600]): Promise<Uint8Array> {
  const d = await PDFDocument.create();
  const f = await d.embedFont(StandardFonts.Helvetica);
  for (const l of labels) {
    const p = d.addPage(size);
    p.drawText(l, { x: at[0], y: at[1], size: 20, font: f });
    if (rotate) p.setRotation(degrees(rotate));
  }
  return d.save();
}

interface Seen {
  width: number;
  height: number;
  items: { str: string; x: number; y: number }[];
}

/** What a viewer shows: visible page size and text positions (origin top-left, y down). */
async function view(bytes: Uint8Array): Promise<Seen[]> {
  const pdfjs = await import("pdfjs-dist/legacy/build/pdf.mjs");
  const d = await pdfjs.getDocument({ data: bytes.slice(), verbosity: 0 }).promise;
  const out: Seen[] = [];
  for (let i = 1; i <= d.numPages; i++) {
    const page = await d.getPage(i);
    const vp = page.getViewport({ scale: 1 });
    const items = (await page.getTextContent()).items.filter((x) => "str" in x && x.str.trim()) as { str: string; transform: number[] }[];
    out.push({
      width: Math.round(vp.width),
      height: Math.round(vp.height),
      items: items.map((it) => {
        const [x, y] = vp.convertToViewportPoint(it.transform[4], it.transform[5]);
        return { str: it.str, x: Math.round(x), y: Math.round(y) };
      }),
    });
  }
  return out;
}

const m = { top: 10, right: 20, bottom: 30, left: 40 };

describe("page geometry", () => {
  it.each([0, 90, 180, 270])("adds margins as seen on a page rotated %i°", async (rot) => {
    const src = await labelled(["A"], [600, 800], rot);
    const [before] = await view(src);
    const [after] = await view(await pg.addMargins(src, m));
    expect([after.width, after.height]).toEqual([before.width + 60, before.height + 40]);
    expect([after.items[0].x - before.items[0].x, after.items[0].y - before.items[0].y]).toEqual([40, 10]);
  });

  it.each([0, 90])("crops as seen on a page rotated %i°", async (rot) => {
    const src = await labelled(["A"], [600, 800], rot);
    const [before] = await view(src);
    const [after] = await view(await pg.cropPdf(src, m));
    expect([after.width, after.height]).toEqual([before.width - 60, before.height - 40]);
    expect([after.items[0].x - before.items[0].x, after.items[0].y - before.items[0].y]).toEqual([-40, -10]);
    await expect(pg.cropPdf(src, { top: 500, right: 0, bottom: 500, left: 0 })).rejects.toThrow(/nothing of page 1/);
  });

  it("resizes to a new paper size, scaling content to fit and centring it", async () => {
    const src = await labelled(["A"], [300, 400], 0, [0, 0]);
    const [a4] = await view(await pg.resizePdf(src, { width: 600, height: 1000, fit: "fit", matchOrientation: false }));
    // Scale 2 (width-bound), centred vertically: (1000 - 800) / 2 = 100 px gap; text at the bottom-left corner.
    expect([a4.width, a4.height]).toEqual([600, 1000]);
    expect(a4.items[0]).toMatchObject({ x: 0, y: 900 });
    const [stretched] = await view(await pg.resizePdf(src, { width: 600, height: 1000, fit: "stretch", matchOrientation: false }));
    expect(stretched.items[0]).toMatchObject({ x: 0, y: 1000 });
  });

  it("resizes rotated pages by their visible size and can follow orientation", async () => {
    const src = await labelled(["A"], [600, 800], 90);
    const [p] = await view(await pg.resizePdf(src, { width: 595, height: 842, fit: "fit", matchOrientation: false }));
    expect([p.width, p.height]).toEqual([595, 842]);
    const [q] = await view(await pg.resizePdf(src, { width: 595, height: 842, fit: "fit", matchOrientation: true }));
    expect([q.width, q.height]).toEqual([842, 595]);
  });

  it("moves link rectangles with the content when resizing", async () => {
    const d = await PDFDocument.create();
    const p = d.addPage([300, 400]);
    const link = d.context.obj({ Type: "Annot", Subtype: "Link", Rect: [10, 10, 50, 30] });
    p.node.addAnnot(d.context.register(link));
    const out = await PDFDocument.load(await pg.resizePdf(await d.save(), { width: 600, height: 800, fit: "fit", matchOrientation: false }));
    const pdfjs = await import("pdfjs-dist/legacy/build/pdf.mjs");
    const doc = await pdfjs.getDocument({ data: await out.save(), verbosity: 0 }).promise;
    const [a] = await (await doc.getPage(1)).getAnnotations();
    expect(a.rect.map(Math.round)).toEqual([20, 20, 100, 60]);
  });

  it("finds the inked area of a rendered page", () => {
    const w = 10, h = 8;
    const data = new Uint8ClampedArray(w * h * 4).fill(255);
    const ink = (x: number, y: number) => data.set([0, 0, 0, 255], (y * w + x) * 4);
    expect(pg.inkMargins(data, w, h)).toBeNull();
    ink(2, 1);
    ink(6, 5);
    expect(pg.inkMargins(data, w, h)).toEqual({ top: 1, left: 2, bottom: 2, right: 3 });
  });
});

describe("booklet, duplicate, reverse, interleave", () => {
  it("orders saddle-stitched sheets", () => {
    expect(pg.bookletOrder(8)).toEqual([[7, 0, 1, 6], [5, 2, 3, 4]]);
    expect(pg.bookletOrder(5)).toEqual([[-1, 0, 1, -1], [-1, 2, 3, 4]]);
    expect(pg.bookletOrder(4, true)).toEqual([[0, 3, 2, 1]]);
  });

  it("lays pages two-up on landscape sheets, upright even when the source is rotated", async () => {
    const out = await view(await pg.bookletPdf(await labelled(["P1", "P2", "P3", "P4", "P5"], [600, 800], 0), { sheet: null, rightToLeft: false, gutter: 0 }));
    expect(out).toHaveLength(4);
    expect([out[0].width, out[0].height]).toEqual([1200, 800]);
    const names = out.map((s) => s.items.map((i) => `${i.str}@${i.x < 600 ? "L" : "R"}`).join(" "));
    expect(names).toEqual(["P1@R", "P2@L", "P3@R", "P4@L P5@R"]);
    // A rotated source is drawn upright: its label sits where it would on the rotated page.
    const rotated = await view(await pg.bookletPdf(await labelled(["R1"], [600, 800], 90), { sheet: { width: 595, height: 842 }, rightToLeft: false, gutter: 0 }));
    const [one] = await view(await labelled(["R1"], [600, 800], 90));
    const s = Math.min(421 / one.width, 595 / one.height);
    const it = rotated[0].items[0];
    expect(Math.abs(it.x - (421 + one.items[0].x * s))).toBeLessThan(2);
    expect(Math.abs(it.y - ((595 - one.height * s) / 2 + one.items[0].y * s))).toBeLessThan(2);
  });

  it("duplicates pages next to themselves or repeats the document", async () => {
    expect(pg.duplicateOrder(3, 1, "each")).toEqual([0, 0, 1, 1, 2, 2]);
    expect(pg.duplicateOrder(3, 2, "each", [1])).toEqual([0, 1, 1, 1, 2]);
    expect(pg.duplicateOrder(3, 1, "whole")).toEqual([0, 1, 2, 0, 1, 2]);
    const out = await view(await pg.duplicatePages(await labelled(["A", "B"]), [0, 0, 1]));
    expect(out.map((p) => p.items[0].str)).toEqual(["A", "A", "B"]);
  });

  it("reverses and interleaves with qpdf", async () => {
    const tk = await createPdfToolkit();
    const names = async (b: Uint8Array) => (await view(b)).map((p) => p.items[0]?.str);
    expect(await names(await pg.reversePdf(tk, await labelled(["1", "2", "3"])))).toEqual(["3", "2", "1"]);
    const fronts = await labelled(["F1", "F2", "F3"]);
    const backs = await labelled(["B3", "B2", "B1"]);
    expect(await names(await pg.interleavePdf(tk, fronts, backs, true))).toEqual(["F1", "B1", "F2", "B2", "F3", "B3"]);
    expect(await names(await pg.interleavePdf(tk, fronts, backs, false))).toEqual(["F1", "B3", "F2", "B2", "F3", "B1"]);
  });
});
