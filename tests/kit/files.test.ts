import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { strToU8, zipSync } from "fflate";
import { devTools } from "@/data/devTools";
import { textTools } from "@/data/textTools";
import { imageTools } from "@/data/imageTools";
import { utilityTools } from "@/data/utilityTools";
import { PDF_TOOLS } from "@/data/pdfTools";
import { kitFilesDefs, kitFilesImageDefs } from "@/data/kit/files";
import { resolveRelated } from "@/data/related";
import { SPECS } from "@/features/kit/files/specs";
import { COMPONENTS } from "@/features/kit/files/components";
import { ZipError, dosDate, listZip, safePath, saving, unsafePath } from "@/features/kit/files/zip";
import { detectType, entropy, extensionMismatch, extensionOf, textKind } from "@/features/kit/files/detect";
import { DEFAULT_RULES, RenameError, renameAll, splitName, type RenameFile, type RenameRules } from "@/features/kit/files/rename";
import { buildTree, findDuplicates, formatBytes, kindOf, largest, toCsv, totalsByExtension, totalsByKind } from "@/features/kit/files/folder";
import { compareBytes, contextRows, findBytes, inspect, parseHexBytes, parseOffset } from "@/features/kit/files/bytes";
import { fitSize, outputName } from "@/features/kit/files/images";

const all = [...devTools, ...textTools, ...imageTools, ...utilityTools, ...PDF_TOOLS];
const defs = [...kitFilesDefs, ...kitFilesImageDefs];
const bytes = (...xs: number[]) => Uint8Array.from(xs);
const withHead = (head: number[] | string, size = 64) => {
  const b = new Uint8Array(size);
  const h = typeof head === "string" ? Array.from(head, (c) => c.charCodeAt(0)) : head;
  b.set(h);
  return b;
};

/* ------------------------------------ registry ------------------------------------ */

describe("kit files registry", () => {
  it("every kit files tool has a spec, and every spec a tool", () => {
    expect(new Set(defs.map((d) => d.slug))).toEqual(new Set(Object.keys(SPECS)));
    expect(defs.length).toBe(9);
  });

  it("eight tools are on the Everyday hub and the batch processor on the Image hub", () => {
    for (const d of kitFilesDefs) {
      const t = utilityTools.find((x) => x.slug === d.slug);
      expect(t?.kit, d.slug).toBe("files");
      expect(t?.category, d.slug).toBe("utility");
    }
    expect(imageTools.find((x) => x.slug === "batch-images")?.kit).toBe("files");
  });

  it("folded pages are not built twice", () => {
    for (const s of ["zip-browser", "file-type-detector", "folder-inspector"]) expect(all.some((t) => t.slug === s), s).toBe(false);
  });

  it("every def has 2–3 sentences, at least two FAQs, and related tools that resolve and show", () => {
    const known = new Set(all.map((t) => t.slug));
    for (const d of defs) {
      expect(d.faqs.length, d.slug).toBeGreaterThanOrEqual(2);
      const sentences = d.heroDesc.split(/[.!?](\s|$)/).filter((s) => s && s.trim()).length;
      expect(sentences, d.slug).toBeGreaterThanOrEqual(2);
      expect(sentences, d.slug).toBeLessThanOrEqual(3);
      for (const r of d.related ?? []) expect(known.has(r), `${d.slug} → ${r}`).toBe(true);
      const tool = [...devTools, ...textTools, ...imageTools, ...utilityTools].find((t) => t.slug === d.slug)!;
      expect(resolveRelated(tool, [...all]).length, `${d.slug} related shown`).toBe((d.related ?? []).length);
    }
  });

  it("every component spec names an existing component", () => {
    for (const spec of Object.values(SPECS)) if (spec.kind === "component") expect(COMPONENTS[spec.component]).toBeTypeOf("function");
  });
});

/* -------------------------------------- ZIP -------------------------------------- */

describe("zip listing", () => {
  const zip = zipSync({
    "readme.txt": [strToU8("hello ".repeat(200)), { level: 9, mtime: new Date(2024, 2, 15, 10, 30, 20) }],
    "photos/": [new Uint8Array(0), {}],
    "photos/café.jpg": [new Uint8Array(1000).fill(7), { level: 0 }],
  });

  it("lists names, sizes, methods and dates without unpacking", () => {
    const l = listZip(zip);
    expect(l.entries.map((e) => e.name)).toEqual(["readme.txt", "photos/", "photos/café.jpg"]);
    const [txt, dir, jpg] = l.entries;
    expect(txt).toMatchObject({ size: 1200, method: 8, dir: false, encrypted: false });
    expect(txt.compressedSize).toBeLessThan(100);
    expect(txt.modified?.getFullYear()).toBe(2024);
    expect(txt.modified?.getSeconds()).toBe(20);
    expect(dir.dir).toBe(true);
    expect(jpg).toMatchObject({ size: 1000, compressedSize: 1000, method: 0 });
    expect(l.zip64).toBe(false);
  });

  it("flags encrypted entries", () => {
    const z = zip.slice();
    const v = new DataView(z.buffer);
    // Set bit 0 of the general-purpose flags in the first central directory record.
    let p = z.length - 22;
    const cd = v.getUint32(p + 16, true);
    v.setUint16(cd + 8, v.getUint16(cd + 8, true) | 1, true);
    expect(listZip(z).entries[0].encrypted).toBe(true);
  });

  it("reads the archive comment", () => {
    const z = new Uint8Array(zip.length + 5);
    z.set(zip);
    z.set(strToU8("hi!!!"), zip.length);
    new DataView(z.buffer).setUint16(zip.length - 2, 5, true);
    expect(listZip(z).comment).toBe("hi!!!");
  });

  it("explains files that aren't ZIPs or are cut short", () => {
    expect(() => listZip(strToU8("just some text, definitely not a zip archive"))).toThrow(ZipError);
    expect(() => listZip(zip.subarray(0, zip.length - 30))).toThrow(/incomplete/);
    expect(() => listZip(bytes(1, 2))).toThrow(/too small/);
  });

  it("handles paths safely", () => {
    expect(unsafePath("../../etc/passwd")).toBe(true);
    expect(unsafePath("/abs/file")).toBe(true);
    expect(unsafePath("C:/x")).toBe(true);
    expect(unsafePath("a/b/c.txt")).toBe(false);
    expect(safePath("../a\\b/./c:d?.txt")).toBe("a/b/c_d_.txt");
    expect(saving(1000, 250)).toBe(75);
    expect(saving(0, 0)).toBe(0);
    expect(dosDate(0, 0)).toBeNull();
  });
});

/* ------------------------------------ detection ------------------------------------ */

describe("file type detection", () => {
  it("recognises images and reads their size", () => {
    const png = withHead([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 13, 0x49, 0x48, 0x44, 0x52, 0, 0, 3, 0x20, 0, 0, 2, 0x58]);
    expect(detectType(png)).toMatchObject({ mime: "image/png", details: "800 × 600 px" });
    const jpg = bytes(0xff, 0xd8, 0xff, 0xe0, 0, 4, 0, 0, 0xff, 0xc0, 0, 17, 8, 0, 100, 0, 200, 3, 0, 0, 0, 0, 0, 0, 0, 0);
    expect(detectType(jpg)).toMatchObject({ mime: "image/jpeg", details: "200 × 100 px" });
    expect(detectType(withHead("GIF89a\x10\x00\x20\x00")).details).toBe("16 × 32 px");
    expect(detectType(withHead("RIFF\0\0\0\0WEBPVP8 ")).mime).toBe("image/webp");
    expect(detectType(withHead("\0\0\0\x1cftypavif\0\0\0\0avifmif1")).mime).toBe("image/avif");
    expect(detectType(withHead("\0\0\0\x18ftypheic\0\0\0\0mif1heic")).mime).toBe("image/heic");
  });

  it("recognises documents, archives, media and programs", () => {
    const cases: [Uint8Array, string][] = [
      [withHead("%PDF-1.7\n"), "application/pdf"],
      [withHead([0x1f, 0x8b, 8]), "application/gzip"],
      [withHead([0x37, 0x7a, 0xbc, 0xaf, 0x27, 0x1c]), "application/x-7z-compressed"],
      [withHead("Rar!\x1a\x07\x01\x00"), "application/vnd.rar"],
      [withHead("ID3\x04\0\0"), "audio/mpeg"],
      [withHead([0xff, 0xfb, 0x90, 0x64]), "audio/mpeg"],
      [withHead([0xff, 0xf1, 0x50, 0x80]), "audio/aac"],
      [withHead("fLaC"), "audio/flac"],
      [withHead("\0\0\0\x20ftypisom\0\0\0\0isomiso2"), "video/mp4"],
      [withHead("\0\0\0\x14ftypqt  "), "video/quicktime"],
      [withHead([0x1a, 0x45, 0xdf, 0xa3, ...Array.from("....webm", (c) => c.charCodeAt(0))]), "video/webm"],
      [withHead([0x7f, 0x45, 0x4c, 0x46, 2]), "application/x-elf"],
      [withHead([0x00, 0x61, 0x73, 0x6d, 1, 0, 0, 0]), "application/wasm"],
      [withHead("SQLite format 3\0"), "application/vnd.sqlite3"],
      [withHead("wOF2"), "font/woff2"],
      [withHead([0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1]), "application/x-ole-storage"],
    ];
    for (const [b, mime] of cases) expect(detectType(b).mime, mime).toBe(mime);
  });

  it("tells a Windows program from a DLL", () => {
    const exe = new Uint8Array(256);
    exe.set([0x4d, 0x5a]);
    new DataView(exe.buffer).setUint32(0x3c, 0x80, true);
    exe.set([0x50, 0x45, 0, 0], 0x80);
    expect(detectType(exe).label).toBe("Windows program (EXE)");
    new DataView(exe.buffer).setUint16(0x80 + 22, 0x2000, true);
    expect(detectType(exe).label).toBe("Windows library (DLL)");
  });

  it("recognises a real TrueType font", () => {
    const ttf = new Uint8Array(readFileSync("public/fonts/Arimo-Regular.ttf"));
    expect(detectType(ttf).mime).toBe("font/ttf");
  });

  it("tells ZIP-based formats apart by their entries", () => {
    expect(detectType(zipSync({ "[Content_Types].xml": strToU8("<x/>"), "word/document.xml": strToU8("<w/>") })).label).toMatch(/DOCX/);
    expect(detectType(zipSync({ "[Content_Types].xml": strToU8("<x/>"), "xl/workbook.xml": strToU8("<w/>") })).label).toMatch(/XLSX/);
    expect(detectType(zipSync({ mimetype: [strToU8("application/epub+zip"), { level: 0 }], "OEBPS/a.html": strToU8("<p/>") })).mime).toBe("application/epub+zip");
    expect(detectType(zipSync({ "AndroidManifest.xml": strToU8("x"), "classes.dex": strToU8("y") })).label).toMatch(/APK/);
    expect(detectType(zipSync({ "a.txt": strToU8("x") })).mime).toBe("application/zip");
  });

  it("identifies kinds of text and their encoding", () => {
    expect(detectType(strToU8('{"a": [1, 2]}')).mime).toBe("application/json");
    expect(detectType(strToU8("name,age\nAda,36\nAlan,41\n")).mime).toBe("text/csv");
    expect(detectType(strToU8('<svg xmlns="http://www.w3.org/2000/svg"></svg>')).mime).toBe("image/svg+xml");
    expect(detectType(strToU8("<!DOCTYPE html><html></html>")).mime).toBe("text/html");
    expect(detectType(strToU8("#!/bin/sh\necho hi")).category).toBe("code");
    expect(detectType(strToU8("Hello\r\nworld")).details).toBe("ASCII, Windows (CRLF) line endings");
    expect(detectType(strToU8("Grüße")).details).toMatch(/^UTF-8,/);
    expect(textKind(bytes(0xff, 0xfe, 0x48, 0, 0x69, 0))?.details).toMatch(/^UTF-16 LE/);
    expect(textKind(bytes(0x47, 0x72, 0xfc, 0x65))?.details).toMatch(/Windows-1252/);
  });

  it("says unknown for random binary and handles empty files", () => {
    const rnd = new Uint8Array(512);
    for (let i = 0; i < rnd.length; i++) rnd[i] = (i * 73 + 17) % 251 || 1;
    rnd[0] = 0x02;
    rnd[1] = 0x00;
    expect(detectType(rnd).category).toBe("unknown");
    expect(detectType(new Uint8Array(0)).label).toBe("Empty file");
  });

  it("spots a wrong extension, but not harmless aliases", () => {
    const pdf = detectType(withHead("%PDF-1.4"));
    expect(extensionMismatch("invoice.pdf", pdf)).toBe(false);
    expect(extensionMismatch("invoice.jpg", pdf)).toBe(true);
    expect(extensionMismatch("noext", pdf)).toBe(false);
    const txt = detectType(strToU8("plain words"));
    expect(extensionMismatch("notes.md", txt)).toBe(false);
    expect(extensionMismatch("setup.exe", txt)).toBe(true);
    expect(extensionMismatch("photo.JPEG", detectType(bytes(0xff, 0xd8, 0xff, 0xe0)))).toBe(false);
    expect(extensionOf("archive.tar.GZ")).toBe("gz");
    expect(extensionOf(".bashrc")).toBe("");
  });

  it("measures entropy", () => {
    expect(entropy(new Uint8Array(100))).toBe(0);
    expect(entropy(Uint8Array.from({ length: 256 }, (_, i) => i))).toBeCloseTo(8, 5);
    expect(entropy(new Uint8Array(0))).toBe(0);
  });
});

/* ------------------------------------- rename ------------------------------------- */

const files: RenameFile[] = [
  { name: "IMG_0001.JPG", modified: new Date(2024, 6, 4, 9, 5, 3).getTime(), size: 10 },
  { name: "IMG_0002.JPG", modified: new Date(2024, 6, 4, 9, 6, 0).getTime(), size: 20 },
  { name: "My Holiday Photo.png", modified: 0, size: 30, folder: "trip/day1" },
];
const rules = (r: Partial<RenameRules>): RenameRules => ({ ...DEFAULT_RULES, ...r });

describe("batch rename", () => {
  it("fills tokens and pads numbers to the same width", () => {
    const r = renameAll(files, rules({ template: "holiday-{n}" }));
    expect(r.map((x) => x.to)).toEqual(["holiday-1.JPG", "holiday-2.JPG", "holiday-3.png"]);
    const many = renameAll(Array.from({ length: 12 }, (_, i) => ({ name: `f${i}.txt`, modified: 0, size: 1 })), rules({ template: "{n}" }));
    expect(many[0].to).toBe("01.txt");
    expect(renameAll(files, rules({ template: "{n:3}_{name}" }))[0].to).toBe("001_IMG_0001.JPG");
    expect(renameAll(files, rules({ template: "{date}_{time}", start: 5 }))[0].to).toBe("2024-07-04_090503.JPG");
    expect(renameAll(files, rules({ template: "{folder}-{name}" }))[2].to).toBe("day1-My Holiday Photo.png");
  });

  it("finds and replaces, plain or with a regular expression", () => {
    expect(renameAll(files, rules({ find: "img_", replace: "photo-" }))[0].to).toBe("photo-0001.JPG");
    expect(renameAll(files, rules({ find: "img_", replace: "x", matchCase: true }))[0].to).toBe("IMG_0001.JPG");
    expect(renameAll(files, rules({ find: "IMG_(\\d+)", replace: "$1-img", regex: true }))[1].to).toBe("0002-img.JPG");
    expect(renameAll(files, rules({ find: "a.b", replace: "-" }))[0].to).toBe("IMG_0001.JPG");
    expect(() => renameAll(files, rules({ find: "(", regex: true }))).toThrow(RenameError);
  });

  it("changes case, spaces and extensions", () => {
    expect(renameAll(files, rules({ caseMode: "kebab" }))[2].to).toBe("my-holiday-photo.png");
    expect(renameAll(files, rules({ caseMode: "snake" }))[2].to).toBe("my_holiday_photo.png");
    expect(renameAll(files, rules({ caseMode: "lower", extCase: "lower" }))[0].to).toBe("img_0001.jpg");
    expect(renameAll(files, rules({ spaces: "_" }))[2].to).toBe("My_Holiday_Photo.png");
    expect(renameAll(files, rules({ ext: ".webp" }))[0].to).toBe("IMG_0001.webp");
  });

  it("flags clashes, illegal characters and empty names", () => {
    const r = renameAll(files.slice(0, 2), rules({ template: "same" }));
    expect(r.every((x) => x.problems.some((p) => p.startsWith("Same name")))).toBe(true);
    // Different folders don't clash.
    const ok = renameAll([{ ...files[0], folder: "a" }, { ...files[1], folder: "b" }], rules({ template: "same" }));
    expect(ok.every((x) => !x.problems.length)).toBe(true);
    expect(renameAll(files, rules({ template: "a:b" }))[0].problems.length).toBeGreaterThan(0);
    expect(renameAll(files, rules({ template: "" }))[0].problems).toContain("The new name is empty.");
  });

  it("splits names at the last dot, keeping dot-files whole", () => {
    expect(splitName("a.tar.gz")).toEqual({ base: "a.tar", ext: "gz" });
    expect(splitName(".env")).toEqual({ base: ".env", ext: "" });
  });
});

/* ------------------------------------- folders ------------------------------------- */

const items = [
  { path: "root/a/big.mp4", size: 5000 },
  { path: "root/a/small.txt", size: 10 },
  { path: "root/b/photo.JPG", size: 2000 },
  { path: "root/readme", size: 5 },
];

describe("folder analysis", () => {
  it("builds a size tree sorted largest first", () => {
    const t = buildTree(items);
    expect(t.size).toBe(7015);
    const root = t.children[0];
    expect(root.children.map((c) => c.name)).toEqual(["a", "b", "readme"]);
    expect(root.children[0]).toMatchObject({ size: 5010, files: 2, leaf: false });
    expect(root.children[2].leaf).toBe(true);
  });

  it("totals by kind and extension, and lists the largest", () => {
    expect(totalsByKind(items).map((k) => k.kind)).toEqual(["Videos", "Images", "Documents", "Other"]);
    expect(kindOf("x.JPG")).toBe("Images");
    expect(totalsByExtension(items).find((e) => e.ext === "(none)")?.files).toBe(1);
    expect(largest(items, 2).map((i) => i.size)).toEqual([5000, 2000]);
  });

  it("formats sizes as file managers do", () => {
    expect(formatBytes(0)).toBe("0 B");
    expect(formatBytes(1536)).toBe("1.5 KB");
    expect(formatBytes(5 * 1024 ** 3)).toBe("5.0 GB");
    expect(formatBytes(250 * 1024 ** 2)).toBe("250 MB");
  });

  it("finds duplicates, hashing only same-size files and skipping empty ones", async () => {
    const list = [
      { id: "a", size: 10, body: "x" },
      { id: "b", size: 10, body: "x" },
      { id: "c", size: 10, body: "y" },
      { id: "d", size: 99, body: "x" },
      { id: "e", size: 0, body: "" },
      { id: "f", size: 0, body: "" },
    ];
    const read: string[] = [];
    const r = await findDuplicates(list, async (f) => (read.push(f.id), f.body));
    expect(read.sort()).toEqual(["a", "b", "c"]);
    expect(r.groups).toHaveLength(1);
    expect(r.groups[0].files.map((f) => f.id)).toEqual(["a", "b"]);
    expect(r.groups[0].wasted).toBe(10);
  });

  it("writes CSV with quoting", () => {
    expect(toCsv([["a", 'say "hi"'], ["b,c", 1]])).toBe('a,"say ""hi"""\r\n"b,c",1');
  });
});

/* -------------------------------------- bytes -------------------------------------- */

describe("byte helpers", () => {
  it("parses offsets and hex bytes", () => {
    expect(parseOffset("0x1F")).toBe(31);
    expect(parseOffset("1024")).toBe(1024);
    expect(parseOffset("ff")).toBe(255);
    expect(parseOffset("400h")).toBe(1024);
    expect(parseOffset("zz")).toBeNull();
    expect(parseHexBytes("50 4B 03 04")).toEqual(bytes(0x50, 0x4b, 3, 4));
    expect(parseHexBytes("0x50,0x4b")).toEqual(bytes(0x50, 0x4b));
    expect(parseHexBytes("504")).toBeNull();
  });

  it("searches forwards, wrapping, with optional case folding", () => {
    const hay = strToU8("abcABCabc");
    expect(findBytes(hay, strToU8("abc"), 0)).toBe(0);
    expect(findBytes(hay, strToU8("abc"), 1)).toBe(6);
    expect(findBytes(hay, strToU8("abc"), 1, true)).toBe(3);
    expect(findBytes(hay, strToU8("abc"), 7)).toBe(0);
    expect(findBytes(hay, strToU8("zz"), 0)).toBe(-1);
  });

  it("inspects values in both byte orders", () => {
    const b = bytes(0x01, 0x02, 0x00, 0x00, 0, 0, 0, 0);
    const le = Object.fromEntries(inspect(b, 0, true).map((r) => [r.label, r.value]));
    const be = Object.fromEntries(inspect(b, 0, false).map((r) => [r.label, r.value]));
    expect(le.UInt16).toBe("513");
    expect(be.UInt16).toBe("258");
    expect(le.Binary).toBe("00000001");
    expect(Object.fromEntries(inspect(strToU8("é"), 0, true).map((r) => [r.label, r.value]))["UTF-8 character"]).toBe('"é" U+00E9');
    expect(Object.fromEntries(inspect(bytes(1), 0, true).map((r) => [r.label, r.value])).Int32).toBe("—");
  });

  it("compares files", () => {
    expect(compareBytes(bytes(1, 2, 3), bytes(1, 2, 3))).toMatchObject({ identical: true, first: -1 });
    expect(compareBytes(bytes(1, 2, 3), bytes(1, 9, 3))).toMatchObject({ identical: false, first: 1, differing: 1 });
    expect(compareBytes(bytes(1, 2), bytes(1, 2, 3))).toMatchObject({ identical: false, first: 2, differing: 0 });
    const a = new Uint8Array(100);
    const b = a.slice();
    b[10] = 1;
    b[12] = 1;
    b[50] = 1;
    expect(compareBytes(a, b).ranges).toEqual([[10, 12], [50, 50]]);
    expect(contextRows(40, 100)).toEqual([0, 16, 32, 48]);
    expect(contextRows(500, 1000)).toEqual([464, 480, 496, 512]);
    expect(contextRows(0, 20)).toEqual([0, 16]);
  });
});

/* ------------------------------------- images ------------------------------------- */

describe("batch image sizing", () => {
  const o = { mode: "fit" as const, w: 1600, h: 1600, percent: 50, enlarge: false };
  it("fits, sets width or height, scales, and doesn't enlarge unless asked", () => {
    expect(fitSize(4000, 3000, o)).toEqual([1600, 1200]);
    expect(fitSize(800, 600, o)).toEqual([800, 600]);
    expect(fitSize(800, 600, { ...o, enlarge: true })).toEqual([1600, 1200]);
    expect(fitSize(4000, 3000, { ...o, mode: "height", h: 300 })).toEqual([400, 300]);
    expect(fitSize(4000, 3000, { ...o, mode: "percent", percent: 10 })).toEqual([400, 300]);
    expect(fitSize(4000, 3000, { ...o, mode: "none" })).toEqual([4000, 3000]);
    expect(fitSize(1, 5000, { ...o, mode: "width", w: 10 })).toEqual([1, 5000]);
  });

  it("names outputs with the new extension and suffix, keeping folders", () => {
    expect(outputName("trip/IMG 1.HEIC", "image/webp", "-small")).toBe("trip/IMG 1-small.webp");
    expect(outputName("a.png", "image/jpeg", "")).toBe("a.jpg");
    expect(outputName("noext", "image/png", "/x")).toBe("noextx.png");
  });
});
