/**
 * Shrinks a TrueType font for embedding by emptying the outlines of every glyph that isn't
 * used, while keeping glyph ids, cmap and metrics exactly as they were.
 *
 * Why not pdf-lib's `subset: true`? Its fontkit subsetter corrupts the outlines of some fonts
 * (with Arimo most letters render blank, although copying the text still works). Keeping the
 * glyph ids means nothing is renumbered, so there is nothing to get wrong: the PDF embeds this
 * smaller font as a normal full font.
 */

const tag = (dv: DataView, o: number) => String.fromCharCode(dv.getUint8(o), dv.getUint8(o + 1), dv.getUint8(o + 2), dv.getUint8(o + 3));

/**
 * Tables nothing reads once the text is laid out: device metrics, signatures, and glyph
 * positioning (pdf-lib draws with advance widths only). GSUB stays: it picks ligature glyphs.
 */
const DROP = new Set(["DSIG", "hdmx", "LTSH", "VDMX", "PCLT", "gasp", "GPOS", "kern", "STAT"]);

function checksum(bytes: Uint8Array): number {
  const padded = new Uint8Array((bytes.length + 3) & ~3);
  padded.set(bytes);
  const dv = new DataView(padded.buffer);
  let sum = 0;
  for (let i = 0; i < padded.length; i += 4) sum = (sum + dv.getUint32(i)) >>> 0;
  return sum;
}

/** Glyph ids a composite glyph refers to. */
function components(glyf: Uint8Array, start: number, end: number): number[] {
  if (end - start < 10) return [];
  const dv = new DataView(glyf.buffer, glyf.byteOffset + start, end - start);
  if (dv.getInt16(0) >= 0) return []; // simple glyph
  const out: number[] = [];
  let p = 10;
  for (;;) {
    const flags = dv.getUint16(p);
    out.push(dv.getUint16(p + 2));
    p += 4 + (flags & 0x0001 ? 4 : 2); // ARG_1_AND_2_ARE_WORDS
    if (flags & 0x0008) p += 2; // WE_HAVE_A_SCALE
    else if (flags & 0x0040) p += 4; // X_AND_Y_SCALE
    else if (flags & 0x0080) p += 8; // TWO_BY_TWO
    if (!(flags & 0x0020)) break; // MORE_COMPONENTS
  }
  return out;
}

/**
 * Returns a copy of `font` where only the glyphs in `keep` (plus .notdef and the components of
 * composite glyphs) still have outlines. Fonts without a glyf table (CFF) are returned unchanged.
 */
export function pruneFont(font: Uint8Array, keep: Iterable<number>): Uint8Array {
  const dv = new DataView(font.buffer, font.byteOffset, font.byteLength);
  const numTables = dv.getUint16(4);
  const tables = new Map<string, { offset: number; length: number }>();
  for (let i = 0; i < numTables; i++) {
    const r = 12 + i * 16;
    tables.set(tag(dv, r), { offset: dv.getUint32(r + 8), length: dv.getUint32(r + 12) });
  }
  const head = tables.get("head");
  const loca = tables.get("loca");
  const glyfT = tables.get("glyf");
  const maxp = tables.get("maxp");
  if (!head || !loca || !glyfT || !maxp) return font;

  const longLoca = dv.getInt16(head.offset + 50) === 1;
  const numGlyphs = dv.getUint16(maxp.offset + 4);
  const off = (g: number) => (longLoca ? dv.getUint32(loca.offset + g * 4) : dv.getUint16(loca.offset + g * 2) * 2);
  const glyf = font.subarray(glyfT.offset, glyfT.offset + glyfT.length);

  const wanted = new Set<number>([0]);
  const queue = [...keep].filter((g) => g >= 0 && g < numGlyphs);
  while (queue.length) {
    const g = queue.pop()!;
    if (wanted.has(g) && g !== 0) continue;
    wanted.add(g);
    for (const c of components(glyf, off(g), off(g + 1))) if (!wanted.has(c) && c < numGlyphs) queue.push(c);
  }

  // New glyf: kept glyphs copied (4-byte aligned), all others empty.
  const pieces: Uint8Array[] = [];
  const newOff: number[] = [];
  let size = 0;
  for (let g = 0; g < numGlyphs; g++) {
    newOff.push(size);
    if (!wanted.has(g)) continue;
    const data = glyf.subarray(off(g), off(g + 1));
    pieces.push(data);
    size += data.length;
    const pad = (4 - (data.length % 4)) % 4;
    if (pad) {
      pieces.push(new Uint8Array(pad));
      size += pad;
    }
  }
  newOff.push(size);
  const newGlyf = new Uint8Array(size);
  let p = 0;
  for (const piece of pieces) {
    newGlyf.set(piece, p);
    p += piece.length;
  }
  // Short offsets (half the size) whenever the outlines fit in 128 KB; every offset is even.
  const shortLoca = size < 0x20000;
  const newLoca = new Uint8Array((numGlyphs + 1) * (shortLoca ? 2 : 4));
  const ldv = new DataView(newLoca.buffer);
  newOff.forEach((o, i) => (shortLoca ? ldv.setUint16(i * 2, o / 2) : ldv.setUint32(i * 4, o)));

  // Rebuild the file: same tables, new glyf/loca, head updated.
  const out = new Map<string, Uint8Array>();
  for (const [t, { offset, length }] of tables) {
    if (DROP.has(t)) continue;
    if (t === "glyf") out.set(t, newGlyf);
    else if (t === "loca") out.set(t, newLoca);
    else if (t === "post" && length >= 32) {
      // Version 3 keeps the metrics header and drops the per-glyph names.
      const post = font.slice(offset, offset + 32);
      new DataView(post.buffer).setUint32(0, 0x00030000);
      out.set(t, post);
    } else out.set(t, font.slice(offset, offset + length));
  }
  const newHead = out.get("head")!;
  const hdv = new DataView(newHead.buffer, newHead.byteOffset, newHead.byteLength);
  hdv.setInt16(50, shortLoca ? 0 : 1); // indexToLocFormat
  hdv.setUint32(8, 0); // checkSumAdjustment, recomputed below

  const tags = [...out.keys()].sort();
  const n = tags.length;
  let entrySelector = 0;
  while (1 << (entrySelector + 1) <= n) entrySelector++;
  const searchRange = (1 << entrySelector) * 16;
  const headerLen = 12 + n * 16;
  let total = headerLen;
  for (const t of tags) total += (out.get(t)!.length + 3) & ~3;
  const file = new Uint8Array(total);
  const fdv = new DataView(file.buffer);
  fdv.setUint32(0, dv.getUint32(0));
  fdv.setUint16(4, n);
  fdv.setUint16(6, searchRange);
  fdv.setUint16(8, entrySelector);
  fdv.setUint16(10, n * 16 - searchRange);
  let pos = headerLen;
  let headPos = 0;
  tags.forEach((t, i) => {
    const data = out.get(t)!;
    const r = 12 + i * 16;
    for (let k = 0; k < 4; k++) fdv.setUint8(r + k, t.charCodeAt(k));
    fdv.setUint32(r + 4, checksum(data));
    fdv.setUint32(r + 8, pos);
    fdv.setUint32(r + 12, data.length);
    file.set(data, pos);
    if (t === "head") headPos = pos;
    pos += (data.length + 3) & ~3;
  });
  fdv.setUint32(headPos + 8, (0xb1b0afba - checksum(file)) >>> 0);
  return file;
}
