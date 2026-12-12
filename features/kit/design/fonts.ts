/**
 * Font engines: a small reader for OpenType/TrueType (and WOFF 1) files, and the curated font pairings.
 * Reads the name, OS/2, head, maxp, fvar, cmap, GSUB and GPOS tables. WOFF 2 needs a Brotli decoder,
 * which browsers don't provide, so those files are previewed but not read.
 */

export interface FontAxis {
  tag: string;
  name: string;
  min: number;
  max: number;
  def: number;
}

export interface FontInfo {
  format: "TrueType" | "OpenType (CFF)" | "WOFF" | "WOFF 2" | "TrueType Collection";
  names: Record<string, string>;
  family: string;
  style: string;
  weight?: number;
  width?: number;
  italic?: boolean;
  unitsPerEm?: number;
  glyphs?: number;
  ascender?: number;
  descender?: number;
  lineGap?: number;
  xHeight?: number;
  capHeight?: number;
  vendor?: string;
  /** OS/2 fsType: whether the licence lets the font be embedded in documents. */
  embedding?: string;
  axes: FontAxis[];
  features: string[];
  /** Unicode code points with a glyph (capped for very large fonts). */
  codepoints: number[];
  codepointCount: number;
  scripts: string[];
  color: boolean;
  tables: string[];
  /** Set when the file could only be partly read. */
  limited?: string;
}

const NAME_IDS: Record<number, string> = {
  0: "Copyright",
  1: "Family",
  2: "Subfamily",
  3: "Unique ID",
  4: "Full name",
  5: "Version",
  6: "PostScript name",
  7: "Trademark",
  8: "Manufacturer",
  9: "Designer",
  10: "Description",
  11: "Vendor URL",
  12: "Designer URL",
  13: "License",
  14: "License URL",
  16: "Typographic family",
  17: "Typographic subfamily",
  19: "Sample text",
};

const WEIGHT_NAMES: Record<number, string> = { 100: "Thin", 200: "Extra Light", 300: "Light", 400: "Regular", 500: "Medium", 600: "Semi Bold", 700: "Bold", 800: "Extra Bold", 900: "Black" };
export const weightName = (w: number) => WEIGHT_NAMES[Math.round(w / 100) * 100] ?? String(w);

const MAX_CODEPOINTS = 70000;

class Reader {
  constructor(private v: DataView) {}
  u8 = (o: number) => this.v.getUint8(o);
  u16 = (o: number) => this.v.getUint16(o);
  i16 = (o: number) => this.v.getInt16(o);
  u32 = (o: number) => this.v.getUint32(o);
  fixed = (o: number) => this.v.getInt32(o) / 65536;
  tag = (o: number) => String.fromCharCode(this.u8(o), this.u8(o + 1), this.u8(o + 2), this.u8(o + 3));
  get length() {
    return this.v.byteLength;
  }
}

const view = (b: Uint8Array) => new Reader(new DataView(b.buffer, b.byteOffset, b.byteLength));

async function inflate(data: Uint8Array): Promise<Uint8Array> {
  const ds = new DecompressionStream("deflate");
  const stream = new Blob([data as BlobPart]).stream().pipeThrough(ds);
  return new Uint8Array(await new Response(stream).arrayBuffer());
}

/** Table tag → bytes, from a plain sfnt (TTF/OTF), the first font of a collection, or a WOFF 1 file. */
async function tablesOf(bytes: Uint8Array): Promise<{ tables: Map<string, Uint8Array>; format: FontInfo["format"] }> {
  if (bytes.length < 12) throw new Error("This file is too small to be a font.");
  const r = view(bytes);
  const sig = r.tag(0);
  const tables = new Map<string, Uint8Array>();
  if (sig === "wOFF") {
    const n = r.u16(12);
    for (let i = 0; i < n; i++) {
      const o = 44 + i * 20;
      const tag = r.tag(o);
      const off = r.u32(o + 4);
      const comp = r.u32(o + 8);
      const orig = r.u32(o + 12);
      if (off + comp > bytes.length) throw new Error("This WOFF file is cut short.");
      const raw = bytes.subarray(off, off + comp);
      tables.set(tag, comp < orig ? await inflate(raw) : raw);
    }
    return { tables, format: "WOFF" };
  }
  let base = 0;
  let format: FontInfo["format"];
  if (sig === "ttcf") {
    base = r.u32(12);
    format = "TrueType Collection";
  } else if (sig === "OTTO") format = "OpenType (CFF)";
  else if (r.u32(0) === 0x00010000 || sig === "true") format = "TrueType";
  else throw new Error("This doesn't look like a font file. Choose a .ttf, .otf, .woff or .woff2 file.");
  const n = r.u16(base + 4);
  for (let i = 0; i < n; i++) {
    const o = base + 12 + i * 16;
    const tag = r.tag(o);
    const off = r.u32(o + 8);
    const len = r.u32(o + 12);
    if (off + len > bytes.length) throw new Error("This font file is cut short or damaged.");
    tables.set(tag, bytes.subarray(off, off + len));
  }
  if (format !== "OpenType (CFF)" && (tables.has("CFF ") || tables.has("CFF2"))) format = "OpenType (CFF)";
  return { tables, format };
}

function readNames(b: Uint8Array): Record<string, string> {
  const r = view(b);
  const count = r.u16(2);
  const strOff = r.u16(4);
  /* Pick, per name ID, the best record: Windows English, then any Windows, Unicode, then Mac. */
  const best = new Map<number, { score: number; text: string }>();
  for (let i = 0; i < count; i++) {
    const o = 6 + i * 12;
    const platform = r.u16(o);
    const lang = r.u16(o + 4);
    const id = r.u16(o + 6);
    const len = r.u16(o + 8);
    const off = strOff + r.u16(o + 10);
    if (!NAME_IDS[id] || off + len > b.length) continue;
    const raw = b.subarray(off, off + len);
    let text: string;
    let score: number;
    if (platform === 3 || platform === 0) {
      text = "";
      for (let k = 0; k + 1 < raw.length; k += 2) text += String.fromCharCode((raw[k] << 8) | raw[k + 1]);
      score = platform === 3 ? (lang === 0x409 ? 4 : 3) : 2;
    } else if (platform === 1) {
      text = Array.from(raw, (c) => String.fromCharCode(c)).join("");
      score = lang === 0 ? 1 : 0;
    } else continue;
    const prev = best.get(id);
    if (!prev || score > prev.score) best.set(id, { score, text: text.trim() });
  }
  const out: Record<string, string> = {};
  for (const [id, { text }] of [...best].sort((a, b) => a[0] - b[0])) if (text) out[NAME_IDS[id]] = text;
  return out;
}

function readCmap(b: Uint8Array): number[] {
  const r = view(b);
  const n = r.u16(2);
  let pick = -1;
  let pickScore = -1;
  for (let i = 0; i < n; i++) {
    const o = 4 + i * 8;
    const p = r.u16(o);
    const e = r.u16(o + 2);
    const off = r.u32(o + 4);
    if (off + 2 > b.length) continue;
    const fmt = r.u16(off);
    const score = fmt === 12 && ((p === 3 && e === 10) || p === 0) ? 3 : fmt === 4 && (p === 3 || p === 0) ? 2 : 0;
    if (score > pickScore) {
      pickScore = score;
      pick = off;
    }
  }
  if (pick < 0 || pickScore === 0) return [];
  const fmt = r.u16(pick);
  const out: number[] = [];
  if (fmt === 12) {
    const groups = r.u32(pick + 12);
    for (let g = 0; g < groups && out.length < MAX_CODEPOINTS; g++) {
      const o = pick + 16 + g * 12;
      const start = r.u32(o);
      const end = Math.min(r.u32(o + 4), 0x10ffff);
      for (let c = start; c <= end && out.length < MAX_CODEPOINTS; c++) out.push(c);
    }
    return out;
  }
  /* Format 4: segments with deltas, or offsets into a glyph array; glyph 0 means "no glyph". */
  const segX2 = r.u16(pick + 6);
  const ends = pick + 14;
  const starts = ends + segX2 + 2;
  const deltas = starts + segX2;
  const ranges = deltas + segX2;
  for (let s = 0; s < segX2 / 2; s++) {
    const end = r.u16(ends + s * 2);
    const start = r.u16(starts + s * 2);
    const delta = r.i16(deltas + s * 2);
    const ro = r.u16(ranges + s * 2);
    for (let c = start; c <= end && c !== 0xffff; c++) {
      let glyph: number;
      if (ro === 0) glyph = (c + delta) & 0xffff;
      else {
        const at = ranges + s * 2 + ro + (c - start) * 2;
        if (at + 2 > b.length) continue;
        glyph = r.u16(at);
        if (glyph) glyph = (glyph + delta) & 0xffff;
      }
      if (glyph) out.push(c);
    }
  }
  return out;
}

function readFeatures(b: Uint8Array | undefined): string[] {
  if (!b || b.length < 10) return [];
  const r = view(b);
  const list = r.u16(6);
  if (!list || list + 2 > b.length) return [];
  const n = r.u16(list);
  const tags = new Set<string>();
  for (let i = 0; i < n && list + 2 + i * 6 + 4 <= b.length; i++) tags.add(r.tag(list + 2 + i * 6));
  return [...tags];
}

const SCRIPTS: [string, number, number][] = [
  ["Latin", 0x41, 0x24f],
  ["Greek", 0x370, 0x3ff],
  ["Cyrillic", 0x400, 0x4ff],
  ["Armenian", 0x530, 0x58f],
  ["Hebrew", 0x590, 0x5ff],
  ["Arabic", 0x600, 0x6ff],
  ["Devanagari", 0x900, 0x97f],
  ["Bengali", 0x980, 0x9ff],
  ["Gujarati", 0xa80, 0xaff],
  ["Tamil", 0xb80, 0xbff],
  ["Thai", 0xe00, 0xe7f],
  ["Georgian", 0x10a0, 0x10ff],
  ["Hangul", 0xac00, 0xd7af],
  ["Japanese kana", 0x3040, 0x30ff],
  ["CJK ideographs", 0x4e00, 0x9fff],
  ["Vietnamese", 0x1ea0, 0x1eff],
  ["Emoji", 0x1f300, 0x1faff],
];

/** Scripts with a meaningful number of characters in the font. */
export function scriptsOf(cps: number[]): string[] {
  return SCRIPTS.filter(([, a, z]) => {
    let n = 0;
    for (const c of cps) if (c >= a && c <= z && ++n >= 10) return true;
    return false;
  }).map(([name]) => name);
}

function embeddingText(fsType: number): string {
  if (fsType & 0x0002) return "Restricted: may not be embedded";
  if (fsType & 0x0004) return "Preview and print only";
  if (fsType & 0x0008) return "Editable embedding allowed";
  return "Installable: no embedding restrictions";
}

/** Read a font file's metadata. Throws a readable error for files that aren't fonts. */
export async function readFont(bytes: Uint8Array): Promise<FontInfo> {
  if (bytes.length >= 4 && String.fromCharCode(bytes[0], bytes[1], bytes[2], bytes[3]) === "wOF2") {
    return {
      format: "WOFF 2",
      names: {},
      family: "",
      style: "",
      axes: [],
      features: [],
      codepoints: [],
      codepointCount: 0,
      scripts: [],
      color: false,
      tables: [],
      limited: "WOFF 2 files are compressed with Brotli, which browsers can't unpack for us, so only the preview is available. Open the .ttf or .otf version to see the font's details.",
    };
  }
  const { tables, format } = await tablesOf(bytes);
  const names = tables.has("name") ? readNames(tables.get("name")!) : {};
  const info: FontInfo = {
    format,
    names,
    family: names["Typographic family"] ?? names.Family ?? "",
    style: names["Typographic subfamily"] ?? names.Subfamily ?? "",
    axes: [],
    features: [...new Set([...readFeatures(tables.get("GSUB")), ...readFeatures(tables.get("GPOS"))])].sort(),
    codepoints: [],
    codepointCount: 0,
    scripts: [],
    color: ["COLR", "SVG ", "sbix", "CBDT"].some((t) => tables.has(t)),
    tables: [...tables.keys()].sort(),
  };
  const os2 = tables.get("OS/2");
  if (os2 && os2.length >= 78) {
    const r = view(os2);
    info.weight = r.u16(4);
    info.width = r.u16(6);
    info.embedding = embeddingText(r.u16(8));
    info.vendor = r.tag(58).replace(/[\0 ]+$/, "");
    info.italic = (r.u16(62) & 1) === 1;
    info.ascender = r.i16(68);
    info.descender = r.i16(70);
    info.lineGap = r.i16(72);
    if (r.u16(0) >= 2 && os2.length >= 90) {
      info.xHeight = r.i16(86);
      info.capHeight = r.i16(88);
    }
  }
  const head = tables.get("head");
  if (head && head.length >= 20) info.unitsPerEm = view(head).u16(18);
  const maxp = tables.get("maxp");
  if (maxp && maxp.length >= 6) info.glyphs = view(maxp).u16(4);
  const fvar = tables.get("fvar");
  if (fvar && fvar.length >= 16) {
    const r = view(fvar);
    const off = r.u16(4);
    const count = r.u16(8);
    const size = r.u16(10);
    for (let i = 0; i < count; i++) {
      const o = off + i * size;
      if (o + 20 > fvar.length) break;
      const tag = r.tag(o);
      const nameId = r.u16(o + 18);
      info.axes.push({ tag, name: AXIS_NAMES[tag] ?? (tables.has("name") ? readNameId(tables.get("name")!, nameId) : "") ?? tag, min: r.fixed(o + 4), def: r.fixed(o + 8), max: r.fixed(o + 12) });
    }
  }
  const cmap = tables.get("cmap");
  if (cmap) {
    info.codepoints = readCmap(cmap);
    info.codepointCount = info.codepoints.length;
    info.scripts = scriptsOf(info.codepoints);
  }
  return info;
}

const AXIS_NAMES: Record<string, string> = { wght: "Weight", wdth: "Width", ital: "Italic", slnt: "Slant", opsz: "Optical size", GRAD: "Grade" };

function readNameId(b: Uint8Array, id: number): string {
  const r = view(b);
  const count = r.u16(2);
  const strOff = r.u16(4);
  for (let i = 0; i < count; i++) {
    const o = 6 + i * 12;
    if (r.u16(o + 6) !== id || r.u16(o) !== 3) continue;
    const len = r.u16(o + 8);
    const off = strOff + r.u16(o + 10);
    let t = "";
    for (let k = off; k + 1 < off + len && k + 1 < b.length; k += 2) t += String.fromCharCode((b[k] << 8) | b[k + 1]);
    return t;
  }
  return "";
}

/** Short descriptions of common OpenType feature tags. */
export const FEATURE_NAMES: Record<string, string> = {
  liga: "Standard ligatures",
  dlig: "Discretionary ligatures",
  calt: "Contextual alternates",
  kern: "Kerning",
  smcp: "Small capitals",
  c2sc: "Capitals to small capitals",
  onum: "Old-style figures",
  lnum: "Lining figures",
  tnum: "Tabular figures",
  pnum: "Proportional figures",
  frac: "Fractions",
  sups: "Superscript",
  subs: "Subscript",
  ss01: "Stylistic set 1",
  ss02: "Stylistic set 2",
  ss03: "Stylistic set 3",
  salt: "Stylistic alternates",
  swsh: "Swashes",
  zero: "Slashed zero",
  case: "Case-sensitive forms",
  ordn: "Ordinals",
  mark: "Mark positioning",
  mkmk: "Mark-to-mark positioning",
  locl: "Localized forms",
  ccmp: "Glyph composition",
  cv01: "Character variant 1",
};

/* ---------------- font pairings ---------------- */

export interface FontPairing {
  id: string;
  heading: string;
  body: string;
  headingWeight: number;
  /** Fallback stacks: what shows if the font doesn't load. */
  headingStack: string;
  bodyStack: string;
  mood: string;
  why: string;
}

const SANS = 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';
const SERIF = 'Georgia, "Times New Roman", serif';
const MONO = 'ui-monospace, "SF Mono", Menlo, Consolas, monospace';

export const PAIRINGS: FontPairing[] = [
  { id: "playfair-inter", heading: "Playfair Display", body: "Inter", headingWeight: 700, headingStack: SERIF, bodyStack: SANS, mood: "Editorial", why: "A high-contrast display serif for headlines over a plain, very readable sans for text." },
  { id: "fraunces-inter", heading: "Fraunces", body: "Inter", headingWeight: 600, headingStack: SERIF, bodyStack: SANS, mood: "Warm, modern", why: "Fraunces has soft, slightly quirky serifs that give character; Inter keeps the text neutral." },
  { id: "dmserif-dmsans", heading: "DM Serif Display", body: "DM Sans", headingWeight: 400, headingStack: SERIF, bodyStack: SANS, mood: "Elegant", why: "Made as a family, so proportions and x-heights match closely." },
  { id: "spacegrotesk-inter", heading: "Space Grotesk", body: "Inter", headingWeight: 700, headingStack: SANS, bodyStack: SANS, mood: "Tech, startup", why: "Space Grotesk's odd details stand out in headings while Inter carries long text." },
  { id: "montserrat-merriweather", heading: "Montserrat", body: "Merriweather", headingWeight: 700, headingStack: SANS, bodyStack: SERIF, mood: "Classic web", why: "Geometric sans headings with a sturdy serif built for reading on screens." },
  { id: "poppins-lora", heading: "Poppins", body: "Lora", headingWeight: 600, headingStack: SANS, bodyStack: SERIF, mood: "Friendly", why: "Round geometric headings with a calligraphic serif for a warm, approachable blog." },
  { id: "worksans-sourceserif", heading: "Work Sans", body: "Source Serif 4", headingWeight: 600, headingStack: SANS, bodyStack: SERIF, mood: "Documentation", why: "A plain grotesque over a serif designed for long reading, with optical sizes." },
  { id: "oswald-opensans", heading: "Oswald", body: "Open Sans", headingWeight: 600, headingStack: SANS, bodyStack: SANS, mood: "Bold, condensed", why: "Tall condensed headings save space in banners and cards; Open Sans is easy to read small." },
  { id: "librebaskerville-sourcesans", heading: "Libre Baskerville", body: "Source Sans 3", headingWeight: 700, headingStack: SERIF, bodyStack: SANS, mood: "Traditional", why: "A bookish Baskerville for authority, with a clean humanist sans for interface text." },
  { id: "cormorant-montserrat", heading: "Cormorant Garamond", body: "Montserrat", headingWeight: 600, headingStack: SERIF, bodyStack: SANS, mood: "Luxury", why: "Delicate Garamond headlines contrast with a wide geometric sans: common for fashion and hotels." },
  { id: "archivo-inter", heading: "Archivo Black", body: "Inter", headingWeight: 400, headingStack: SANS, bodyStack: SANS, mood: "Punchy", why: "A heavy grotesque for loud headlines, with Inter keeping the rest calm." },
  { id: "bricolage-instrument", heading: "Bricolage Grotesque", body: "Instrument Sans", headingWeight: 700, headingStack: SANS, bodyStack: SANS, mood: "Playful, current", why: "Bricolage's quirky shapes give headings personality; Instrument Sans is crisp and narrow." },
  { id: "manrope-manrope", heading: "Manrope", body: "Manrope", headingWeight: 800, headingStack: SANS, bodyStack: SANS, mood: "Single family", why: "One font, two weights: the simplest pairing, and it always looks consistent." },
  { id: "ibmplexsans-mono", heading: "IBM Plex Sans", body: "IBM Plex Mono", headingWeight: 600, headingStack: SANS, bodyStack: MONO, mood: "Developer", why: "Matching sans and mono from one family, for docs and tools with lots of code." },
  { id: "jetbrains-inter", heading: "Inter", body: "JetBrains Mono", headingWeight: 700, headingStack: SANS, bodyStack: MONO, mood: "Code-first", why: "Inter for headings and interface, JetBrains Mono for code with clear 0/O and 1/l." },
  { id: "abril-poppins", heading: "Abril Fatface", body: "Poppins", headingWeight: 400, headingStack: SERIF, bodyStack: SANS, mood: "Magazine", why: "A heavy didone for striking headlines with a geometric sans that stays readable." },
  { id: "syne-inter", heading: "Syne", body: "Inter", headingWeight: 700, headingStack: SANS, bodyStack: SANS, mood: "Art, studio", why: "Syne's wide, unusual letters work as a statement font; keep it to short headings." },
  { id: "crimson-lato", heading: "Lato", body: "Crimson Pro", headingWeight: 700, headingStack: SANS, bodyStack: SERIF, mood: "Publishing", why: "A humanist sans for headings over a Garamond-style serif made for books and long articles." },
  { id: "nunito-nunitosans", heading: "Nunito", body: "Nunito Sans", headingWeight: 800, headingStack: SANS, bodyStack: SANS, mood: "Soft, kids, health", why: "Rounded headings with the square-ended sibling for text: soft but still legible." },
  { id: "outfit-inter", heading: "Outfit", body: "Inter", headingWeight: 600, headingStack: SANS, bodyStack: SANS, mood: "Clean SaaS", why: "A geometric sans with personality in headings, Inter's tall x-height for small UI text." },
];

const familyParam = (name: string, weights: number[]) => `family=${encodeURIComponent(name).replace(/%20/g, "+")}:wght@${[...new Set(weights)].sort((a, b) => a - b).join(";")}`;

/** Only letters, digits and spaces: font family names as Google Fonts spells them. */
export const cleanFamily = (s: string) => s.replace(/[^A-Za-z0-9 ]/g, "").replace(/\s+/g, " ").trim().slice(0, 60);

/** The Google Fonts stylesheet URL for a heading and body font. */
export function googleFontsUrl(heading: string, headingWeight: number, body: string): string {
  const h = cleanFamily(heading);
  const b = cleanFamily(body);
  /* Body weights 400 and 700 exist in every family listed; asking for a missing weight makes Google reject the whole request. */
  const fams = h === b ? [familyParam(h, [400, 700, headingWeight])] : [familyParam(h, [headingWeight]), familyParam(b, [400, 700])];
  return `https://fonts.googleapis.com/css2?${fams.join("&")}&display=swap`;
}
