import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { PDFDocument, PDFHexString, PDFName, StandardFonts, cmyk, degrees, grayscale, rgb } from "pdf-lib";
import { embedPrunedFont } from "@/features/pdf-tools/engines/pdfFonts";
import * as ins from "@/features/pdf-tools/engines/inspect";

const ARIMO = new Uint8Array(readFileSync("public/fonts/Arimo-Regular.ttf"));

/** A4 page with Helvetica, Arimo, RGB/CMYK/grey drawing, a spot colour, an RGB image with alpha and a fake JPEG; a Letter landscape page. */
async function sample(): Promise<Uint8Array> {
  const d = await PDFDocument.create();
  d.setTitle("Inspect me");
  d.setAuthor("Tester");
  const helv = await d.embedFont(StandardFonts.Helvetica);
  const arimo = await embedPrunedFont(d, ARIMO);
  const p = d.addPage([595.28, 841.89]);
  p.drawText("Hello world from Helvetica", { x: 50, y: 800, font: helv, size: 12, color: rgb(1, 0, 0) });
  p.drawText("Привет мир", { x: 50, y: 780, font: arimo, size: 12, color: grayscale(0.2) });
  p.drawRectangle({ x: 50, y: 700, width: 50, height: 50, color: cmyk(0, 1, 1, 0) });

  // 2×1 RGB image (red, blue) with a soft mask (opaque, half).
  const ctx = d.context;
  const smask = ctx.register(ctx.flateStream(new Uint8Array([255, 128]), { Type: "XObject", Subtype: "Image", Width: 2, Height: 1, ColorSpace: "DeviceGray", BitsPerComponent: 8 }));
  const img = ctx.register(ctx.flateStream(new Uint8Array([255, 0, 0, 0, 0, 255]), { Type: "XObject", Subtype: "Image", Width: 2, Height: 1, ColorSpace: "DeviceRGB", BitsPerComponent: 8, SMask: smask }));
  const jpg = ctx.register(ctx.stream(new Uint8Array([0xff, 0xd8, 0xff, 0xd9]), { Type: "XObject", Subtype: "Image", Width: 1, Height: 1, ColorSpace: "DeviceCMYK", BitsPerComponent: 8, Filter: "DCTDecode" }));
  // 4×1 indexed image over a 2-colour RGB palette, 1 bit per pixel.
  const palette = ctx.obj([PDFName.of("Indexed"), PDFName.of("DeviceRGB"), 1, PDFHexString.of("00000000ff00")]);
  const idx = ctx.register(ctx.flateStream(new Uint8Array([0b01100000]), { Type: "XObject", Subtype: "Image", Width: 4, Height: 1, ColorSpace: palette, BitsPerComponent: 1 }));
  const sep = ctx.obj([PDFName.of("Separation"), PDFName.of("PANTONE 185 C"), PDFName.of("DeviceCMYK"), ctx.obj({ FunctionType: 2, Domain: [0, 1], C0: [0, 0, 0, 0], C1: [0, 0.9, 0.8, 0], N: 1 })]);
  const res = p.node.Resources()!;
  res.set(PDFName.of("XObject"), ctx.obj({ Im1: img, Im2: jpg, Im3: idx }));
  res.set(PDFName.of("ColorSpace"), ctx.obj({ CS1: sep }));

  const l = d.addPage([792, 612]);
  l.drawText("Second page words here", { x: 50, y: 500, font: helv, size: 12 });
  const r = d.addPage([612, 792]);
  r.setRotation(degrees(90));
  return d.save();
}

describe("inspect", () => {
  it("lists fonts with embedding and subset state", async () => {
    const doc = await ins.openForInspect(await sample());
    const fonts = ins.listFonts(doc);
    const helv = fonts.find((f) => f.family === "Helvetica")!;
    expect(helv).toMatchObject({ embedded: false, type: "Type1", pages: [1, 2] });
    const arimo = fonts.find((f) => /Arimo/.test(f.family))!;
    expect(arimo.embedded).toBe(true);
    expect(arimo.unicode).toBe(true);
  });

  it("reports colour spaces, spot colours and image colour", async () => {
    const r = ins.colorReport(await ins.openForInspect(await sample()));
    expect(r.families).toEqual(expect.arrayContaining(["RGB", "CMYK", "Gray", "Spot"]));
    expect(r.spots).toEqual(["PANTONE 185 C"]);
    expect(r.uses.find((u) => u.where === "Images" && u.family === "RGB")?.pages).toEqual([1]);
  });

  it("states version, features and document facts", async () => {
    const bytes = await sample();
    const f = ins.docFacts(await ins.openForInspect(bytes), bytes);
    expect(f.headerVersion).toBe("1.7");
    expect(f.pages).toBe(3);
    expect(f.objectStreams).toBe(true);
    expect(f.features.map((x) => x.feature)).toContain("Compressed object streams");
    expect(f.needed).toBe("1.5");
    expect(f.info.Title).toBe("Inspect me");
    expect(f.updates).toBe(0);
    expect(ins.standardsFromXmp('<x pdfaid:part="2" pdfaid:conformance="B"/>')).toEqual(["PDF/A-2b"]);
    expect(ins.pdfDate("D:20240131120500+01'00'")).toBe("2024-01-31 12:05");
  });

  it("names page sizes and groups them", async () => {
    const sizes = ins.pageSizes(await ins.openForInspect(await sample()));
    expect(sizes.map((s) => [s.paper, s.orientation])).toEqual([["A4", "portrait"], ["Letter", "landscape"], ["Letter", "landscape"]]);
    expect(sizes[2].rotation).toBe(90);
    expect(ins.sizeGroups(sizes)[0]).toMatchObject({ label: "Letter landscape", count: 2, pages: [2, 3] });
    expect(ins.paperName(100, 100)).toBeNull();
  });

  it("breaks down what takes space", async () => {
    const bytes = await sample();
    const r = ins.sizeReport(await ins.openForInspect(bytes), bytes.length);
    const cat = (c: string) => r.items.find((i) => i.category === c);
    expect(cat("Fonts")!.bytes).toBeGreaterThan(1000);
    expect(cat("Images")!.count).toBe(4);
    expect(cat("Page content")!.count).toBeGreaterThanOrEqual(2);
    expect(r.largest[0].category).toBe("Fonts");
  });

  it("lists and extracts images losslessly", async () => {
    const doc = await ins.openForInspect(await sample());
    const imgs = ins.listImages(doc);
    expect(imgs.map((i) => i.format).sort()).toEqual(["jpeg", "pixels", "pixels"]);
    const rgbImg = imgs.find((i) => i.hasAlpha)!;
    const px = ins.extractImage(doc, rgbImg.ref);
    expect(px.kind).toBe("rgba");
    if (px.kind === "rgba") expect([...px.data]).toEqual([255, 0, 0, 255, 0, 0, 255, 128]);
    const jpeg = ins.extractImage(doc, imgs.find((i) => i.format === "jpeg")!.ref);
    expect(jpeg.kind === "jpeg" && [...jpeg.bytes]).toEqual([0xff, 0xd8, 0xff, 0xd9]);
    const indexed = ins.extractImage(doc, imgs.find((i) => i.width === 4)!.ref);
    if (indexed.kind !== "rgba") throw new Error(indexed.kind);
    // bits 0110 → black, green, green, black
    expect([...indexed.data.filter((_, i) => i % 4 === 1)]).toEqual([0, 255, 255, 0]);
  });

  it("reads and writes document properties", async () => {
    const bytes = await sample();
    const m = ins.readMetadata(await ins.openForInspect(bytes));
    expect(m).toMatchObject({ title: "Inspect me", author: "Tester" });
    const out = await ins.writeMetadata(bytes, { ...m, title: "New title", author: "", keywords: "a, b", created: "2020-05-01T10:30" }, { dropXmp: true });
    const back = ins.readMetadata(await ins.openForInspect(out));
    expect(back).toMatchObject({ title: "New title", author: "", keywords: "a b", created: "2020-05-01T10:30" });
    const stripped = ins.readMetadata(await ins.openForInspect(await ins.writeMetadata(bytes, m, { dropXmp: true, stripAll: true })));
    expect(stripped.title + stripped.author + stripped.producer).toBe("");
    await expect(ins.writeMetadata(bytes, { ...m, created: "not a date" }, { dropXmp: false })).rejects.toThrow(/not a date/);
  });

  it("counts words and finds common words", () => {
    const s = ins.textStats(["The quick brown fox. The fox jumps!", "", "Fox again"]);
    expect(s.words).toBe(9);
    expect(s.sentences).toBe(2);
    expect(s.emptyPages).toEqual([2]);
    expect(s.topWords[0]).toEqual({ word: "fox", count: 3 });
  });

  it("walks the object tree from the trailer", async () => {
    const doc = await ins.openForInspect(await sample());
    const root = ins.childrenAt(doc, []);
    expect(root.map((n) => n.key)).toEqual(expect.arrayContaining(["Root", "Info"]));
    const cat = ins.childrenAt(doc, ["Root"]);
    expect(cat.find((n) => n.key === "Pages")?.summary).toMatch(/\/Pages/);
    const kids = ins.childrenAt(doc, ["Root", "Pages", "Kids"]);
    expect(kids).toHaveLength(3);
    expect(ins.streamPreview(doc, ["Root", "Pages", "Kids", "0", "Contents"])).toMatch(/Tj|TJ/);
    expect(ins.objectTally(doc).find((t) => t.type === "Page")?.count).toBe(3);
  });
});
