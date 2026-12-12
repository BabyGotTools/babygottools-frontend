/** Byte helpers for the hex viewer and file compare: formatting, search, data inspector, differences. */

export const hex2 = (b: number) => b.toString(16).padStart(2, "0");

/** Printable ASCII, or a dot. */
export const asciiChar = (b: number) => (b >= 0x20 && b < 0x7f ? String.fromCharCode(b) : ".");

export function offsetLabel(n: number, width = 8) {
  return n.toString(16).toUpperCase().padStart(width, "0");
}

/** "0x1F", "1f", "31" → a byte offset. Hex needs 0x or a letter a–f; plain digits are decimal. */
export function parseOffset(s: string): number | null {
  const t = s.trim().replace(/[_\s]/g, "");
  if (!t) return null;
  if (/^0x[0-9a-f]+$/i.test(t)) return parseInt(t.slice(2), 16);
  if (/^[0-9]+$/.test(t)) return parseInt(t, 10);
  if (/^[0-9a-f]+h?$/i.test(t)) return parseInt(t.replace(/h$/i, ""), 16);
  return null;
}

/** "89 50 4E 47", "89504e47" or "0x89 0x50" → bytes. Returns null when it isn't whole hex bytes. */
export function parseHexBytes(s: string): Uint8Array | null {
  const t = s.replace(/0x/gi, "").replace(/[\s,:-]/g, "");
  if (!t || t.length % 2 || /[^0-9a-f]/i.test(t)) return null;
  return Uint8Array.from(t.match(/../g)!, (h) => parseInt(h, 16));
}

/** Next index of `needle` at or after `from` (wrapping round to the start), or -1. */
export function findBytes(hay: Uint8Array, needle: Uint8Array, from = 0, ignoreCase = false): number {
  const n = needle.length;
  if (!n || n > hay.length) return -1;
  const lower = (b: number) => (ignoreCase && b >= 0x41 && b <= 0x5a ? b | 0x20 : b);
  const nd = Array.from(needle, lower);
  const first = nd[0];
  const scan = (start: number, end: number) => {
    outer: for (let i = start; i <= end - n; i++) {
      if (lower(hay[i]) !== first) continue;
      for (let j = 1; j < n; j++) if (lower(hay[i + j]) !== nd[j]) continue outer;
      return i;
    }
    return -1;
  };
  const hit = scan(Math.max(0, from), hay.length);
  return hit >= 0 ? hit : scan(0, Math.min(hay.length, from + n - 1));
}

export interface InspectorRow {
  label: string;
  value: string;
}

/** Values the bytes at `offset` would have as common types. */
export function inspect(buf: Uint8Array, offset: number, littleEndian: boolean): InspectorRow[] {
  const v = new DataView(buf.buffer, buf.byteOffset, buf.byteLength);
  const left = buf.length - offset;
  const rows: InspectorRow[] = [];
  const add = (label: string, size: number, read: () => string) => rows.push({ label, value: left >= size ? read() : "—" });
  add("Binary", 1, () => buf[offset].toString(2).padStart(8, "0"));
  add("Int8", 1, () => String(v.getInt8(offset)));
  add("UInt8", 1, () => String(v.getUint8(offset)));
  add("Int16", 2, () => String(v.getInt16(offset, littleEndian)));
  add("UInt16", 2, () => String(v.getUint16(offset, littleEndian)));
  add("Int32", 4, () => String(v.getInt32(offset, littleEndian)));
  add("UInt32", 4, () => String(v.getUint32(offset, littleEndian)));
  add("Int64", 8, () => String(v.getBigInt64(offset, littleEndian)));
  add("UInt64", 8, () => String(v.getBigUint64(offset, littleEndian)));
  add("Float32", 4, () => String(v.getFloat32(offset, littleEndian)));
  add("Float64", 8, () => String(v.getFloat64(offset, littleEndian)));
  add("UTF-8 character", 1, () => {
    const b = buf[offset];
    const len = b < 0x80 ? 1 : b >= 0xf0 ? 4 : b >= 0xe0 ? 3 : b >= 0xc0 ? 2 : 0;
    if (!len || left < len) return "(not the start of a character)";
    try {
      const ch = new TextDecoder("utf-8", { fatal: true }).decode(buf.subarray(offset, offset + len));
      return `${JSON.stringify(ch)} U+${ch.codePointAt(0)!.toString(16).toUpperCase().padStart(4, "0")}`;
    } catch {
      return "(invalid UTF-8)";
    }
  });
  add("Unix time (32-bit)", 4, () => {
    const s = v.getUint32(offset, littleEndian);
    return s > 0 && s < 4102444800 ? new Date(s * 1000).toISOString().replace(".000Z", "Z") : "—";
  });
  return rows;
}

export interface Difference {
  identical: boolean;
  /** First offset where the bytes differ (or where the shorter file ends), -1 when identical. */
  first: number;
  /** Bytes that differ within the common length. */
  differing: number;
  /** Ranges of differing bytes within the common length, merged when within 8 bytes, capped at `maxRanges`. */
  ranges: [number, number][];
  sizeA: number;
  sizeB: number;
}

export function compareBytes(a: Uint8Array, b: Uint8Array, maxRanges = 200): Difference {
  const common = Math.min(a.length, b.length);
  let first = -1;
  let differing = 0;
  const ranges: [number, number][] = [];
  for (let i = 0; i < common; i++) {
    if (a[i] === b[i]) continue;
    differing++;
    if (first < 0) first = i;
    const last = ranges[ranges.length - 1];
    if (last && i - last[1] <= 8) last[1] = i;
    else if (ranges.length < maxRanges) ranges.push([i, i]);
  }
  if (first < 0 && a.length !== b.length) first = common;
  return { identical: first < 0, first, differing, ranges, sizeA: a.length, sizeB: b.length };
}

/** Rows of 16 bytes around an offset, for showing context. */
export function contextRows(at: number, size: number, rows = 4): number[] {
  const startRow = Math.max(0, Math.floor(at / 16) - Math.floor(rows / 2));
  const out: number[] = [];
  for (let r = startRow; r < startRow + rows && r * 16 < size; r++) out.push(r * 16);
  return out;
}
