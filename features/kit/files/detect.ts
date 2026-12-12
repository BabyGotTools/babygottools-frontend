/**
 * Identify a file from its first bytes ("magic numbers"), not its name.
 * Pass at least the first 4 KB; ZIP-based formats (DOCX, XLSX, EPUB, APK…) are told apart by the
 * names of their first entries, so give the whole file when you have it.
 */

export type Category = "image" | "video" | "audio" | "document" | "archive" | "code" | "executable" | "font" | "data" | "text" | "unknown";

export interface Detected {
  label: string;
  mime: string;
  /** Usual extensions, without the dot. */
  ext: string[];
  category: Category;
  /** Extra facts read from the header (dimensions, version…). */
  details?: string;
}

const ascii = (b: Uint8Array, start: number, len: number) => String.fromCharCode(...b.subarray(start, start + len));
const at = (b: Uint8Array, offset: number, sig: number[]) => b.length >= offset + sig.length && sig.every((x, i) => b[offset + i] === x);

const u16be = (b: Uint8Array, o: number) => (b[o] << 8) | b[o + 1];
const u32be = (b: Uint8Array, o: number) => ((b[o] << 24) >>> 0) + (b[o + 1] << 16) + (b[o + 2] << 8) + b[o + 3];
const u16le = (b: Uint8Array, o: number) => b[o] | (b[o + 1] << 8);
const u32le = (b: Uint8Array, o: number) => (b[o] | (b[o + 1] << 8) | (b[o + 2] << 16)) + ((b[o + 3] << 24) >>> 0);

function d(label: string, mime: string, ext: string[], category: Category, details?: string): Detected {
  return { label, mime, ext, category, details };
}

function jpegSize(b: Uint8Array): string | undefined {
  let p = 2;
  while (p + 9 < b.length) {
    if (b[p] !== 0xff) return undefined;
    const m = b[p + 1];
    const len = u16be(b, p + 2);
    if (m >= 0xc0 && m <= 0xcf && m !== 0xc4 && m !== 0xc8 && m !== 0xcc) return `${u16be(b, p + 7)} × ${u16be(b, p + 5)} px`;
    p += 2 + len;
  }
  return undefined;
}

/** ISO base media (MP4, MOV, HEIC, AVIF…) by the major brand in the ftyp box. */
function ftyp(b: Uint8Array): Detected {
  const brand = ascii(b, 8, 4);
  const brands = [brand, ...Array.from({ length: Math.max(0, Math.min(8, (u32be(b, 0) - 16) / 4)) }, (_, i) => ascii(b, 16 + i * 4, 4))];
  const has = (x: string) => brands.includes(x);
  if (has("avif") || has("avis")) return d("AVIF image", "image/avif", ["avif"], "image");
  if (["heic", "heix", "heim", "heis", "mif1", "msf1"].some(has)) return d("HEIC / HEIF image", "image/heic", ["heic", "heif"], "image");
  if (brand === "qt  ") return d("QuickTime movie", "video/quicktime", ["mov"], "video");
  if (["M4A ", "M4B ", "M4P "].includes(brand)) return d("MPEG-4 audio", "audio/mp4", ["m4a"], "audio");
  if (brand.startsWith("3g")) return d("3GPP video", "video/3gpp", ["3gp"], "video");
  if (brand === "crx ") return d("Canon RAW (CR3)", "image/x-canon-cr3", ["cr3"], "image");
  return d("MPEG-4 video", "video/mp4", ["mp4", "m4v"], "video", `brand ${brand.trim()}`);
}

/** Names of the first entries in a ZIP, read from local headers. */
function zipNames(b: Uint8Array, max = 40): string[] {
  const names: string[] = [];
  let p = 0;
  while (p + 30 < b.length && names.length < max && u32le(b, p) === 0x04034b50) {
    const flags = u16le(b, p + 6);
    const csize = u32le(b, p + 18);
    const nameLen = u16le(b, p + 26);
    const extra = u16le(b, p + 28);
    names.push(new TextDecoder().decode(b.subarray(p + 30, p + 30 + nameLen)));
    // Sizes come after the data when bit 3 is set; stop rather than guess.
    if (flags & 8) break;
    p += 30 + nameLen + extra + csize;
  }
  return names;
}

function zipKind(b: Uint8Array): Detected {
  const names = zipNames(b);
  const first = names[0] ?? "";
  if (first === "mimetype") {
    const mime = ascii(b, 38, 60).replace(/[^\x20-\x7e].*$/s, "");
    if (mime.startsWith("application/epub")) return d("EPUB e-book", "application/epub+zip", ["epub"], "document");
    if (mime.includes("opendocument.text")) return d("OpenDocument text", mime, ["odt"], "document");
    if (mime.includes("opendocument.spreadsheet")) return d("OpenDocument spreadsheet", mime, ["ods"], "document");
    if (mime.includes("opendocument.presentation")) return d("OpenDocument presentation", mime, ["odp"], "document");
  }
  const any = (prefix: string) => names.some((n) => n.startsWith(prefix));
  if (any("word/")) return d("Word document (DOCX)", "application/vnd.openxmlformats-officedocument.wordprocessingml.document", ["docx"], "document");
  if (any("xl/")) return d("Excel spreadsheet (XLSX)", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", ["xlsx"], "document");
  if (any("ppt/")) return d("PowerPoint presentation (PPTX)", "application/vnd.openxmlformats-officedocument.presentationml.presentation", ["pptx"], "document");
  if (names.includes("AndroidManifest.xml") || any("classes.dex")) return d("Android app (APK)", "application/vnd.android.package-archive", ["apk"], "executable");
  if (any("META-INF/MANIFEST.MF") && names.some((n) => n.endsWith(".class"))) return d("Java archive (JAR)", "application/java-archive", ["jar"], "executable");
  if (names.includes("[Content_Types].xml")) return d("Office Open XML document", "application/zip", ["docx", "xlsx", "pptx"], "document", "Office file; its type is decided by entries further in");
  return d("ZIP archive", "application/zip", ["zip"], "archive", names.length ? `${names.length}${names.length >= 40 ? "+" : ""} entries seen` : undefined);
}

/** Text: BOM, UTF-8 validity and the kind of text (JSON, XML, HTML, SVG, CSV…). */
export function textKind(b: Uint8Array): Detected | null {
  const sample = b.subarray(0, 8192);
  let encoding = "";
  let start = 0;
  if (at(sample, 0, [0xef, 0xbb, 0xbf])) (encoding = "UTF-8 with BOM"), (start = 3);
  else if (at(sample, 0, [0xff, 0xfe])) encoding = "UTF-16 LE";
  else if (at(sample, 0, [0xfe, 0xff])) encoding = "UTF-16 BE";
  let text: string;
  if (encoding.startsWith("UTF-16")) {
    text = new TextDecoder(encoding === "UTF-16 LE" ? "utf-16le" : "utf-16be").decode(sample.subarray(2));
  } else {
    let control = 0;
    for (const c of sample.subarray(start)) if (c === 0 || (c < 9 && c !== 0) || (c > 13 && c < 32 && c !== 27)) control++;
    if (control > sample.length * 0.01 + 1) return null;
    // Allow a sequence cut at the end of the sample.
    try {
      text = new TextDecoder("utf-8", { fatal: true }).decode(sample.subarray(start, Math.max(start, sample.length - (sample.length === 8192 ? 3 : 0))));
      if (!encoding) encoding = /[^\x00-\x7f]/.test(text) ? "UTF-8" : "ASCII";
    } catch {
      text = new TextDecoder("windows-1252").decode(sample.subarray(start));
      encoding = "Windows-1252 / Latin-1 (not valid UTF-8)";
    }
  }
  const t = text.trimStart();
  const lines = /\r\n/.test(text) ? "Windows (CRLF)" : /\r/.test(text) ? "old Mac (CR)" : "Unix (LF)";
  const info = `${encoding}, ${lines} line endings`;
  if (/^<svg[\s>]/i.test(t) || (/^<\?xml/i.test(t) && /<svg[\s>]/i.test(t))) return d("SVG image", "image/svg+xml", ["svg"], "image", info);
  if (/^<!doctype html|^<html[\s>]/i.test(t)) return d("HTML document", "text/html", ["html", "htm"], "code", info);
  if (/^<\?xml/i.test(t)) return d("XML document", "application/xml", ["xml"], "data", info);
  if (/^[{[]/.test(t)) {
    try {
      if (b.length <= 8192) JSON.parse(text);
      return d("JSON", "application/json", ["json"], "data", info);
    } catch {
      /* not JSON */
    }
  }
  if (/^#!/.test(t)) return d("Script", "text/x-script", ["sh", "py"], "code", `${t.split("\n")[0].slice(0, 60)}; ${info}`);
  if (/^%!PS/.test(t)) return d("PostScript", "application/postscript", ["ps", "eps"], "document", info);
  if (/^\{\\rtf/.test(t)) return d("Rich Text (RTF)", "application/rtf", ["rtf"], "document", info);
  if (/^BEGIN:VCARD/i.test(t)) return d("Contact card (vCard)", "text/vcard", ["vcf"], "data", info);
  if (/^BEGIN:VCALENDAR/i.test(t)) return d("Calendar (iCalendar)", "text/calendar", ["ics"], "data", info);
  if (/^-----BEGIN [A-Z ]+-----/.test(t)) return d("PEM key or certificate", "application/x-pem-file", ["pem", "crt", "key"], "data", info);
  const firstLines = t.split(/\r?\n/).slice(0, 5).filter(Boolean);
  if (firstLines.length >= 2) {
    for (const sep of [",", ";", "\t"]) {
      const counts = firstLines.map((l) => l.split(sep).length);
      if (counts[0] > 1 && counts.every((c) => c === counts[0])) return d(sep === "\t" ? "Tab-separated values" : "CSV", sep === "\t" ? "text/tab-separated-values" : "text/csv", sep === "\t" ? ["tsv"] : ["csv"], "data", info);
    }
  }
  return d("Plain text", "text/plain", ["txt"], "text", info);
}

export function detectType(b: Uint8Array): Detected {
  if (b.length === 0) return d("Empty file", "application/octet-stream", [], "unknown");
  // Images
  if (at(b, 0, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) return d("PNG image", "image/png", ["png"], "image", b.length >= 24 ? `${u32be(b, 16)} × ${u32be(b, 20)} px` : undefined);
  if (at(b, 0, [0xff, 0xd8, 0xff])) return d("JPEG image", "image/jpeg", ["jpg", "jpeg"], "image", jpegSize(b));
  if (ascii(b, 0, 6) === "GIF87a" || ascii(b, 0, 6) === "GIF89a") return d("GIF image", "image/gif", ["gif"], "image", `${u16le(b, 6)} × ${u16le(b, 8)} px`);
  if (ascii(b, 0, 4) === "RIFF" && ascii(b, 8, 4) === "WEBP") return d("WebP image", "image/webp", ["webp"], "image");
  if (ascii(b, 0, 4) === "RIFF" && ascii(b, 8, 4) === "WAVE") return d("WAV audio", "audio/wav", ["wav"], "audio");
  if (ascii(b, 0, 4) === "RIFF" && ascii(b, 8, 4) === "AVI ") return d("AVI video", "video/x-msvideo", ["avi"], "video");
  if (ascii(b, 4, 4) === "ftyp") return ftyp(b);
  if (ascii(b, 0, 2) === "BM" && b.length > 26 && u32le(b, 2) > 26) return d("BMP image", "image/bmp", ["bmp"], "image", `${u32le(b, 18)} × ${Math.abs(u32le(b, 22) | 0)} px`);
  if (at(b, 0, [0, 0, 1, 0])) return d("Windows icon (ICO)", "image/vnd.microsoft.icon", ["ico"], "image", `${u16le(b, 4)} image${u16le(b, 4) === 1 ? "" : "s"}`);
  if (at(b, 0, [0x49, 0x49, 0x2a, 0]) || at(b, 0, [0x4d, 0x4d, 0, 0x2a])) return d("TIFF image (or camera RAW)", "image/tiff", ["tif", "tiff", "dng", "nef", "arw"], "image");
  if (ascii(b, 0, 4) === "8BPS") return d("Photoshop document", "image/vnd.adobe.photoshop", ["psd"], "image", `${u32be(b, 18)} × ${u32be(b, 14)} px`);
  if (at(b, 0, [0, 0, 0, 0x0c, 0x6a, 0x58, 0x4c, 0x20])) return d("JPEG XL image", "image/jxl", ["jxl"], "image");
  if (at(b, 0, [0xff, 0x0a])) return d("JPEG XL image", "image/jxl", ["jxl"], "image");
  // Documents
  if (ascii(b, 0, 5) === "%PDF-") return d("PDF document", "application/pdf", ["pdf"], "document", `version ${ascii(b, 5, 3)}`);
  if (at(b, 0, [0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1])) return d("Microsoft Office 97–2003 file", "application/x-ole-storage", ["doc", "xls", "ppt", "msg"], "document", "Older Office format (also used by Outlook .msg)");
  // Archives
  if (at(b, 0, [0x50, 0x4b, 0x03, 0x04])) return zipKind(b);
  if (at(b, 0, [0x50, 0x4b, 0x05, 0x06])) return d("ZIP archive (empty)", "application/zip", ["zip"], "archive");
  if (at(b, 0, [0x1f, 0x8b])) return d("GZIP archive", "application/gzip", ["gz", "tgz"], "archive");
  if (at(b, 0, [0x37, 0x7a, 0xbc, 0xaf, 0x27, 0x1c])) return d("7-Zip archive", "application/x-7z-compressed", ["7z"], "archive");
  if (ascii(b, 0, 6) === "Rar!\x1a\x07") return d("RAR archive", "application/vnd.rar", ["rar"], "archive", b[6] === 1 ? "RAR 5" : "RAR 4");
  if (ascii(b, 0, 3) === "BZh") return d("BZIP2 archive", "application/x-bzip2", ["bz2"], "archive");
  if (at(b, 0, [0xfd, 0x37, 0x7a, 0x58, 0x5a, 0x00])) return d("XZ archive", "application/x-xz", ["xz"], "archive");
  if (at(b, 0, [0x28, 0xb5, 0x2f, 0xfd])) return d("Zstandard archive", "application/zstd", ["zst"], "archive");
  if (ascii(b, 257, 5) === "ustar") return d("TAR archive", "application/x-tar", ["tar"], "archive");
  if (ascii(b, 0, 7) === "!<arch>") return d("Unix archive (.deb / .a)", "application/x-archive", ["deb", "a"], "archive");
  if (ascii(b, 0, 4) === "MSCF") return d("Windows cabinet", "application/vnd.ms-cab-compressed", ["cab"], "archive");
  if (at(b, 0x8001, [0x43, 0x44, 0x30, 0x30, 0x31])) return d("Disc image (ISO)", "application/x-iso9660-image", ["iso"], "archive");
  // Audio and video
  if (ascii(b, 0, 3) === "ID3") return d("MP3 audio", "audio/mpeg", ["mp3"], "audio", `ID3v2.${b[3]} tags`);
  // MPEG audio frame sync: 11 set bits. Layer bits 00 mean an AAC (ADTS) stream instead.
  if (b[0] === 0xff && (b[1] & 0xf6) === 0xf0) return d("AAC audio", "audio/aac", ["aac"], "audio");
  if (b[0] === 0xff && (b[1] & 0xe0) === 0xe0 && ((b[1] >> 1) & 3) !== 0) return d("MP3 audio", "audio/mpeg", ["mp3"], "audio");
  if (ascii(b, 0, 4) === "fLaC") return d("FLAC audio", "audio/flac", ["flac"], "audio");
  if (ascii(b, 0, 4) === "OggS") {
    const head = ascii(b, 28, 8);
    if (head.startsWith("OpusHead")) return d("Opus audio (Ogg)", "audio/ogg", ["opus", "ogg"], "audio");
    if (head.includes("theora")) return d("Ogg video (Theora)", "video/ogg", ["ogv"], "video");
    return d("Ogg audio (Vorbis)", "audio/ogg", ["ogg", "oga"], "audio");
  }
  if (ascii(b, 0, 4) === "FORM" && ascii(b, 8, 4).startsWith("AIF")) return d("AIFF audio", "audio/aiff", ["aif", "aiff"], "audio");
  if (ascii(b, 0, 4) === "MThd") return d("MIDI", "audio/midi", ["mid", "midi"], "audio");
  if (at(b, 0, [0x1a, 0x45, 0xdf, 0xa3])) {
    const head = ascii(b, 0, Math.min(64, b.length));
    return head.includes("webm") ? d("WebM video", "video/webm", ["webm"], "video") : d("Matroska video (MKV)", "video/x-matroska", ["mkv", "mka"], "video");
  }
  if (ascii(b, 0, 3) === "FLV") return d("Flash video", "video/x-flv", ["flv"], "video");
  if (b[0] === 0x47 && b[188] === 0x47 && b.length > 376 && b[376] === 0x47) return d("MPEG transport stream", "video/mp2t", ["ts", "m2ts"], "video");
  // Fonts
  if (ascii(b, 0, 4) === "wOFF") return d("WOFF font", "font/woff", ["woff"], "font");
  if (ascii(b, 0, 4) === "wOF2") return d("WOFF2 font", "font/woff2", ["woff2"], "font");
  if (ascii(b, 0, 4) === "OTTO") return d("OpenType font (CFF)", "font/otf", ["otf"], "font");
  if (at(b, 0, [0, 1, 0, 0]) && b.length > 12 && u16be(b, 4) > 0 && u16be(b, 4) < 64) return d("TrueType font", "font/ttf", ["ttf"], "font", `${u16be(b, 4)} tables`);
  if (ascii(b, 0, 4) === "ttcf") return d("TrueType font collection", "font/collection", ["ttc"], "font");
  // Executables and binaries
  if (ascii(b, 0, 2) === "MZ") {
    const pe = b.length > 0x40 ? u32le(b, 0x3c) : 0;
    const isPe = pe > 0 && pe + 24 < b.length && ascii(b, pe, 4) === "PE\0\0";
    const dll = isPe && (u16le(b, pe + 22) & 0x2000) !== 0;
    return d(dll ? "Windows library (DLL)" : "Windows program (EXE)", "application/vnd.microsoft.portable-executable", dll ? ["dll"] : ["exe"], "executable", isPe ? undefined : "MS-DOS header only");
  }
  if (at(b, 0, [0x7f, 0x45, 0x4c, 0x46])) return d("Linux / Unix program (ELF)", "application/x-elf", ["", "so", "o"], "executable", `${b[4] === 2 ? "64" : "32"}-bit`);
  if ([0xfeedface, 0xfeedfacf, 0xcefaedfe, 0xcffaedfe].includes(u32be(b, 0))) return d("macOS program (Mach-O)", "application/x-mach-binary", ["", "dylib"], "executable");
  if (u32be(b, 0) === 0xcafebabe && b.length > 8 && u16be(b, 6) >= 45) return d("Java class file", "application/java-vm", ["class"], "executable", `class version ${u16be(b, 6)}`);
  if (u32be(b, 0) === 0xcafebabe) return d("macOS universal program", "application/x-mach-binary", [""], "executable");
  if (at(b, 0, [0x00, 0x61, 0x73, 0x6d])) return d("WebAssembly module", "application/wasm", ["wasm"], "executable", `version ${u32le(b, 4)}`);
  if (ascii(b, 0, 4) === "dex\n") return d("Android Dalvik code", "application/x-dex", ["dex"], "executable");
  // Data
  if (ascii(b, 0, 16) === "SQLite format 3\0") return d("SQLite database", "application/vnd.sqlite3", ["sqlite", "db", "sqlite3"], "data");
  if (ascii(b, 0, 6) === "bplist") return d("Apple binary property list", "application/x-bplist", ["plist"], "data");
  if (ascii(b, 0, 4) === "PAR1") return d("Apache Parquet", "application/vnd.apache.parquet", ["parquet"], "data");
  if (ascii(b, 0, 6) === "ARROW1") return d("Apache Arrow", "application/vnd.apache.arrow.file", ["arrow"], "data");
  if (at(b, 0, [0x93, 0x4e, 0x55, 0x4d, 0x50, 0x59])) return d("NumPy array", "application/x-npy", ["npy"], "data");
  if (ascii(b, 0, 4) === "glTF") return d("3D model (GLB)", "model/gltf-binary", ["glb"], "data");
  if (ascii(b, 0, 7) === "BLENDER") return d("Blender file", "application/x-blender", ["blend"], "data");
  if (at(b, 0, [0xed, 0xab, 0xee, 0xdb])) return d("RPM package", "application/x-rpm", ["rpm"], "archive");
  if (ascii(b, 0, 4) === "\x89HDF") return d("HDF5 data", "application/x-hdf5", ["h5", "hdf5"], "data");
  const text = textKind(b);
  if (text) return text;
  return d("Unknown binary data", "application/octet-stream", [], "unknown", "No known signature at the start. It may be encrypted, compressed without a header, or a format this tool doesn't know.");
}

export function extensionOf(name: string): string {
  const base = name.split(/[\\/]/).pop() ?? name;
  const i = base.lastIndexOf(".");
  return i > 0 ? base.slice(i + 1).toLowerCase() : "";
}

/** Extensions that are fine for each detected type although not listed (aliases). */
const ALIASES: Record<string, string[]> = {
  "text/plain": ["md", "log", "ini", "cfg", "conf", "env", "yml", "yaml", "toml", "js", "ts", "jsx", "tsx", "css", "scss", "py", "rb", "go", "rs", "java", "c", "h", "cpp", "cs", "php", "sql", "sh", "bat", "ps1", "srt", "vtt", "gitignore", "lock", "properties", "tex", "json", "csv", "html", "xml"],
  "application/json": ["map", "geojson", "webmanifest", "ipynb", "jsonc", "har"],
  "application/xml": ["svg", "kml", "gpx", "rss", "atom", "xsd", "xsl", "plist", "csproj", "config", "xlf", "drawio"],
  "application/zip": ["cbz", "xpi", "whl", "nupkg", "vsix", "ipa", "aar", "sketch", "kmz", "3mf", "crx"],
  "text/csv": ["txt", "tsv"],
  "image/tiff": ["cr2"],
  "video/mp4": ["mp4", "m4v", "m4a"],
};

const BINARY_EXTS = new Set(["exe", "dll", "png", "jpg", "jpeg", "gif", "webp", "pdf", "zip", "rar", "7z", "mp3", "mp4", "mov", "docx", "xlsx", "pptx"]);

/** True when the file's extension doesn't match what its contents are. */
export function extensionMismatch(name: string, det: Detected): boolean {
  const ext = extensionOf(name);
  if (!ext || det.category === "unknown" || det.mime === "application/octet-stream") return false;
  if (det.ext.includes(ext)) return false;
  if ((ALIASES[det.mime] ?? []).includes(ext)) return false;
  // Text can carry almost any extension; it's only suspicious under a binary format's name.
  if (det.category === "text" || det.category === "code" || det.category === "data") return BINARY_EXTS.has(ext);
  return true;
}

/** Shannon entropy in bits per byte (0–8). Above ~7.5 usually means compressed or encrypted data. */
export function entropy(b: Uint8Array): number {
  if (!b.length) return 0;
  const counts = new Array<number>(256).fill(0);
  for (const x of b) counts[x]++;
  let h = 0;
  for (const c of counts) {
    if (!c) continue;
    const p = c / b.length;
    h -= p * Math.log2(p);
  }
  return h;
}
