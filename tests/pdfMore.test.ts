import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { PDFDocument, degrees } from "pdf-lib";
import * as st from "@/features/pdf-tools/engines/stamp";

const ARIMO = new Uint8Array(readFileSync("public/fonts/Arimo-Regular.ttf"));

/** A PDF with `n` pages of the given size; `rotate` sets /Rotate on every page. */
async function makePdf(n: number, size: [number, number] = [595, 842], rotate = 0): Promise<Uint8Array> {
  const d = await PDFDocument.create();
  for (let i = 0; i < n; i++) {
    const p = d.addPage(size);
    if (rotate) p.setRotation(degrees(rotate));
  }
  return d.save();
}

/** Text items on each page with their positions (pdf.js, as a viewer would show them). */
async function pageText(bytes: Uint8Array): Promise<{ str: string; x: number; y: number }[][]> {
  const pdfjs = await import("pdfjs-dist/legacy/build/pdf.mjs");
  const d = await pdfjs.getDocument({ data: bytes.slice() }).promise;
  const out: { str: string; x: number; y: number }[][] = [];
  for (let i = 1; i <= d.numPages; i++) {
    const page = await d.getPage(i);
    const vp = page.getViewport({ scale: 1 });
    const items = (await page.getTextContent()).items.filter((x) => "str" in x && x.str.trim()) as { str: string; transform: number[] }[];
    // Convert into the visible page: origin top-left, y down.
    out.push(items.map((it) => {
      const [x, y] = vp.convertToViewportPoint(it.transform[4], it.transform[5]);
      return { str: it.str, x, y };
    }));
  }
  return out;
}

describe("stamp helpers", () => {
  it("fills templates and formats numbers", () => {
    const c = { page: 3, pages: 10, numbered: 9, date: "2026-12-12", file: "report.pdf", bates: "ACME-000007" };
    expect(st.fillTemplate("Page {page} of {pages} ({total}) · {date} · {file} · {bates} · {other}", c)).toBe("Page 3 of 10 (9) · 2026-12-12 · report.pdf · ACME-000007 · {other}");
    expect([st.roman(4), st.roman(1994, true), st.formatNumber(28, "alpha"), st.formatNumber(3, "ALPHA")]).toEqual(["iv", "MCMXCIV", "ab", "C"]);
    expect(st.batesLabel({ prefix: "ACME-", suffix: "", start: 1, digits: 6 }, 42)).toBe("ACME-000042");
  });
  it("maps visible positions onto rotated pages", () => {
    const box = { x: 0, y: 0, width: 600, height: 800 };
    expect(st.toPageSpace(10, 20, 0, box)).toEqual({ x: 10, y: 20, rotate: 0 });
    expect(st.toPageSpace(10, 20, 90, box)).toEqual({ x: 580, y: 10, rotate: 90 });
    expect(st.toPageSpace(10, 20, 180, box)).toEqual({ x: 590, y: 780, rotate: 180 });
    expect(st.toPageSpace(10, 20, 270, box)).toEqual({ x: 20, y: 790, rotate: 270 });
    expect(st.visibleSize(90, box)).toEqual([800, 600]);
  });
});

describe("stampPdf", () => {
  const base = { fontSize: 10, color: "#000000", margin: 30, opacity: 1, startAt: 1, numberStyle: "arabic" as const, date: "12 Dec 2026", file: "x.pdf" };
  it("numbers pages at the bottom centre", async () => {
    const out = await st.stampPdf(await makePdf(3), { ...base, items: [{ slot: "bottom-center", template: "Page {page} of {pages}" }] }, ARIMO);
    const t = await pageText(out);
    expect(t.map((p) => p.map((i) => i.str).join(""))).toEqual(["Page 1 of 3", "Page 2 of 3", "Page 3 of 3"]);
    const it0 = t[0][0];
    expect(it0.y).toBeGreaterThan(842 - 45);
    expect(Math.abs(it0.x + 25 - 595 / 2)).toBeLessThan(30);
  });
  it("keeps the stamp at the visible bottom-right of a rotated page", async () => {
    const out = await st.stampPdf(await makePdf(1, [595, 842], 90), { ...base, items: [{ slot: "bottom-right", template: "{page}" }] }, ARIMO);
    const [[it0]] = await pageText(out);
    // Visible page is 842 wide × 595 tall.
    expect(it0.x).toBeGreaterThan(842 - 60);
    expect(it0.y).toBeGreaterThan(595 - 45);
  });
  it("skips pages, starts at a number, uses Roman numerals and Bates labels", async () => {
    const out = await st.stampPdf(
      await makePdf(4),
      { ...base, pages: [1, 2, 3], startAt: 2, numberStyle: "roman", bates: { prefix: "ACME-", suffix: "", start: 100, digits: 6 }, items: [{ slot: "top-right", template: "{page}" }, { slot: "bottom-left", template: "{bates}" }] },
      ARIMO
    );
    const t = (await pageText(out)).map((p) => p.map((i) => i.str).sort());
    expect(t).toEqual([[], ["ACME-000100", "ii"], ["ACME-000101", "iii"], ["ACME-000102", "iv"]]);
  });
  it("writes non-Latin text", async () => {
    const out = await st.stampPdf(await makePdf(1), { ...base, items: [{ slot: "top-left", template: "Страница {page} · Ελληνικά" }] }, ARIMO);
    expect((await pageText(out))[0].map((i) => i.str).join("")).toBe("Страница 1 · Ελληνικά");
  });
});

describe("watermarkPdf", () => {
  it("draws a centred diagonal text watermark", async () => {
    const out = await st.watermarkPdf(await makePdf(2), { kind: "text", text: "DRAFT", fontSize: 60, color: "#ff0000", opacity: 0.3, angle: 45, tiled: false, imageScale: 0.5 }, ARIMO);
    const t = await pageText(out);
    expect(t.map((p) => p.map((i) => i.str).join(""))).toEqual(["DRAFT", "DRAFT"]);
  });
  it("tiles text across the page", async () => {
    const out = await st.watermarkPdf(await makePdf(1), { kind: "text", text: "COPY", fontSize: 24, color: "#000000", opacity: 0.2, angle: 30, tiled: true, imageScale: 0.5 }, ARIMO);
    expect((await pageText(out))[0].length).toBeGreaterThan(6);
  });
  it("places an image watermark", async () => {
    const png = await PDFDocument.create();
    void png;
    // 1×1 red PNG
    const pixel = Uint8Array.from(Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8DwHwAFBQIAX8jx0gAAAABJRU5ErkJggg==", "base64"));
    const out = await st.watermarkPdf(await makePdf(1), { kind: "image", text: "", fontSize: 10, color: "#000000", opacity: 0.5, angle: 0, tiled: false, imageScale: 0.4 }, null, { bytes: pixel, type: "png" });
    const doc = await PDFDocument.load(out);
    expect(doc.getPageCount()).toBe(1);
    expect(out.byteLength).toBeGreaterThan(600);
  });
});
