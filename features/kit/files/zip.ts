/**
 * Read a ZIP file's central directory (names, sizes, dates) without decompressing anything.
 * Supports ZIP64 and UTF-8 names; other names are read as code page 437, as ZIP tools do.
 */

export interface ZipEntry {
  name: string;
  size: number;
  compressedSize: number;
  /** 0 = stored, 8 = deflate; anything else can't be extracted here. */
  method: number;
  modified: Date | null;
  encrypted: boolean;
  dir: boolean;
  /** Offset of the local header. */
  offset: number;
  comment: string;
}

export interface ZipListing {
  entries: ZipEntry[];
  comment: string;
  zip64: boolean;
}

const CP437 =
  "ÇüéâäàåçêëèïîìÄÅÉæÆôöòûùÿÖÜ¢£¥₧ƒáíóúñÑªº¿⌐¬½¼¡«»░▒▓│┤╡╢╖╕╣║╗╝╜╛┐└┴┬├─┼╞╟╚╔╩╦╠═╬╧╨╤╥╙╘╒╓╫╪┘┌█▄▌▐▀αßΓπΣσµτΦΘΩδ∞φε∩≡±≥≤⌠⌡÷≈°∙·√ⁿ²■ ";

function decodeName(bytes: Uint8Array, utf8: boolean): string {
  if (utf8) return new TextDecoder("utf-8").decode(bytes);
  let ascii = true;
  for (const b of bytes) if (b > 0x7e) ascii = false;
  if (ascii) return String.fromCharCode(...bytes);
  // Many tools write UTF-8 without setting the flag; prefer it when it decodes cleanly.
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  } catch {
    return Array.from(bytes, (b) => (b < 0x80 ? String.fromCharCode(b) : CP437[b - 0x80])).join("");
  }
}

/** MS-DOS date and time → Date (local time, as ZIP stores it). */
export function dosDate(date: number, time: number): Date | null {
  const y = 1980 + (date >> 9);
  const m = (date >> 5) & 15;
  const d = date & 31;
  if (!m || !d) return null;
  return new Date(y, m - 1, d, time >> 11, (time >> 5) & 63, (time & 31) * 2);
}

export class ZipError extends Error {}

export function listZip(buf: Uint8Array): ZipListing {
  const v = new DataView(buf.buffer, buf.byteOffset, buf.byteLength);
  const n = buf.length;
  if (n < 22) throw new ZipError("This file is too small to be a ZIP archive.");
  // End of central directory: last 22 bytes plus up to 64 KB of comment.
  let eocd = -1;
  for (let i = n - 22; i >= Math.max(0, n - 22 - 65535); i--) {
    if (v.getUint32(i, true) === 0x06054b50) {
      eocd = i;
      break;
    }
  }
  if (eocd < 0) {
    if (v.getUint32(0, true) === 0x04034b50) throw new ZipError("This ZIP is incomplete: its file list at the end is missing. The download may have been cut short.");
    throw new ZipError("This isn't a ZIP archive. ZIP files start with the letters PK.");
  }
  let count = v.getUint16(eocd + 10, true);
  let cdSize = v.getUint32(eocd + 12, true);
  let cdOffset = v.getUint32(eocd + 16, true);
  const commentLen = v.getUint16(eocd + 20, true);
  const comment = decodeName(buf.subarray(eocd + 22, eocd + 22 + commentLen), false);
  let zip64 = false;
  if (count === 0xffff || cdOffset === 0xffffffff || cdSize === 0xffffffff) {
    const loc = eocd - 20;
    if (loc >= 0 && v.getUint32(loc, true) === 0x07064b50) {
      const rec = Number(v.getBigUint64(loc + 8, true));
      if (v.getUint32(rec, true) === 0x06064b50) {
        zip64 = true;
        count = Number(v.getBigUint64(rec + 32, true));
        cdSize = Number(v.getBigUint64(rec + 40, true));
        cdOffset = Number(v.getBigUint64(rec + 48, true));
      }
    }
  }
  if (cdOffset + cdSize > n) throw new ZipError("This ZIP's file list points past the end of the file. It may be part of a split archive (.z01, .z02…) or damaged.");

  const entries: ZipEntry[] = [];
  let p = cdOffset;
  for (let i = 0; i < count; i++) {
    if (p + 46 > n || v.getUint32(p, true) !== 0x02014b50) throw new ZipError("This ZIP's file list is damaged.");
    const flags = v.getUint16(p + 8, true);
    const method = v.getUint16(p + 10, true);
    const time = v.getUint16(p + 12, true);
    const date = v.getUint16(p + 14, true);
    let compressedSize = v.getUint32(p + 20, true);
    let size = v.getUint32(p + 24, true);
    const nameLen = v.getUint16(p + 28, true);
    const extraLen = v.getUint16(p + 30, true);
    const cmtLen = v.getUint16(p + 32, true);
    let offset = v.getUint32(p + 42, true);
    const name = decodeName(buf.subarray(p + 46, p + 46 + nameLen), (flags & 0x800) !== 0);
    // ZIP64 extra field: the values that were 0xFFFFFFFF, in this order.
    let e = p + 46 + nameLen;
    const end = e + extraLen;
    while (e + 4 <= end) {
      const id = v.getUint16(e, true);
      const len = v.getUint16(e + 2, true);
      if (id === 0x0001) {
        let q = e + 4;
        if (size === 0xffffffff) (size = Number(v.getBigUint64(q, true))), (q += 8);
        if (compressedSize === 0xffffffff) (compressedSize = Number(v.getBigUint64(q, true))), (q += 8);
        if (offset === 0xffffffff) offset = Number(v.getBigUint64(q, true));
        zip64 = true;
      }
      e += 4 + len;
    }
    const entryComment = decodeName(buf.subarray(end, end + cmtLen), (flags & 0x800) !== 0);
    entries.push({
      name,
      size,
      compressedSize,
      method,
      modified: dosDate(date, time),
      encrypted: (flags & 1) !== 0,
      dir: name.endsWith("/"),
      offset,
      comment: entryComment,
    });
    p = end + cmtLen;
  }
  return { entries, comment, zip64 };
}

export const METHODS: Record<number, string> = { 0: "Stored", 8: "Deflate", 9: "Deflate64", 12: "BZIP2", 14: "LZMA", 93: "Zstandard", 95: "XZ", 99: "AES" };

/** Paths that would write outside the target folder (zip-slip) or are absolute. */
export function unsafePath(name: string): boolean {
  return name.startsWith("/") || /^[a-z]:/i.test(name) || name.split(/[\\/]/).includes("..");
}

/** Clean a path for writing to disk: forward slashes, no empty or dot segments, no Windows-reserved characters. */
export function safePath(name: string): string {
  return name
    .replace(/\\/g, "/")
    .split("/")
    .filter((s) => s && s !== "." && s !== "..")
    .map((s) => s.replace(/[<>:"|?*\u0000-\u001f]/g, "_"))
    .join("/");
}

/** Compression saving as a whole percentage (0 when the entry is empty or larger). */
export const saving = (size: number, compressed: number) => (size > 0 ? Math.max(0, Math.round((1 - compressed / size) * 100)) : 0);
