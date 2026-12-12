/**
 * Read-only PDF inspection for the "View & Inspect" tools: document facts and version features, fonts, colour
 * spaces, page sizes, what takes up space, embedded images (with lossless extraction), text statistics and the
 * document properties. Built on pdf-lib's object model, so it runs the same in the browser and in tests.
 */
import {
  PDFArray,
  PDFBool,
  PDFDict,
  PDFDocument,
  PDFHexString,
  PDFName,
  PDFNumber,
  PDFObject,
  PDFRawStream,
  PDFRef,
  PDFStream,
  PDFString,
  decodePDFRawStream,
} from "pdf-lib";

/* ---------------------------------- basics ---------------------------------- */

export async function openForInspect(bytes: Uint8Array) {
  return PDFDocument.load(bytes, { ignoreEncryption: true, updateMetadata: false, throwOnInvalidObject: false });
}

type Doc = PDFDocument;

const look = (doc: Doc, o: PDFObject | undefined): PDFObject | undefined => (o instanceof PDFRef ? doc.context.lookup(o) : o);
const name = (o: PDFObject | undefined) => (o instanceof PDFName ? o.decodeText() : undefined);
const num = (o: PDFObject | undefined) => (o instanceof PDFNumber ? o.asNumber() : undefined);
const text = (o: PDFObject | undefined) => (o instanceof PDFString || o instanceof PDFHexString ? o.decodeText() : undefined);
const get = (doc: Doc, d: PDFDict | undefined, key: string) => (d ? look(doc, d.get(PDFName.of(key))) : undefined);
const dict = (doc: Doc, o: PDFObject | undefined) => {
  const v = look(doc, o);
  return v instanceof PDFDict ? v : v instanceof PDFStream ? v.dict : undefined;
};
const refKey = (o: PDFObject | undefined) => (o instanceof PDFRef ? o.toString() : undefined);

/** Bytes of a stream after its filters, or null when a filter isn't supported (JBIG2, CCITT, DCT…). */
export function streamBytes(s: PDFObject | undefined): Uint8Array | null {
  if (!(s instanceof PDFRawStream)) return null;
  try {
    return decodePDFRawStream(s).decode();
  } catch {
    return null;
  }
}

const latin1 = (b: Uint8Array) => {
  let s = "";
  for (let i = 0; i < b.length; i += 8192) s += String.fromCharCode(...b.subarray(i, i + 8192));
  return s;
};

const filters = (doc: Doc, d: PDFDict): string[] => {
  const f = get(doc, d, "Filter");
  if (f instanceof PDFName) return [f.decodeText()];
  if (f instanceof PDFArray) return f.asArray().map((x) => name(look(doc, x)) ?? "?");
  return [];
};

/* ------------------------------ resource walking ------------------------------ */

/**
 * Visit every resource dictionary a page uses: its own, and those of the forms (and tiling patterns) it draws,
 * recursively. Each dictionary is visited once per page.
 */
function walkResources(doc: Doc, pageIndex: number, visit: (res: PDFDict, page: number) => void) {
  const page = doc.getPage(pageIndex);
  const seen = new Set<PDFDict>();
  const go = (res: PDFDict | undefined, depth: number) => {
    if (!res || seen.has(res) || depth > 12) return;
    seen.add(res);
    visit(res, pageIndex);
    for (const key of ["XObject", "Pattern"]) {
      const group = dict(doc, res.get(PDFName.of(key)));
      if (!group) continue;
      for (const [, v] of group.entries()) {
        const d = dict(doc, v);
        if (!d) continue;
        if (key === "XObject" && name(get(doc, d, "Subtype")) !== "Form") continue;
        go(dict(doc, d.get(PDFName.of("Resources"))), depth + 1);
      }
    }
    // Annotation appearances count as page content too.
  };
  go(page.node.Resources(), 0);
  const annots = page.node.Annots();
  if (annots)
    for (const a of annots.asArray()) {
      const ap = dict(doc, dict(doc, a)?.get(PDFName.of("AP")));
      const n = ap && look(doc, ap.get(PDFName.of("N")));
      const forms = n instanceof PDFStream ? [n] : n instanceof PDFDict ? n.entries().map(([, v]) => look(doc, v)).filter((x): x is PDFStream => x instanceof PDFStream) : [];
      for (const f of forms) go(dict(doc, f.dict.get(PDFName.of("Resources"))), 1);
    }
}

/* ----------------------------------- fonts ----------------------------------- */

export interface FontInfo {
  name: string;
  /** Without the ABCDEF+ subset tag. */
  family: string;
  type: string;
  embedded: boolean;
  subset: boolean;
  encoding: string;
  /** Has a ToUnicode map, so text can be copied and searched. */
  unicode: boolean;
  pages: number[];
}

const STANDARD_14 = /^(Times|Helvetica|Courier|Symbol|ZapfDingbats)/;

export function listFonts(doc: Doc): FontInfo[] {
  const byKey = new Map<string, FontInfo>();
  for (let i = 0; i < doc.getPageCount(); i++)
    walkResources(doc, i, (res, page) => {
      const fonts = dict(doc, res.get(PDFName.of("Font")));
      if (!fonts) return;
      for (const [, v] of fonts.entries()) {
        const f = dict(doc, v);
        if (!f) continue;
        const key = refKey(v) ?? `${name(get(doc, f, "BaseFont"))}:${byKey.size}`;
        const known = byKey.get(key);
        if (known) {
          if (!known.pages.includes(page + 1)) known.pages.push(page + 1);
          continue;
        }
        const type = name(get(doc, f, "Subtype")) ?? "Unknown";
        const base = name(get(doc, f, "BaseFont")) ?? (type === "Type3" ? "(Type 3 font)" : "(unnamed)");
        let desc = dict(doc, f.get(PDFName.of("FontDescriptor")));
        let cidType = "";
        if (type === "Type0") {
          const kids = look(doc, f.get(PDFName.of("DescendantFonts")));
          const kid = kids instanceof PDFArray ? dict(doc, kids.get(0)) : undefined;
          desc = dict(doc, kid?.get(PDFName.of("FontDescriptor")));
          cidType = name(get(doc, kid, "Subtype")) === "CIDFontType0" ? " (CFF)" : " (TrueType)";
        }
        const fileKey = desc && ["FontFile", "FontFile2", "FontFile3"].find((k) => desc!.has(PDFName.of(k)));
        const enc = look(doc, f.get(PDFName.of("Encoding")));
        byKey.set(key, {
          name: base,
          family: base.replace(/^[A-Z]{6}\+/, ""),
          type: type === "Type0" ? `Type 0 / CID${cidType}` : type === "Type1" && fileKey === "FontFile3" ? "Type 1 (CFF)" : type,
          embedded: type === "Type3" || !!fileKey,
          subset: /^[A-Z]{6}\+/.test(base),
          encoding: enc instanceof PDFName ? enc.decodeText() : enc instanceof PDFDict ? `Custom${name(get(doc, enc, "BaseEncoding")) ? ` (${name(get(doc, enc, "BaseEncoding"))})` : ""}` : enc instanceof PDFStream ? "CMap" : STANDARD_14.test(base) ? "Standard" : "Built-in",
          unicode: f.has(PDFName.of("ToUnicode")),
          pages: [page + 1],
        });
      }
    });
  return [...byKey.values()].sort((a, b) => a.family.localeCompare(b.family));
}

/* -------------------------------- colour spaces -------------------------------- */

export type ColorFamily = "RGB" | "CMYK" | "Gray" | "Spot" | "Lab" | "Indexed" | "Pattern" | "Other";

export interface ColorUse {
  family: ColorFamily;
  label: string;
  /** Where it was found: "Images", "Drawing" (text and shapes), "Resources". */
  where: string;
  pages: number[];
}

export interface ColorReport {
  uses: ColorUse[];
  families: ColorFamily[];
  spots: string[];
  /** PDF/X or PDF/A output intent, e.g. "GTS_PDFX: FOGRA39". */
  outputIntents: string[];
}

function describeColorSpace(doc: Doc, o: PDFObject | undefined, depth = 0): { family: ColorFamily; label: string; spots: string[] } {
  const v = look(doc, o);
  const n = name(v);
  if (n) {
    const map: Record<string, ColorFamily> = { DeviceRGB: "RGB", RGB: "RGB", DeviceCMYK: "CMYK", CMYK: "CMYK", DeviceGray: "Gray", G: "Gray", Pattern: "Pattern" };
    return { family: map[n] ?? "Other", label: n, spots: [] };
  }
  if (!(v instanceof PDFArray) || depth > 4) return { family: "Other", label: "Unknown", spots: [] };
  const kind = name(look(doc, v.get(0))) ?? "";
  if (kind === "ICCBased") {
    const s = look(doc, v.get(1));
    const comps = s instanceof PDFStream ? num(get(doc, s.dict, "N")) : undefined;
    const fam: ColorFamily = comps === 4 ? "CMYK" : comps === 1 ? "Gray" : comps === 3 ? "RGB" : "Other";
    return { family: fam, label: `ICC ${fam === "Other" ? `${comps ?? "?"}-channel` : fam}`, spots: [] };
  }
  if (kind === "CalRGB") return { family: "RGB", label: "CalRGB", spots: [] };
  if (kind === "CalGray") return { family: "Gray", label: "CalGray", spots: [] };
  if (kind === "Lab") return { family: "Lab", label: "Lab", spots: [] };
  if (kind === "Separation") {
    const spot = name(look(doc, v.get(1))) ?? "?";
    if (spot === "All" || spot === "None") return { family: "Other", label: `Separation /${spot}`, spots: [] };
    return { family: "Spot", label: `Spot: ${spot}`, spots: [spot] };
  }
  if (kind === "DeviceN") {
    const names = look(doc, v.get(1));
    const list = names instanceof PDFArray ? names.asArray().map((x) => name(look(doc, x)) ?? "?") : [];
    const spots = list.filter((x) => !["Cyan", "Magenta", "Yellow", "Black", "None", "All"].includes(x));
    return spots.length ? { family: "Spot", label: `DeviceN: ${list.join(", ")}`, spots } : { family: "CMYK", label: `DeviceN: ${list.join(", ")}`, spots: [] };
  }
  if (kind === "Indexed") {
    const base = describeColorSpace(doc, v.get(1), depth + 1);
    return { family: base.family === "Spot" ? "Spot" : "Indexed", label: `Indexed (${base.label})`, spots: base.spots };
  }
  if (kind === "Pattern") return { family: "Pattern", label: "Pattern", spots: [] };
  return { family: "Other", label: kind || "Unknown", spots: [] };
}

/** Content-stream colour operators: 1 number + g/G is grey, 3 + rg/RG is RGB, 4 + k/K is CMYK. */
const OPS: [RegExp, ColorFamily, string][] = [
  [/(?:^|[\s\]])(?:-?[\d.]+\s+){3}(?:rg|RG)(?=[\s/[(<]|$)/, "RGB", "DeviceRGB"],
  [/(?:^|[\s\]])(?:-?[\d.]+\s+){4}(?:k|K)(?=[\s/[(<]|$)/, "CMYK", "DeviceCMYK"],
  [/(?:^|[\s\]])-?[\d.]+\s+(?:g|G)(?=[\s/[(<]|$)/, "Gray", "DeviceGray"],
];

function pageContent(doc: Doc, i: number): string {
  const c = look(doc, doc.getPage(i).node.Contents());
  const parts = c instanceof PDFArray ? c.asArray().map((x) => look(doc, x)) : [c];
  return parts.map((p) => {
    const b = streamBytes(p);
    return b ? latin1(b) : "";
  }).join("\n");
}

export function colorReport(doc: Doc): ColorReport {
  const uses = new Map<string, ColorUse>();
  const spots = new Set<string>();
  const add = (family: ColorFamily, label: string, where: string, page: number) => {
    const key = `${label}|${where}`;
    const u = uses.get(key) ?? { family, label, where, pages: [] };
    if (!u.pages.includes(page + 1)) u.pages.push(page + 1);
    uses.set(key, u);
  };
  for (let i = 0; i < doc.getPageCount(); i++) {
    walkResources(doc, i, (res, page) => {
      const cs = dict(doc, res.get(PDFName.of("ColorSpace")));
      if (cs)
        for (const [, v] of cs.entries()) {
          const d = describeColorSpace(doc, v);
          d.spots.forEach((s) => spots.add(s));
          add(d.family, d.label, "Drawing", page);
        }
      const xo = dict(doc, res.get(PDFName.of("XObject")));
      if (xo)
        for (const [, v] of xo.entries()) {
          const d = dict(doc, v);
          if (!d || name(get(doc, d, "Subtype")) !== "Image") continue;
          if (get(doc, d, "ImageMask") instanceof PDFBool && (get(doc, d, "ImageMask") as PDFBool).asBoolean()) {
            add("Other", "Stencil mask", "Images", page);
            continue;
          }
          if (filters(doc, d).includes("JPXDecode") && !d.has(PDFName.of("ColorSpace"))) {
            add("Other", "JPEG 2000 (own colour space)", "Images", page);
            continue;
          }
          const desc = describeColorSpace(doc, d.get(PDFName.of("ColorSpace")));
          desc.spots.forEach((s) => spots.add(s));
          add(desc.family, desc.label, "Images", page);
        }
    });
    const content = pageContent(doc, i);
    for (const [re, fam, label] of OPS) if (re.test(content)) add(fam, label, "Drawing", i);
  }
  const intents = look(doc, doc.catalog.get(PDFName.of("OutputIntents")));
  const outputIntents = intents instanceof PDFArray ? intents.asArray().map((x) => {
    const d = dict(doc, x);
    const s = name(get(doc, d, "S")) ?? "?";
    const id = text(get(doc, d, "OutputConditionIdentifier")) ?? text(get(doc, d, "Info")) ?? "";
    return id ? `${s}: ${id}` : s;
  }) : [];
  const list = [...uses.values()].sort((a, b) => a.family.localeCompare(b.family) || a.label.localeCompare(b.label));
  const order: ColorFamily[] = ["CMYK", "RGB", "Gray", "Spot", "Lab", "Indexed", "Pattern", "Other"];
  return { uses: list, families: order.filter((f) => list.some((u) => u.family === f)), spots: [...spots].sort(), outputIntents };
}

/* ------------------------------ document & version ------------------------------ */

export interface VersionFeature {
  feature: string;
  needs: string;
}

export interface DocFacts {
  headerVersion: string;
  /** Catalog /Version, when it raises the header. */
  catalogVersion: string | null;
  /** The version the file declares (the higher of header and catalog). */
  version: string;
  features: VersionFeature[];
  /** Highest version the features found need. */
  needed: string;
  standards: string[];
  pages: number;
  objects: number;
  encrypted: string | null;
  linearized: boolean;
  /** Number of times the file was saved incrementally after creation. */
  updates: number;
  tagged: boolean;
  forms: number;
  javascript: boolean;
  bookmarks: boolean;
  attachments: number;
  layers: boolean;
  signatures: number;
  objectStreams: boolean;
  info: Record<string, string>;
  xmp: string | null;
}

const vnum = (v: string) => Number(v) || 0;

/** XMP packet text, if the document has one. */
export function xmpText(doc: Doc): string | null {
  const b = streamBytes(look(doc, doc.catalog.get(PDFName.of("Metadata"))));
  return b ? new TextDecoder().decode(b) : null;
}

const xmpValue = (xmp: string, tag: string) => {
  const el = new RegExp(`<${tag}>([^<]*)</${tag}>`).exec(xmp);
  if (el) return el[1].trim();
  const attr = new RegExp(`${tag}="([^"]*)"`).exec(xmp);
  return attr ? attr[1].trim() : null;
};

export function standardsFromXmp(xmp: string | null): string[] {
  if (!xmp) return [];
  const out: string[] = [];
  const aPart = xmpValue(xmp, "pdfaid:part");
  if (aPart) out.push(`PDF/A-${aPart}${(xmpValue(xmp, "pdfaid:conformance") ?? "").toLowerCase()}`);
  const ua = xmpValue(xmp, "pdfuaid:part");
  if (ua) out.push(`PDF/UA-${ua}`);
  const x = xmpValue(xmp, "pdfxid:GTS_PDFXVersion") ?? xmpValue(xmp, "pdfx:GTS_PDFXVersion");
  if (x) out.push(x);
  const e = xmpValue(xmp, "pdfe:ISO_PDFEVersion");
  if (e) out.push(e);
  return out;
}

/** Occurrences of %%EOF: one per save, so more than one means incremental updates. */
function countEof(b: Uint8Array): number {
  let n = 0;
  for (let i = 0; i + 4 < b.length; i++) if (b[i] === 0x25 && b[i + 1] === 0x25 && b[i + 2] === 0x45 && b[i + 3] === 0x4f && b[i + 4] === 0x46) n++;
  return Math.max(1, n);
}

const INFO_KEYS = ["Title", "Author", "Subject", "Keywords", "Creator", "Producer", "CreationDate", "ModDate", "Trapped"];

export function docFacts(doc: Doc, bytes: Uint8Array): DocFacts {
  const head = latin1(bytes.subarray(0, 1024));
  const headerVersion = /%PDF-(\d\.\d)/.exec(head)?.[1] ?? "?";
  const cat = doc.catalog;
  const catalogVersion = name(get(doc, cat, "Version")) ?? null;
  const version = catalogVersion && vnum(catalogVersion) > vnum(headerVersion) ? catalogVersion : headerVersion;
  const tail = latin1(bytes.length > 4_000_000 ? bytes.subarray(0, 4_000_000) : bytes);
  const updates = Math.max(0, countEof(bytes) - 1 - (/\/Linearized/.test(head) ? 1 : 0));

  const features: VersionFeature[] = [];
  const need = (feature: string, v: string) => features.push({ feature, needs: v });
  let objectStreams = false;
  let jpx = false;
  let transparency = false;
  let signatures = 0;
  let embedded = 0;
  for (const [, o] of doc.context.enumerateIndirectObjects()) {
    const d = o instanceof PDFStream ? o.dict : o instanceof PDFDict ? o : undefined;
    if (!d) continue;
    const t = name(get(doc, d, "Type"));
    if (t === "ObjStm" || t === "XRef") objectStreams = true;
    if (t === "EmbeddedFile") embedded++;
    if (name(get(doc, d, "FT")) === "Sig") signatures++;
    if (o instanceof PDFStream && filters(doc, d).includes("JPXDecode")) jpx = true;
    if (t === "ExtGState") {
      const ca = num(get(doc, d, "ca")) ?? 1;
      const CA = num(get(doc, d, "CA")) ?? 1;
      const sm = get(doc, d, "SMask");
      if (ca < 1 || CA < 1 || (sm && name(sm) !== "None")) transparency = true;
    }
    if (t === "Group" && name(get(doc, d, "S")) === "Transparency") transparency = true;
  }
  if (/\/Type\s*\/ObjStm|\/Type\s*\/XRef/.test(tail)) objectStreams = true;
  const enc = dict(doc, doc.context.trailerInfo.Encrypt);
  let encrypted: string | null = null;
  if (enc) {
    const V = num(get(doc, enc, "V")) ?? 0;
    const R = num(get(doc, enc, "R")) ?? 0;
    encrypted = V >= 5 ? "AES-256" : V === 4 ? "AES-128 or RC4-128" : V === 2 ? "RC4 (up to 128-bit)" : "RC4 40-bit";
    if (V >= 5) need(R >= 6 ? "AES-256 encryption" : "AES-256 encryption (Adobe extension)", R >= 6 ? "2.0" : "1.7");
    else if (V === 4) need("AES-128 encryption", "1.6");
    else if (V === 2) need("128-bit encryption", "1.4");
  }
  if (objectStreams) need("Compressed object streams", "1.5");
  if (jpx) need("JPEG 2000 images", "1.5");
  if (cat.has(PDFName.of("OCProperties"))) need("Layers (optional content)", "1.5");
  if (transparency) need("Transparency", "1.4");
  const tagged = cat.has(PDFName.of("StructTreeRoot")) || (get(doc, dict(doc, cat.get(PDFName.of("MarkInfo"))), "Marked") as PDFBool | undefined)?.asBoolean?.() === true;
  if (tagged) need("Tagged structure (accessibility)", "1.4");
  if (cat.has(PDFName.of("Metadata"))) need("XMP metadata", "1.4");
  if (embedded) need("Embedded files", "1.3");
  const acro = dict(doc, cat.get(PDFName.of("AcroForm")));
  const fields = look(doc, acro?.get(PDFName.of("Fields")));
  if (fields instanceof PDFArray && fields.size()) need("Form fields", "1.2");
  const needed = features.reduce((m, f) => (vnum(f.needs) > vnum(m) ? f.needs : m), "1.0");

  const names = dict(doc, cat.get(PDFName.of("Names")));
  const javascript = !!names?.has(PDFName.of("JavaScript")) || /\/JS\s*[(<]|\/S\s*\/JavaScript/.test(tail);
  const info: Record<string, string> = {};
  const infoDict = dict(doc, doc.context.trailerInfo.Info);
  for (const k of INFO_KEYS) {
    const v = get(doc, infoDict, k);
    const s = text(v) ?? name(v);
    if (s) info[k] = s;
  }
  const xmp = xmpText(doc);
  return {
    headerVersion,
    catalogVersion: catalogVersion && catalogVersion !== headerVersion ? catalogVersion : null,
    version,
    features,
    needed,
    standards: standardsFromXmp(xmp),
    pages: doc.getPageCount(),
    objects: doc.context.enumerateIndirectObjects().length,
    encrypted,
    linearized: /\/Linearized/.test(head),
    updates,
    tagged,
    forms: fields instanceof PDFArray ? fields.size() : 0,
    javascript,
    bookmarks: cat.has(PDFName.of("Outlines")) && !!dict(doc, cat.get(PDFName.of("Outlines")))?.has(PDFName.of("First")),
    attachments: embedded,
    layers: cat.has(PDFName.of("OCProperties")),
    signatures,
    objectStreams,
    info,
    xmp,
  };
}

/** Plain-English date from a PDF date string such as D:20240131120000+01'00'. */
export function pdfDate(s: string | undefined): string | null {
  const m = s && /^D?:?(\d{4})(\d{2})?(\d{2})?(\d{2})?(\d{2})?(\d{2})?/.exec(s);
  if (!m) return null;
  return `${m[1]}-${m[2] ?? "01"}-${m[3] ?? "01"}${m[4] ? ` ${m[4]}:${m[5] ?? "00"}` : ""}`;
}

/* --------------------------------- page sizes --------------------------------- */

const MM = 72 / 25.4;
const NAMED: [string, number, number][] = [
  ["A0", 841, 1189], ["A1", 594, 841], ["A2", 420, 594], ["A3", 297, 420], ["A4", 210, 297], ["A5", 148, 210], ["A6", 105, 148],
  ["B4", 250, 353], ["B5", 176, 250], ["JIS B4", 257, 364], ["JIS B5", 182, 257],
  ["Letter", 215.9, 279.4], ["Legal", 215.9, 355.6], ["Tabloid", 279.4, 431.8], ["Executive", 184.15, 266.7], ["Half Letter", 139.7, 215.9],
  ["ID card", 85.6, 53.98], ["#10 envelope", 104.8, 241.3], ["DL envelope", 110, 220], ["C5 envelope", 162, 229],
];

/** Standard paper name for a size in points (either orientation), within 1.5 mm. */
export function paperName(w: number, h: number): string | null {
  const a = Math.min(w, h) / MM;
  const b = Math.max(w, h) / MM;
  for (const [n, x, y] of NAMED) {
    const lo = Math.min(x, y);
    const hi = Math.max(x, y);
    if (Math.abs(a - lo) <= 1.5 && Math.abs(b - hi) <= 1.5) return n;
  }
  return null;
}

export interface PageSize {
  page: number;
  /** As seen (crop box, rotation applied), in points. */
  width: number;
  height: number;
  rotation: number;
  paper: string | null;
  orientation: "portrait" | "landscape" | "square";
  mediaDiffers: boolean;
  boxes: { name: string; width: number; height: number }[];
}

export function pageSizes(doc: Doc): PageSize[] {
  return doc.getPages().map((p, i) => {
    const rot = ((p.getRotation().angle % 360) + 360) % 360;
    const c = p.getCropBox();
    const m = p.getMediaBox();
    const q = rot % 180 === 90;
    const width = q ? c.height : c.width;
    const height = q ? c.width : c.height;
    const boxes = (["MediaBox", "CropBox", "BleedBox", "TrimBox", "ArtBox"] as const)
      .filter((b) => b === "MediaBox" || p.node.has(PDFName.of(b)))
      .map((b) => {
        const r = b === "MediaBox" ? m : b === "CropBox" ? c : b === "BleedBox" ? p.getBleedBox() : b === "TrimBox" ? p.getTrimBox() : p.getArtBox();
        return { name: b.replace("Box", ""), width: r.width, height: r.height };
      });
    return {
      page: i + 1,
      width,
      height,
      rotation: rot,
      paper: paperName(width, height),
      orientation: Math.abs(width - height) < 1 ? "square" : width > height ? "landscape" : "portrait",
      mediaDiffers: Math.abs(m.width - c.width) > 0.5 || Math.abs(m.height - c.height) > 0.5,
      boxes,
    };
  });
}

/** "4 × A4 portrait, 1 × Letter landscape" groups, largest first. */
export function sizeGroups(sizes: PageSize[]): { label: string; count: number; pages: number[] }[] {
  const g = new Map<string, { label: string; count: number; pages: number[] }>();
  for (const s of sizes) {
    const dims = `${Math.round(s.width / MM)} × ${Math.round(s.height / MM)} mm`;
    const label = s.paper ? `${s.paper} ${s.orientation}` : `${dims} ${s.orientation}`;
    const e = g.get(label) ?? { label, count: 0, pages: [] };
    e.count++;
    e.pages.push(s.page);
    g.set(label, e);
  }
  return [...g.values()].sort((a, b) => b.count - a.count);
}

/* ------------------------------- size breakdown ------------------------------- */

export type SizeCategory = "Images" | "Fonts" | "Page content" | "Forms & graphics" | "Attachments" | "Metadata" | "Colour profiles" | "Other streams" | "Structure";

export interface SizeItem {
  category: SizeCategory;
  bytes: number;
  count: number;
}

export interface BigObject {
  ref: string;
  category: SizeCategory;
  label: string;
  bytes: number;
}

export interface SizeReport {
  fileBytes: number;
  items: SizeItem[];
  largest: BigObject[];
}

export function sizeReport(doc: Doc, fileBytes: number): SizeReport {
  const fontFiles = new Map<string, string>();
  const contents = new Set<string>();
  const icc = new Set<string>();
  for (const [ref, o] of doc.context.enumerateIndirectObjects()) {
    const d = o instanceof PDFDict ? o : undefined;
    if (!d) continue;
    if (name(get(doc, d, "Type")) === "FontDescriptor")
      for (const k of ["FontFile", "FontFile2", "FontFile3"]) {
        const r = refKey(d.get(PDFName.of(k)));
        if (r) fontFiles.set(r, name(get(doc, d, "FontName")) ?? ref.toString());
      }
  }
  doc.getPages().forEach((p) => {
    const c = p.node.Contents();
    if (c instanceof PDFRef) contents.add(c.toString());
    const arr = look(doc, c);
    if (arr instanceof PDFArray) arr.asArray().forEach((x) => refKey(x) && contents.add(refKey(x)!));
  });
  for (const [, o] of doc.context.enumerateIndirectObjects()) {
    const scan = (v: PDFObject | undefined) => {
      if (v instanceof PDFArray && name(look(doc, v.get(0))) === "ICCBased") {
        const r = refKey(v.get(1));
        if (r) icc.add(r);
      }
    };
    if (o instanceof PDFArray) scan(o);
    const d = o instanceof PDFDict ? o : o instanceof PDFStream ? o.dict : undefined;
    d?.entries().forEach(([, v]) => {
      scan(v);
      if (v instanceof PDFDict) v.entries().forEach(([, w]) => scan(w));
    });
  }
  const totals = new Map<SizeCategory, SizeItem>();
  const big: BigObject[] = [];
  const add = (category: SizeCategory, bytes: number) => {
    const t = totals.get(category) ?? { category, bytes: 0, count: 0 };
    t.bytes += bytes;
    t.count++;
    totals.set(category, t);
  };
  for (const [ref, o] of doc.context.enumerateIndirectObjects()) {
    const key = ref.toString();
    if (o instanceof PDFRawStream) {
      const d = o.dict;
      const t = name(get(doc, d, "Type"));
      if (t === "ObjStm" || t === "XRef") continue;
      const sub = name(get(doc, d, "Subtype"));
      const bytes = o.contents.length;
      let category: SizeCategory;
      let label: string;
      if (sub === "Image") {
        category = "Images";
        label = `${num(get(doc, d, "Width"))} × ${num(get(doc, d, "Height"))} px ${filters(doc, d).join("+").replace("Decode", "") || "raw"}`;
      } else if (fontFiles.has(key)) {
        category = "Fonts";
        label = fontFiles.get(key)!;
      } else if (contents.has(key)) {
        category = "Page content";
        label = "Page drawing instructions";
      } else if (sub === "Form" || t === "Pattern") {
        category = "Forms & graphics";
        label = "Reusable graphic (form XObject)";
      } else if (t === "EmbeddedFile") {
        category = "Attachments";
        label = "Attached file";
      } else if (t === "Metadata") {
        category = "Metadata";
        label = "XMP metadata";
      } else if (icc.has(key)) {
        category = "Colour profiles";
        label = "ICC colour profile";
      } else {
        category = "Other streams";
        label = sub ?? t ?? "Stream";
      }
      add(category, bytes);
      big.push({ ref: key, category, label, bytes });
    } else {
      add("Structure", o.sizeInBytes());
    }
  }
  const items = [...totals.values()].sort((a, b) => b.bytes - a.bytes);
  return { fileBytes, items, largest: big.sort((a, b) => b.bytes - a.bytes).slice(0, 25) };
}

/* ----------------------------------- images ----------------------------------- */

export interface ImageInfo {
  ref: string;
  width: number;
  height: number;
  bitsPerComponent: number;
  colorSpace: string;
  filter: string;
  bytes: number;
  pages: number[];
  hasAlpha: boolean;
  /** What extraction gives: the original JPEG/JPEG 2000 file, decoded pixels, or nothing. */
  format: "jpeg" | "jp2" | "pixels" | "unsupported";
}

const imageRef = (doc: Doc, ref: string): PDFRawStream | undefined => {
  const m = /^(\d+) (\d+) R$/.exec(ref);
  const o = m ? doc.context.lookup(PDFRef.of(Number(m[1]), Number(m[2]))) : undefined;
  return o instanceof PDFRawStream ? o : undefined;
};

export function listImages(doc: Doc): ImageInfo[] {
  const out = new Map<string, ImageInfo>();
  for (let i = 0; i < doc.getPageCount(); i++)
    walkResources(doc, i, (res, page) => {
      const xo = dict(doc, res.get(PDFName.of("XObject")));
      if (!xo) return;
      for (const [, v] of xo.entries()) {
        const key = refKey(v);
        const s = look(doc, v);
        if (!key || !(s instanceof PDFRawStream) || name(get(doc, s.dict, "Subtype")) !== "Image") continue;
        const known = out.get(key);
        if (known) {
          if (!known.pages.includes(page + 1)) known.pages.push(page + 1);
          continue;
        }
        const f = filters(doc, s.dict);
        const last = f[f.length - 1];
        const mask = (get(doc, s.dict, "ImageMask") as PDFBool | undefined)?.asBoolean?.() === true;
        out.set(key, {
          ref: key,
          width: num(get(doc, s.dict, "Width")) ?? 0,
          height: num(get(doc, s.dict, "Height")) ?? 0,
          bitsPerComponent: num(get(doc, s.dict, "BitsPerComponent")) ?? (mask ? 1 : 8),
          colorSpace: mask ? "Mask" : last === "JPXDecode" && !s.dict.has(PDFName.of("ColorSpace")) ? "JPEG 2000" : describeColorSpace(doc, s.dict.get(PDFName.of("ColorSpace"))).label,
          filter: f.map((x) => x.replace("Decode", "")).join(" + ") || "None",
          bytes: s.contents.length,
          pages: [page + 1],
          hasAlpha: s.dict.has(PDFName.of("SMask")),
          format: last === "DCTDecode" && f.length === 1 ? "jpeg" : last === "JPXDecode" && f.length === 1 ? "jp2" : f.some((x) => ["JBIG2Decode", "CCITTFaxDecode", "DCTDecode", "JPXDecode"].includes(x)) ? "unsupported" : "pixels",
        });
      }
    });
  return [...out.values()];
}

export type Extracted = { kind: "jpeg"; bytes: Uint8Array } | { kind: "jp2"; bytes: Uint8Array } | { kind: "rgba"; width: number; height: number; data: Uint8ClampedArray } | { kind: "unsupported"; reason: string };

/** Read `n` samples of `bpc` bits each from a row-aligned buffer. */
function samples(data: Uint8Array, width: number, height: number, comps: number, bpc: number): Float32Array {
  const out = new Float32Array(width * height * comps);
  const max = (1 << bpc) - 1;
  const rowBytes = Math.ceil((width * comps * bpc) / 8);
  let k = 0;
  for (let y = 0; y < height; y++) {
    const row = y * rowBytes;
    for (let x = 0; x < width * comps; x++) {
      let v: number;
      if (bpc === 8) v = data[row + x] ?? 0;
      else if (bpc === 16) v = ((data[row + 2 * x] ?? 0) << 8) | (data[row + 2 * x + 1] ?? 0);
      else {
        const bit = x * bpc;
        v = ((data[row + (bit >> 3)] ?? 0) >> (8 - bpc - (bit & 7))) & max;
      }
      out[k++] = bpc === 16 ? v / 65535 : v / max;
    }
  }
  return out;
}

/** Decode an image to RGBA, or return the original JPEG / JPEG 2000 file untouched. */
export function extractImage(doc: Doc, ref: string): Extracted {
  const s = imageRef(doc, ref);
  if (!s) return { kind: "unsupported", reason: "Image not found" };
  const f = filters(doc, s.dict);
  if (f.length === 1 && f[0] === "DCTDecode") return { kind: "jpeg", bytes: s.contents };
  if (f.length === 1 && f[0] === "JPXDecode") return { kind: "jp2", bytes: s.contents };
  const blocked = f.find((x) => ["JBIG2Decode", "CCITTFaxDecode", "DCTDecode", "JPXDecode"].includes(x));
  if (blocked) return { kind: "unsupported", reason: `${blocked.replace("Decode", "")} images can't be extracted here yet` };
  const raw = streamBytes(s);
  if (!raw) return { kind: "unsupported", reason: "The image data couldn't be decoded" };
  const w = num(get(doc, s.dict, "Width")) ?? 0;
  const h = num(get(doc, s.dict, "Height")) ?? 0;
  if (!w || !h || w * h > 60_000_000) return { kind: "unsupported", reason: "Image is empty or too large" };
  const mask = (get(doc, s.dict, "ImageMask") as PDFBool | undefined)?.asBoolean?.() === true;
  const bpc = mask ? 1 : num(get(doc, s.dict, "BitsPerComponent")) ?? 8;
  const decodeArr = look(doc, s.dict.get(PDFName.of("Decode")));
  const invert = decodeArr instanceof PDFArray && num(look(doc, decodeArr.get(0))) === 1;
  const rgba = new Uint8ClampedArray(w * h * 4);
  if (mask) {
    const v = samples(raw, w, h, 1, 1);
    for (let i = 0; i < w * h; i++) {
      const on = (v[i] === 0) !== invert; // 0 = paint by default
      rgba.set(on ? [0, 0, 0, 255] : [255, 255, 255, 0], i * 4);
    }
    return { kind: "rgba", width: w, height: h, data: rgba };
  }
  let cs = look(doc, s.dict.get(PDFName.of("ColorSpace")));
  let palette: Uint8Array | null = null;
  let paletteComps = 3;
  if (cs instanceof PDFArray && name(look(doc, cs.get(0))) === "Indexed") {
    const base = describeColorSpace(doc, cs.get(1));
    paletteComps = base.family === "CMYK" ? 4 : base.family === "Gray" ? 1 : 3;
    const lookup = look(doc, cs.get(3));
    palette = lookup instanceof PDFString || lookup instanceof PDFHexString ? lookup.asBytes() : streamBytes(lookup);
    if (!palette) return { kind: "unsupported", reason: "Indexed palette couldn't be read" };
    cs = undefined;
  }
  const desc = palette ? null : describeColorSpace(doc, cs);
  const comps = palette ? 1 : desc!.family === "CMYK" ? 4 : desc!.family === "Gray" ? 1 : desc!.family === "RGB" || desc!.family === "Lab" ? 3 : 0;
  if (!comps) return { kind: "unsupported", reason: `${desc?.label ?? "This"} colour space can't be converted here` };
  if (desc?.family === "Lab") return { kind: "unsupported", reason: "Lab images can't be converted here" };
  const v = samples(raw, w, h, comps, bpc);
  const max = (1 << bpc) - 1;
  for (let i = 0; i < w * h; i++) {
    let r: number, g: number, b: number;
    if (palette) {
      const idx = Math.round(v[i] * max) * paletteComps;
      const p = (k: number) => (palette![idx + k] ?? 0) / 255;
      if (paletteComps === 4) [r, g, b] = cmyk(p(0), p(1), p(2), p(3));
      else if (paletteComps === 1) r = g = b = p(0);
      else [r, g, b] = [p(0), p(1), p(2)];
    } else if (comps === 1) {
      r = g = b = invert ? 1 - v[i] : v[i];
    } else if (comps === 3) {
      [r, g, b] = [v[i * 3], v[i * 3 + 1], v[i * 3 + 2]];
    } else {
      [r, g, b] = cmyk(v[i * 4], v[i * 4 + 1], v[i * 4 + 2], v[i * 4 + 3]);
    }
    rgba[i * 4] = r * 255;
    rgba[i * 4 + 1] = g * 255;
    rgba[i * 4 + 2] = b * 255;
    rgba[i * 4 + 3] = 255;
  }
  // Soft mask (alpha) of the same size.
  const sm = look(doc, s.dict.get(PDFName.of("SMask")));
  if (sm instanceof PDFRawStream && num(get(doc, sm.dict, "Width")) === w && num(get(doc, sm.dict, "Height")) === h && !filters(doc, sm.dict).some((x) => ["DCTDecode", "JPXDecode", "JBIG2Decode"].includes(x))) {
    const a = streamBytes(sm);
    if (a) {
      const av = samples(a, w, h, 1, num(get(doc, sm.dict, "BitsPerComponent")) ?? 8);
      for (let i = 0; i < w * h; i++) rgba[i * 4 + 3] = av[i] * 255;
    }
  }
  return { kind: "rgba", width: w, height: h, data: rgba };
}

/** Naive CMYK → RGB, as viewers do without a colour profile. */
const cmyk = (c: number, m: number, y: number, k: number): [number, number, number] => [(1 - c) * (1 - k), (1 - m) * (1 - k), (1 - y) * (1 - k)];

/* ---------------------------------- metadata ---------------------------------- */

export interface Metadata {
  title: string;
  author: string;
  subject: string;
  keywords: string;
  creator: string;
  producer: string;
  created: string;
  modified: string;
}

const isoDate = (d: Date | undefined) => (d ? new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16) : "");

export function readMetadata(doc: Doc): Metadata {
  return {
    title: doc.getTitle() ?? "",
    author: doc.getAuthor() ?? "",
    subject: doc.getSubject() ?? "",
    keywords: doc.getKeywords() ?? "",
    creator: doc.getCreator() ?? "",
    producer: doc.getProducer() ?? "",
    created: isoDate(doc.getCreationDate()),
    modified: isoDate(doc.getModificationDate()),
  };
}

const INFO_FIELDS: [keyof Metadata, string][] = [["title", "Title"], ["author", "Author"], ["subject", "Subject"], ["keywords", "Keywords"], ["creator", "Creator"], ["producer", "Producer"], ["created", "CreationDate"], ["modified", "ModDate"]];

/**
 * Save new document properties. Empty fields are removed. The XMP copy is dropped when `dropXmp` is set, so apps
 * that prefer XMP don't keep showing the old values (keep it for PDF/A files, which require it).
 */
export async function writeMetadata(bytes: Uint8Array, m: Metadata, opts: { dropXmp: boolean; stripAll?: boolean }): Promise<Uint8Array> {
  const doc = await PDFDocument.load(bytes, { updateMetadata: false });
  const info = (doc as unknown as { getInfoDict(): PDFDict }).getInfoDict();
  for (const [k, key] of INFO_FIELDS) {
    const v = opts.stripAll ? "" : m[k].trim();
    if (!v) {
      info.delete(PDFName.of(key));
      continue;
    }
    if (k === "title") doc.setTitle(v);
    else if (k === "author") doc.setAuthor(v);
    else if (k === "subject") doc.setSubject(v);
    else if (k === "keywords") doc.setKeywords(v.split(/\s*[,;]\s*/).filter(Boolean));
    else if (k === "creator") doc.setCreator(v);
    else if (k === "producer") doc.setProducer(v);
    else {
      const d = new Date(v);
      if (Number.isNaN(d.getTime())) throw new Error(`"${v}" is not a date`);
      if (k === "created") doc.setCreationDate(d);
      else doc.setModificationDate(d);
    }
  }
  if (opts.dropXmp || opts.stripAll) doc.catalog.delete(PDFName.of("Metadata"));
  return doc.save({ useObjectStreams: false });
}

/* ---------------------------------- word count ---------------------------------- */

export interface TextStats {
  words: number;
  characters: number;
  charactersNoSpaces: number;
  sentences: number;
  /** Minutes at 238 words a minute (silent reading) and 150 (speaking). */
  readingMinutes: number;
  speakingMinutes: number;
  perPage: { page: number; words: number }[];
  topWords: { word: string; count: number }[];
  emptyPages: number[];
}

const STOP = new Set("the a an and or of to in on for is are was were be been it its this that with as at by from but not no so if then than there their they them he she his her we you your our i me my do does did have has had will would can could should may might also into over about which who what when where why how all any some more most other such only own same too very just one two up out".split(" "));

const segmenter = typeof Intl !== "undefined" && "Segmenter" in Intl ? new Intl.Segmenter(undefined, { granularity: "word" }) : null;

export function wordsOf(text: string): string[] {
  if (segmenter) return [...segmenter.segment(text)].filter((s) => s.isWordLike).map((s) => s.segment);
  return text.match(/[\p{L}\p{N}][\p{L}\p{N}'’-]*/gu) ?? [];
}

export function textStats(pages: string[]): TextStats {
  const perPage = pages.map((t, i) => ({ page: i + 1, words: wordsOf(t).length }));
  const all = pages.join("\n");
  const words = wordsOf(all);
  const freq = new Map<string, number>();
  for (const w of words) {
    const k = w.toLocaleLowerCase();
    if (k.length < 3 || STOP.has(k) || /^\d+$/.test(k)) continue;
    freq.set(k, (freq.get(k) ?? 0) + 1);
  }
  return {
    words: words.length,
    characters: [...all.replace(/\n/g, "")].length,
    charactersNoSpaces: [...all.replace(/\s/g, "")].length,
    sentences: (all.match(/[^.!?。！？]+[.!?。！？]+(?=\s|$)/g) ?? []).length,
    readingMinutes: words.length / 238,
    speakingMinutes: words.length / 150,
    perPage,
    topWords: [...freq.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).slice(0, 20).map(([word, count]) => ({ word, count })),
    emptyPages: perPage.filter((p) => !p.words).map((p) => p.page),
  };
}

/* ------------------------------- structure tree ------------------------------- */

export interface TreeNode {
  /** Key within the parent (dictionary key or array index). */
  key: string;
  /** Short description: type and value preview. */
  summary: string;
  kind: "dict" | "array" | "stream" | "ref" | "value";
  /** For refs: "12 0 R". */
  ref?: string;
  childCount: number;
}

function summarise(doc: Doc, o: PDFObject | undefined): Omit<TreeNode, "key"> {
  if (o instanceof PDFRef) {
    const t = look(doc, o);
    const inner = summarise(doc, t);
    return { ...inner, kind: inner.kind === "value" ? "value" : inner.kind, ref: o.toString(), summary: `${o.toString()} → ${inner.summary}` };
  }
  if (o instanceof PDFStream) {
    const t = name(get(doc, o.dict, "Type")) ?? name(get(doc, o.dict, "Subtype"));
    const len = o instanceof PDFRawStream ? o.contents.length : 0;
    return { kind: "stream", summary: `stream${t ? ` /${t}` : ""} · ${len.toLocaleString()} bytes${filters(doc, o.dict).length ? ` · ${filters(doc, o.dict).join(", ")}` : ""}`, childCount: o.dict.keys().length };
  }
  if (o instanceof PDFDict) {
    const t = name(get(doc, o, "Type")) ?? name(get(doc, o, "Subtype"));
    return { kind: "dict", summary: `<< ${t ? `/${t} · ` : ""}${o.keys().length} keys >>`, childCount: o.keys().length };
  }
  if (o instanceof PDFArray) return { kind: "array", summary: `[ ${o.size()} items ]`, childCount: o.size() };
  if (o === undefined) return { kind: "value", summary: "(missing)", childCount: 0 };
  let s = o.toString();
  if (o instanceof PDFString || o instanceof PDFHexString) s = JSON.stringify(o.decodeText());
  return { kind: "value", summary: s.length > 120 ? `${s.slice(0, 117)}…` : s, childCount: 0 };
}

/** Path of keys from the trailer, e.g. ["Root", "Pages", "Kids", "0"]. */
export function resolvePath(doc: Doc, path: string[]): PDFObject | undefined {
  const trailer = doc.context.obj({});
  const ti = doc.context.trailerInfo;
  if (ti.Root) trailer.set(PDFName.of("Root"), ti.Root);
  if (ti.Info) trailer.set(PDFName.of("Info"), ti.Info);
  if (ti.Encrypt) trailer.set(PDFName.of("Encrypt"), ti.Encrypt);
  let cur: PDFObject | undefined = trailer;
  for (const k of path) {
    const v = look(doc, cur);
    const holder = v instanceof PDFStream ? v.dict : v;
    if (holder instanceof PDFDict) cur = holder.get(PDFName.of(k));
    else if (holder instanceof PDFArray) cur = holder.get(Number(k));
    else return undefined;
  }
  return cur;
}

export function childrenAt(doc: Doc, path: string[]): TreeNode[] {
  const v = look(doc, resolvePath(doc, path));
  const holder = v instanceof PDFStream ? v.dict : v;
  if (holder instanceof PDFDict) return holder.entries().map(([k, x]) => ({ key: k.decodeText(), ...summarise(doc, x) }));
  if (holder instanceof PDFArray) return holder.asArray().slice(0, 500).map((x, i) => ({ key: String(i), ...summarise(doc, x) }));
  return [];
}

/** Decoded stream text at a path, for previewing content streams and XMP (first 20 KB). */
export function streamPreview(doc: Doc, path: string[]): string | null {
  const v = look(doc, resolvePath(doc, path));
  // A page's Contents may be an array of streams: show them joined.
  const parts = v instanceof PDFArray ? v.asArray().map((x) => streamBytes(look(doc, x))) : [streamBytes(v)];
  if (!parts.length || parts.some((x) => !x)) return null;
  const b = parts.length === 1 ? parts[0]! : new Uint8Array(parts.flatMap((x) => [...x!, 10]));
  const s = latin1(b.subarray(0, 20_000));
  const printable = s.replace(/[^\x09\x0a\x0d\x20-\x7e]/g, "").length / Math.max(1, s.length);
  return printable > 0.85 ? s + (b.length > 20_000 ? `\n… (${(b.length - 20_000).toLocaleString()} more bytes)` : "") : null;
}

/** Count of objects by /Type (or stream / Subtype), for the structure summary. */
export function objectTally(doc: Doc): { type: string; count: number }[] {
  const t = new Map<string, number>();
  for (const [, o] of doc.context.enumerateIndirectObjects()) {
    const d = o instanceof PDFStream ? o.dict : o instanceof PDFDict ? o : undefined;
    const k = d ? (name(get(doc, d, "Type")) ?? (o instanceof PDFStream ? `Stream${name(get(doc, d, "Subtype")) ? ` /${name(get(doc, d, "Subtype"))}` : ""}` : "Dictionary")) : o instanceof PDFArray ? "Array" : "Value";
    t.set(k, (t.get(k) ?? 0) + 1);
  }
  return [...t.entries()].map(([type, count]) => ({ type, count })).sort((a, b) => b.count - a.count);
}
