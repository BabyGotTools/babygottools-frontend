/** Pure engines for the kit Developer tools. No DOM access, so every function is unit-tested. */
import Papa from "papaparse";
export {};

/* ------------------------------------- Bytes ------------------------------------- */

const UTF8_ENCODER = new TextEncoder();

/** The UTF-8 bytes of a string. */
export const utf8Bytes = (s: string): number[] => Array.from(UTF8_ENCODER.encode(s));

/** UTF-8 bytes back to text; throws a readable error for invalid sequences. */
export function bytesToText(bytes: number[]): string {
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(new Uint8Array(bytes));
  } catch {
    throw new Error("These bytes are not valid UTF-8 text. Check that none are missing or out of order.");
  }
}

export type ByteBase = 2 | 8 | 10 | 16;
const BYTE_WIDTH: Record<ByteBase, number> = { 2: 8, 8: 3, 10: 0, 16: 2 };
const BYTE_PREFIX: Record<ByteBase, string> = { 2: "0b", 8: "0o", 10: "", 16: "0x" };
const BYTE_DIGITS: Record<ByteBase, RegExp> = { 2: /^[01]+$/, 8: /^[0-7]+$/, 10: /^\d+$/, 16: /^[0-9a-f]+$/i };
const BASE_NAME: Record<ByteBase, string> = { 2: "binary", 8: "octal", 10: "decimal", 16: "hex" };

export interface ByteFormat {
  sep?: string;
  /** "0x" style prefix, or a literal prefix such as "\\x". */
  prefix?: "none" | "standard" | string;
  upper?: boolean;
  /** Pad to the full byte width (2 hex digits, 8 bits, 3 octal digits). Default true. */
  pad?: boolean;
}

/** Bytes as text in the given base. */
export function formatBytes(bytes: number[], base: ByteBase, f: ByteFormat = {}): string {
  const w = f.pad === false ? 0 : BYTE_WIDTH[base];
  const pre = !f.prefix || f.prefix === "none" ? "" : f.prefix === "standard" ? BYTE_PREFIX[base] : f.prefix;
  return bytes
    .map((b) => {
      let s = b.toString(base).padStart(w, "0");
      if (f.upper) s = s.toUpperCase();
      return pre + s;
    })
    .join(f.sep ?? " ");
}

/** Parse byte values written in a base. Accepts prefixes (0x, \x, %, 0b, 0o), any separators, and unseparated hex or binary runs. */
export function parseBytes(input: string, base: ByteBase): number[] {
  let s = input.trim();
  if (!s) return [];
  if (base === 16) s = s.replace(/0x|\\x|%|&#x|;/gi, " ");
  if (base === 2) s = s.replace(/0b/gi, " ");
  if (base === 8) s = s.replace(/0o|\\(?=[0-7])/gi, " ");
  const tokens = s.split(/[\s,;:|\-_]+/).filter(Boolean);
  const out: number[] = [];
  const w = BYTE_WIDTH[base];
  for (const t of tokens) {
    if (!BYTE_DIGITS[base].test(t)) throw new Error(`“${t}” is not a ${BASE_NAME[base]} number.`);
    if ((base === 16 || base === 2) && t.length > w) {
      if (t.length % w) throw new Error(`“${t.slice(0, 24)}${t.length > 24 ? "…" : ""}” has ${t.length} digits. Unseparated ${BASE_NAME[base]} needs a multiple of ${w} digits per byte.`);
      for (let i = 0; i < t.length; i += w) out.push(parseInt(t.slice(i, i + w), base));
      continue;
    }
    const v = parseInt(t, base);
    if (v > 255) throw new Error(`“${t}” is ${v}, which is bigger than one byte (0 to 255).`);
    out.push(v);
  }
  return out;
}

export const SEPARATORS: { value: string; label: string; sep: string }[] = [
  { value: "space", label: "Space", sep: " " },
  { value: "none", label: "None", sep: "" },
  { value: "comma", label: "Comma", sep: ", " },
  { value: "colon", label: "Colon", sep: ":" },
  { value: "newline", label: "New line", sep: "\n" },
];
export const sepOf = (v: unknown) => SEPARATORS.find((s) => s.value === v)?.sep ?? " ";

/* ------------------------------------- Base32 ------------------------------------ */

const B32 = { standard: "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567", hex: "0123456789ABCDEFGHIJKLMNOPQRSTUV" } as const;
export type Base32Alphabet = keyof typeof B32;

/** RFC 4648 Base32 encoding of bytes. */
export function base32Encode(bytes: number[], alphabet: Base32Alphabet = "standard", pad = true): string {
  const a = B32[alphabet];
  let out = "";
  let bits = 0;
  let value = 0;
  for (const b of bytes) {
    value = (value << 8) | b;
    bits += 8;
    while (bits >= 5) {
      out += a[(value >>> (bits - 5)) & 31];
      bits -= 5;
    }
  }
  if (bits > 0) out += a[(value << (5 - bits)) & 31];
  if (pad) while (out.length % 8) out += "=";
  return out;
}

/** RFC 4648 Base32 decoding. Case, spaces and padding are ignored. */
export function base32Decode(input: string, alphabet: Base32Alphabet = "standard"): number[] {
  const a = B32[alphabet];
  const s = input.replace(/[\s=-]/g, "").toUpperCase();
  const out: number[] = [];
  let bits = 0;
  let value = 0;
  for (const ch of s) {
    const i = a.indexOf(ch);
    if (i < 0) throw new Error(`“${ch}” is not in the ${alphabet === "hex" ? "Base32hex" : "Base32"} alphabet.`);
    value = (value << 5) | i;
    bits += 5;
    if (bits >= 8) {
      out.push((value >>> (bits - 8)) & 255);
      bits -= 8;
    }
  }
  if ([1, 3, 6].includes(s.length % 8)) throw new Error("This Base32 text is cut short: its length can't come from whole bytes.");
  return out;
}

/* ------------------------------ Text <-> byte notation ----------------------------- */

/** Shared runner for the "text ⇄ bytes in base N" tools. */
export function textBytesConvert(input: string, toText: boolean, base: ByteBase, sep: string): { output: string; bytes: number } {
  if (toText) {
    const bytes = parseBytes(input, base);
    return { output: bytesToText(bytes), bytes: bytes.length };
  }
  const bytes = utf8Bytes(input);
  return { output: formatBytes(bytes, base, { sep }), bytes: bytes.length };
}

/* --------------------------------- Code points ----------------------------------- */

export type CodePointStyle = "u" | "hex" | "dec" | "html" | "css" | "js";

/** One notation per character (full code points, so emoji stay whole). */
export function toCodePoints(text: string, style: CodePointStyle = "u", sep = " "): string {
  return Array.from(text)
    .map((ch) => {
      const cp = ch.codePointAt(0)!;
      const h = cp.toString(16).toUpperCase();
      switch (style) {
        case "hex": return "0x" + h;
        case "dec": return String(cp);
        case "html": return `&#x${h};`;
        case "css": return "\\" + h;
        case "js": return cp > 0xffff ? `\\u{${h}}` : "\\u" + h.padStart(4, "0");
        default: return "U+" + h.padStart(4, "0");
      }
    })
    .join(style === "html" || style === "js" || style === "css" ? "" : sep);
}

/** Read code points written as U+41, 0x41, &#x41;, &#65;, A, \u{1F600}, \41 or plain numbers. */
export function fromCodePoints(input: string, plainIsHex = false): string {
  const s = input.trim();
  if (!s) return "";
  const re = /U\+([0-9a-f]{1,6})|0x([0-9a-f]{1,6})|&#x([0-9a-f]{1,6});?|&#(\d{1,7});?|\\u\{([0-9a-f]{1,6})\}|\\u([0-9a-f]{4})|\\([0-9a-f]{1,6})\s?|(\d{1,7}|[0-9a-f]{1,6})/gi;
  const cps: number[] = [];
  let last = 0;
  for (const m of s.matchAll(re)) {
    const gap = s.slice(last, m.index);
    if (/[^\s,;]/.test(gap)) throw new Error(`Couldn't read “${gap.trim().slice(0, 20)}”. Use forms like U+0041, 0x41, &#65; or \\u0041.`);
    last = m.index! + m[0].length;
    const [, u, x, hx, d, jsb, js, css, plain] = m;
    let cp: number;
    if (d) cp = parseInt(d, 10);
    else if (plain) cp = plainIsHex || /[a-f]/i.test(plain) ? parseInt(plain, 16) : parseInt(plain, 10);
    else cp = parseInt(u ?? x ?? hx ?? jsb ?? js ?? css!, 16);
    if (cp > 0x10ffff) throw new Error(`${m[0].trim()} is beyond the last Unicode code point (U+10FFFF).`);
    cps.push(cp);
  }
  if (/[^\s,;]/.test(s.slice(last))) throw new Error(`Couldn't read “${s.slice(last).trim().slice(0, 20)}”.`);
  // 😀 pairs: join surrogates into one character.
  return String.fromCharCode(...cps.flatMap((cp) => (cp > 0xffff ? [0xd800 + ((cp - 0x10000) >> 10), 0xdc00 + ((cp - 0x10000) & 1023)] : [cp])));
}

/* ------------------------------- Unicode escapes --------------------------------- */

export type EscapeFlavor = "js" | "es6" | "python" | "css" | "html";

/** Escape characters as \u sequences in a language's syntax. By default ASCII stays readable. */
export function escapeUnicode(text: string, flavor: EscapeFlavor = "js", all = false): { output: string; count: number } {
  let count = 0;
  const hex = (n: number, w: number) => n.toString(16).padStart(w, "0");
  const output = Array.from(text)
    .map((ch) => {
      const cp = ch.codePointAt(0)!;
      if (!all && cp >= 0x20 && cp < 0x7f) return ch;
      count++;
      switch (flavor) {
        case "es6": return `\\u{${hex(cp, 1)}}`;
        case "python": return cp <= 0xff ? `\\x${hex(cp, 2)}` : cp <= 0xffff ? `\\u${hex(cp, 4)}` : `\\U${hex(cp, 8)}`;
        case "css": return `\\${hex(cp, 6)}`;
        case "html": return `&#x${hex(cp, 1)};`;
        default:
          return cp > 0xffff
            ? `\\u${hex(0xd800 + ((cp - 0x10000) >> 10), 4)}\\u${hex(0xdc00 + ((cp - 0x10000) & 0x3ff), 4)}`
            : `\\u${hex(cp, 4)}`;
      }
    })
    .join("");
  return { output, count };
}

/** Turn \uXXXX, \u{…}, \UXXXXXXXX, \xXX and &#…; escapes back into characters; other text is kept. */
export function unescapeUnicode(text: string, css = false): { output: string; count: number } {
  let count = 0;
  const re = css
    ? /\\u\{([0-9a-f]{1,6})\}|\\U([0-9a-f]{8})|\\u([0-9a-f]{4})|\\x([0-9a-f]{2})|&#x([0-9a-f]{1,6});|&#(\d{1,7});|\\([0-9a-f]{1,6}) ?/gi
    : /\\u\{([0-9a-f]{1,6})\}|\\U([0-9a-f]{8})|\\u([0-9a-f]{4})|\\x([0-9a-f]{2})|&#x([0-9a-f]{1,6});|&#(\d{1,7});/gi;
  const output = text.replace(re, (m, es6, big, u4, x2, hx, dec, cssHex) => {
    const cp = u4 ? parseInt(u4, 16) : dec ? parseInt(dec, 10) : parseInt(es6 ?? big ?? x2 ?? hx ?? cssHex, 16);
    if (cp > 0x10ffff) return m;
    count++;
    // \uD83D\uDC4B: each half is added as a code unit and the pair joins up in the string.
    return u4 ? String.fromCharCode(cp) : String.fromCodePoint(cp);
  });
  return { output, count };
}

/* --------------------------------- HTML entities --------------------------------- */

/** HTML 4 named entities: Latin-1 160–255 in order, then the rest with their code points. */
const LATIN1_NAMES =
  "nbsp iexcl cent pound curren yen brvbar sect uml copy ordf laquo not shy reg macr deg plusmn sup2 sup3 acute micro para middot cedil sup1 ordm raquo frac14 frac12 frac34 iquest Agrave Aacute Acirc Atilde Auml Aring AElig Ccedil Egrave Eacute Ecirc Euml Igrave Iacute Icirc Iuml ETH Ntilde Ograve Oacute Ocirc Otilde Ouml times Oslash Ugrave Uacute Ucirc Uuml Yacute THORN szlig agrave aacute acirc atilde auml aring aelig ccedil egrave eacute ecirc euml igrave iacute icirc iuml eth ntilde ograve oacute ocirc otilde ouml divide oslash ugrave uacute ucirc uuml yacute thorn yuml".split(" ");
const GREEK_UPPER = "Alpha Beta Gamma Delta Epsilon Zeta Eta Theta Iota Kappa Lambda Mu Nu Xi Omicron Pi Rho _ Sigma Tau Upsilon Phi Chi Psi Omega".split(" ");
const GREEK_LOWER = "alpha beta gamma delta epsilon zeta eta theta iota kappa lambda mu nu xi omicron pi rho sigmaf sigma tau upsilon phi chi psi omega".split(" ");
const OTHER_ENTITIES =
  "quot 34 amp 38 apos 39 lt 60 gt 62 OElig 338 oelig 339 Scaron 352 scaron 353 Yuml 376 fnof 402 circ 710 tilde 732 thetasym 977 upsih 978 piv 982 ensp 8194 emsp 8195 thinsp 8201 zwnj 8204 zwj 8205 lrm 8206 rlm 8207 ndash 8211 mdash 8212 lsquo 8216 rsquo 8217 sbquo 8218 ldquo 8220 rdquo 8221 bdquo 8222 dagger 8224 Dagger 8225 bull 8226 hellip 8230 permil 8240 prime 8242 Prime 8243 lsaquo 8249 rsaquo 8250 oline 8254 frasl 8260 euro 8364 image 8465 weierp 8472 real 8476 trade 8482 alefsym 8501 larr 8592 uarr 8593 rarr 8594 darr 8595 harr 8596 crarr 8629 lArr 8656 uArr 8657 rArr 8658 dArr 8659 hArr 8660 forall 8704 part 8706 exist 8707 empty 8709 nabla 8711 isin 8712 notin 8713 ni 8715 prod 8719 sum 8721 minus 8722 lowast 8727 radic 8730 prop 8733 infin 8734 ang 8736 and 8743 or 8744 cap 8745 cup 8746 int 8747 there4 8756 sim 8764 cong 8773 asymp 8776 ne 8800 equiv 8801 le 8804 ge 8805 sub 8834 sup 8835 nsub 8836 sube 8838 supe 8839 oplus 8853 otimes 8855 perp 8869 sdot 8901 lceil 8968 rceil 8969 lfloor 8970 rfloor 8971 lang 10216 rang 10217 loz 9674 spades 9824 clubs 9827 hearts 9829 diams 9830";

export const ENTITY_CODE = new Map<string, number>();
LATIN1_NAMES.forEach((n, i) => ENTITY_CODE.set(n, 160 + i));
GREEK_UPPER.forEach((n, i) => n !== "_" && ENTITY_CODE.set(n, 913 + i));
GREEK_LOWER.forEach((n, i) => ENTITY_CODE.set(n, 945 + i));
for (let i = 0, p = OTHER_ENTITIES.split(" "); i < p.length; i += 2) ENTITY_CODE.set(p[i], Number(p[i + 1]));
const ENTITY_NAME = new Map<number, string>();
for (const [n, cp] of ENTITY_CODE) if (!ENTITY_NAME.has(cp)) ENTITY_NAME.set(cp, n);

export type EntityMode = "basic" | "named" | "numeric";
const BASIC_ESCAPES: Record<string, string> = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };

/** Escape text for HTML: the five special characters always; non-ASCII as named or numeric entities if asked. */
export function encodeHtmlEntities(text: string, mode: EntityMode = "basic", hex = true): { output: string; count: number } {
  let count = 0;
  const output = Array.from(text)
    .map((ch) => {
      if (BASIC_ESCAPES[ch]) {
        count++;
        return BASIC_ESCAPES[ch];
      }
      const cp = ch.codePointAt(0)!;
      if (mode === "basic" || cp < 0x7f) return ch;
      count++;
      const name = mode === "named" ? ENTITY_NAME.get(cp) : undefined;
      return name ? `&${name};` : hex ? `&#x${cp.toString(16).toUpperCase()};` : `&#${cp};`;
    })
    .join("");
  return { output, count };
}

/** Code points browsers substitute for numeric references 128–159 (Windows-1252). */
const WIN1252 = [0x20ac, 0x81, 0x201a, 0x192, 0x201e, 0x2026, 0x2020, 0x2021, 0x2c6, 0x2030, 0x160, 0x2039, 0x152, 0x8d, 0x17d, 0x8f, 0x90, 0x2018, 0x2019, 0x201c, 0x201d, 0x2022, 0x2013, 0x2014, 0x2dc, 0x2122, 0x161, 0x203a, 0x153, 0x9d, 0x17e, 0x178];

/** Decode named and numeric entities the way a browser does. Unknown names are kept and reported. */
export function decodeHtmlEntities(text: string): { output: string; count: number; unknown: string[] } {
  let count = 0;
  const unknown = new Set<string>();
  const output = text.replace(/&(#[xX][0-9a-fA-F]+|#\d+|[A-Za-z][A-Za-z0-9]*);/g, (m, e: string) => {
    if (e[0] === "#") {
      let n = /^#x/i.test(e) ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10);
      if (n >= 0x80 && n <= 0x9f) n = WIN1252[n - 0x80];
      if (!n || n > 0x10ffff || (n >= 0xd800 && n <= 0xdfff)) n = 0xfffd;
      count++;
      return String.fromCodePoint(n);
    }
    const cp = ENTITY_CODE.get(e);
    if (cp === undefined) {
      unknown.add(m);
      return m;
    }
    count++;
    return String.fromCodePoint(cp);
  });
  return { output, count, unknown: [...unknown] };
}

/* ---------------------------------- JSON strings ---------------------------------- */

/** Text as a JSON string literal. */
export function jsonEscape(text: string, o: { quotes?: boolean; ascii?: boolean } = {}): string {
  let s = JSON.stringify(text);
  if (o.ascii) s = s.replace(/[\u007f-\uffff]/g, (c) => "\\u" + c.charCodeAt(0).toString(16).padStart(4, "0"));
  return o.quotes === false ? s.slice(1, -1) : s;
}

const JSON_SIMPLE: Record<string, string> = { '"': '"', "\\": "\\", "/": "/", b: "\b", f: "\f", n: "\n", r: "\r", t: "\t" };

/** A JSON string literal (with or without its quotes) back to text, with a clear error for bad escapes. */
export function jsonUnescape(input: string): string {
  const t = input.trim();
  const body = t.length >= 2 && t.startsWith('"') && t.endsWith('"') ? t.slice(1, -1) : input;
  return body.replace(/\\(u[0-9a-fA-F]{4}|[\s\S]|$)/g, (_m, e: string) => {
    if (e.length === 5) return String.fromCharCode(parseInt(e.slice(1), 16));
    if (e in JSON_SIMPLE) return JSON_SIMPLE[e];
    if (e === "u") throw new Error("\\u must be followed by exactly four hex digits, like \\u00e9.");
    if (!e) throw new Error("The text ends with a lone backslash.");
    throw new Error(`\\${e === "\n" ? "(new line)" : e} is not a JSON escape. JSON allows \\" \\\\ \\/ \\b \\f \\n \\r \\t and \\uXXXX.`);
  });
}

/* --------------------------------- Regex escape ---------------------------------- */

export type RegexFlavor = "standard" | "bre";

/** Escape text so a regular expression matches it literally. */
export function escapeRegex(text: string, flavor: RegexFlavor = "standard", slash = false): string {
  const re = flavor === "bre" ? /[.[\]\\*^$]/g : /[.*+?^${}()|[\]\\]/g;
  let s = text.replace(re, "\\$&");
  if (slash) s = s.replace(/\//g, "\\/");
  return s;
}

/** Escape each line, then join: one pattern per line, or a single alternation that matches any line. */
export function escapeRegexLines(text: string, flavor: RegexFlavor, slash: boolean, join: "whole" | "lines" | "any"): string {
  if (join === "whole") return escapeRegex(text, flavor, slash);
  const lines = text.split(/\r?\n/).filter((l) => l !== "");
  const esc = lines.map((l) => escapeRegex(l, flavor, slash));
  if (join === "lines") return esc.join("\n");
  return flavor === "bre" ? esc.join("\\|") : `(?:${esc.join("|")})`;
}

/* ------------------------------------ ROT ciphers --------------------------------- */

export type RotKind = "rot13" | "rot5" | "rot18" | "rot47" | "caesar";

const shiftRange = (c: number, base: number, size: number, by: number) => base + ((((c - base + by) % size) + size) % size);

/** ROT13, ROT5 (digits), ROT18 (both), ROT47 (printable ASCII) or a Caesar shift of letters. */
export function rotate(text: string, kind: RotKind = "rot13", shift = 13): string {
  return text.replace(/[\x21-\x7e]/g, (ch) => {
    const c = ch.charCodeAt(0);
    if (kind === "rot47") return String.fromCharCode(shiftRange(c, 33, 94, 47));
    const letters = kind === "rot13" || kind === "rot18" ? 13 : kind === "caesar" ? shift : 0;
    const digits = kind === "rot5" || kind === "rot18" ? 5 : 0;
    if (letters && c >= 65 && c <= 90) return String.fromCharCode(shiftRange(c, 65, 26, letters));
    if (letters && c >= 97 && c <= 122) return String.fromCharCode(shiftRange(c, 97, 26, letters));
    if (digits && c >= 48 && c <= 57) return String.fromCharCode(shiftRange(c, 48, 10, digits));
    return ch;
  });
}

/* ---------------------------------- Morse code ----------------------------------- */

const MORSE_PAIRS =
  "A .- B -... C -.-. D -.. E . F ..-. G --. H .... I .. J .--- K -.- L .-.. M -- N -. O --- P .--. Q --.- R .-. S ... T - U ..- V ...- W .-- X -..- Y -.-- Z --.. 0 ----- 1 .---- 2 ..--- 3 ...-- 4 ....- 5 ..... 6 -.... 7 --... 8 ---.. 9 ----. . .-.-.- , --..-- ? ..--.. ' .----. ! -.-.-- / -..-. ( -.--. ) -.--.- & .-... : ---... ; -.-.-. = -...- + .-.-. - -....- _ ..--.- \" .-..-. $ ...-..- @ .--.-.".split(" ");
export const MORSE: Record<string, string> = {};
const MORSE_BACK: Record<string, string> = {};
for (let i = 0; i < MORSE_PAIRS.length; i += 2) {
  MORSE[MORSE_PAIRS[i]] = MORSE_PAIRS[i + 1];
  MORSE_BACK[MORSE_PAIRS[i + 1]] = MORSE_PAIRS[i];
}

/** Text → Morse: letters separated by spaces, words by " / ". Characters without a code are reported. */
export function toMorse(text: string): { output: string; skipped: string[] } {
  const skipped = new Set<string>();
  const words = text
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toUpperCase()
    .split(/\s+/)
    .filter(Boolean)
    .map((w) =>
      Array.from(w)
        .map((ch) => {
          if (MORSE[ch]) return MORSE[ch];
          skipped.add(ch);
          return "";
        })
        .filter(Boolean)
        .join(" ")
    )
    .filter(Boolean);
  return { output: words.join(" / "), skipped: [...skipped] };
}

/** Morse → text. Accepts . - and look-alikes (· • _ – —); words split by / or | or 3+ spaces. */
export function fromMorse(code: string): { output: string; unknown: string[] } {
  const unknown = new Set<string>();
  const norm = code.replace(/[·•∙]/g, ".").replace(/[_–—−]/g, "-");
  const output = norm
    .trim()
    .split(/\s*[/|]\s*|\s{3,}|\n+/)
    .filter((w) => w.trim())
    .map((w) =>
      w
        .trim()
        .split(/\s+/)
        .map((sym) => {
          if (MORSE_BACK[sym]) return MORSE_BACK[sym];
          unknown.add(sym);
          return "?";
        })
        .join("")
    )
    .join(" ");
  return { output, unknown: [...unknown] };
}

/** True if the text looks like Morse (only dots, dashes, separators). */
export const looksLikeMorse = (s: string) => /[.\-·•_–—]/.test(s) && /^[\s.\-·•∙_–—−/|]+$/.test(s);

/* ------------------------------------ JSON shape ---------------------------------- */

/** JSON.parse with a plain-language error. */
export function parseJson(input: string): unknown {
  if (!input.trim()) throw new Error("Paste some JSON to start.");
  try {
    return JSON.parse(input);
  } catch (e) {
    throw new Error(`This isn't valid JSON: ${(e as Error).message}`);
  }
}

const isPlainObject = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);

/** Set an own property even for keys like "__proto__". */
const setOwn = (o: Record<string, unknown> | unknown[], k: string | number, v: unknown) =>
  Object.defineProperty(o, k, { value: v, enumerable: true, writable: true, configurable: true });

/** Nested JSON → one level of path keys ("a.b.0" or "a.b[0]"). Empty objects and arrays are kept. */
export function flattenJson(value: unknown, sep = ".", brackets = false): Record<string, unknown> {
  if (!isPlainObject(value) && !Array.isArray(value)) throw new Error("Flattening needs an object or an array at the top level.");
  const out: Record<string, unknown> = {};
  const walk = (v: unknown, prefix: string) => {
    if (Array.isArray(v)) {
      if (!v.length && prefix) setOwn(out, prefix, []);
      v.forEach((x, i) => walk(x, brackets ? `${prefix}[${i}]` : prefix ? `${prefix}${sep}${i}` : String(i)));
    } else if (isPlainObject(v)) {
      const keys = Object.keys(v);
      if (!keys.length && prefix) setOwn(out, prefix, {});
      for (const k of keys) walk(v[k], prefix ? `${prefix}${sep}${k}` : k);
    } else setOwn(out, prefix, v);
  };
  walk(value, "");
  return out;
}

/** Path keys → nested JSON. Numeric segments become array indexes when `arrays` is on. */
export function unflattenJson(flat: Record<string, unknown>, sep = ".", arrays = true): unknown {
  const split = (key: string): (string | number)[] => {
    const segs: (string | number)[] = [];
    for (const part of key.split(sep)) {
      const m = /^(.*?)((?:\[\d+\])+)$/.exec(part);
      const base = m ? m[1] : part;
      if (base !== "" || !m) segs.push(arrays && /^\d+$/.test(base) ? Number(base) : base);
      if (m) for (const idx of m[2].match(/\d+/g)!) segs.push(Number(idx));
    }
    return segs;
  };
  const entries = Object.entries(flat).map(([k, v]) => [split(k), v, k] as const);
  const root: Record<string, unknown> | unknown[] = entries.length && entries.every(([s]) => typeof s[0] === "number") ? [] : {};
  for (const [segs, value, key] of entries) {
    let cur: Record<string, unknown> | unknown[] = root;
    segs.forEach((seg, i) => {
      const last = i === segs.length - 1;
      const existing = (cur as Record<string, unknown>)[seg as string];
      const here = Object.prototype.hasOwnProperty.call(cur, seg);
      if (last) {
        if (here && typeof existing === "object" && existing !== null && !(typeof value === "object" && value !== null))
          throw new Error(`“${key}” sets a value where other keys already put an object.`);
        if (!here) setOwn(cur, seg, value);
        return;
      }
      if (here && (typeof existing !== "object" || existing === null))
        throw new Error(`“${key}” needs ${segs.slice(0, i + 1).join(sep)} to be an object, but it already holds a value.`);
      if (!here) setOwn(cur, seg, typeof segs[i + 1] === "number" ? [] : {});
      cur = (cur as Record<string, unknown>)[seg as string] as Record<string, unknown> | unknown[];
    });
  }
  return root;
}

/** Read flat input: a JSON object, or "key = value" lines (values parsed as JSON when they can be). */
export function parseFlatInput(input: string): Record<string, unknown> {
  const t = input.trim();
  if (t.startsWith("{")) {
    const v = parseJson(t);
    if (!isPlainObject(v)) throw new Error("Unflattening needs a JSON object of path keys.");
    return v;
  }
  const out: Record<string, unknown> = {};
  for (const line of t.split(/\r?\n/)) {
    if (!line.trim()) continue;
    const m = /^\s*(.+?)\s*[=:]\s*(.*)$/.exec(line);
    if (!m) throw new Error(`Couldn't read “${line.trim().slice(0, 40)}”. Use a JSON object or key = value lines.`);
    let v: unknown = m[2];
    try {
      v = JSON.parse(m[2]);
    } catch {
      /* plain text value */
    }
    setOwn(out, m[1], v);
  }
  return out;
}

export interface SortKeysOptions {
  desc?: boolean;
  natural?: boolean;
  /** Also sort arrays whose items are all plain values. */
  arrays?: boolean;
}

/** Sort object keys at every level (arrays keep their order unless asked). */
export function sortKeysDeep(value: unknown, o: SortKeysOptions = {}): unknown {
  const collator = new Intl.Collator("en", { numeric: true });
  const cmp = (a: string, b: string) => (o.natural ? collator.compare(a, b) : a < b ? -1 : a > b ? 1 : 0) * (o.desc ? -1 : 1);
  const walk = (v: unknown): unknown => {
    if (Array.isArray(v)) {
      const items = v.map(walk);
      if (o.arrays && items.every((x) => x === null || typeof x !== "object")) {
        const allNum = items.every((x) => typeof x === "number");
        items.sort((a, b) => (allNum ? ((a as number) - (b as number)) * (o.desc ? -1 : 1) : cmp(String(a), String(b))));
      }
      return items;
    }
    if (isPlainObject(v)) {
      const out: Record<string, unknown> = {};
      for (const k of Object.keys(v).sort(cmp)) setOwn(out, k, walk(v[k]));
      return out;
    }
    return v;
  };
  return walk(value);
}

export const INDENTS: { value: string; label: string }[] = [
  { value: "2", label: "2 spaces" },
  { value: "4", label: "4 spaces" },
  { value: "tab", label: "Tab" },
  { value: "0", label: "Minified" },
];
export const indentOf = (v: unknown): string | number => (v === "tab" ? "\t" : Number(v) || 0);

/* -------------------------------- JSON to TypeScript ------------------------------- */

interface TsShape {
  prims: Set<"string" | "number" | "boolean" | "null">;
  obj: Map<string, { s: TsShape; n: number }> | null;
  objN: number;
  arr: TsShape | null;
}
const tsShape = (): TsShape => ({ prims: new Set(), obj: null, objN: 0, arr: null });

function addToShape(s: TsShape, v: unknown) {
  if (v === null) s.prims.add("null");
  else if (Array.isArray(v)) {
    s.arr ??= tsShape();
    for (const x of v) addToShape(s.arr, x);
  } else if (typeof v === "object") {
    s.obj ??= new Map();
    s.objN++;
    for (const [k, x] of Object.entries(v as object)) {
      let e = s.obj.get(k);
      if (!e) s.obj.set(k, (e = { s: tsShape(), n: 0 }));
      e.n++;
      addToShape(e.s, x);
    }
  } else s.prims.add(typeof v === "number" ? "number" : typeof v === "boolean" ? "boolean" : "string");
}

const pascal = (s: string) => {
  const words = s.replace(/([a-z0-9])([A-Z])/g, "$1 $2").split(/[^A-Za-z0-9]+/).filter(Boolean);
  const p = words.map((w) => w[0].toUpperCase() + w.slice(1)).join("");
  return !p ? "Item" : /^\d/.test(p) ? "T" + p : p;
};
const singular = (s: string) => {
  const p = pascal(s);
  const one = /ies$/.test(p) ? p.slice(0, -3) + "y" : /(ss|x|ch|sh)es$/.test(p) ? p.slice(0, -2) : /[^s]s$/.test(p) ? p.slice(0, -1) : p;
  return one === p ? p + "Item" : one;
};

export interface TsOptions {
  root?: string;
  style?: "interface" | "type";
  exported?: boolean;
}

/** TypeScript declarations inferred from a JSON sample. Fields missing from some array items become optional. */
export function jsonToTypeScript(value: unknown, o: TsOptions = {}): string {
  const root = tsShape();
  addToShape(root, value);
  const decls: { name: string; body: string }[] = [];
  const byBody = new Map<string, string>();
  const used = new Set<string>();
  const exp = o.exported === false ? "" : "export ";
  const unique = (n: string) => {
    let name = n;
    for (let i = 2; used.has(name); i++) name = n + i;
    used.add(name);
    return name;
  };
  const declare = (s: TsShape, hint: string, forced?: string): string => {
    const lines = [...s.obj!.entries()].map(([k, e]) => {
      const key = /^[A-Za-z_$][\w$]*$/.test(k) ? k : JSON.stringify(k);
      return `  ${key}${e.n < s.objN ? "?" : ""}: ${typeExpr(e.s, k)};`;
    });
    const body = lines.join("\n");
    const known = byBody.get(body);
    if (known && !forced) return known;
    const name = forced ?? unique(pascal(hint));
    if (!known) byBody.set(body, name);
    decls.push({ name, body });
    return name;
  };
  const typeExpr = (s: TsShape, hint: string, forced?: string): string => {
    const parts: string[] = [];
    if (s.obj) parts.push(declare(s, hint, forced));
    if (s.arr) {
      const empty = !s.arr.obj && !s.arr.arr && !s.arr.prims.size;
      const inner = empty ? "unknown" : typeExpr(s.arr, singular(hint));
      parts.push(inner.includes(" | ") ? `(${inner})[]` : `${inner}[]`);
    }
    for (const p of ["string", "number", "boolean", "null"] as const) if (s.prims.has(p)) parts.push(p);
    return parts.length ? parts.join(" | ") : "unknown";
  };
  const rootName = pascal(o.root || "Root");
  let head = "";
  used.add(rootName);
  const expr = typeExpr(root, o.root || "Root", root.obj && !root.arr && !root.prims.size ? rootName : undefined);
  const out: string[] = [];
  if (expr !== rootName) head = `${exp}type ${rootName} = ${expr};`;
  const ordered = [...decls];
  const ri = ordered.findIndex((d) => d.name === rootName);
  if (ri > 0) ordered.unshift(...ordered.splice(ri, 1));
  if (head) out.push(head);
  for (const d of ordered)
    out.push(o.style === "type" ? `${exp}type ${d.name} = {\n${d.body}\n};` : `${exp}interface ${d.name} {\n${d.body}\n}`);
  return out.join("\n\n");
}

/* ------------------------------------ JSONPath ------------------------------------ */

type JpSel =
  | { t: "name"; name: string }
  | { t: "wild" }
  | { t: "index"; i: number }
  | { t: "slice"; start?: number; end?: number; step?: number }
  | { t: "filter"; f: JpExpr };
type JpExpr =
  | { t: "or" | "and"; a: JpExpr; b: JpExpr }
  | { t: "not"; a: JpExpr }
  | { t: "cmp"; op: string; a: JpExpr; b: JpExpr }
  | { t: "lit"; v: unknown }
  | { t: "re"; re: RegExp }
  | { t: "path"; rel: boolean; steps: JpStep[] };
interface JpStep {
  desc: boolean;
  sels: JpSel[];
}
interface JpNode {
  v: unknown;
  p: (string | number)[];
}

class JsonPathParser {
  i = 0;
  constructor(readonly s: string) {}
  err(msg: string): never {
    throw new Error(`${msg} at character ${this.i + 1} of the path.`);
  }
  ws() {
    while (/\s/.test(this.s[this.i] ?? "")) this.i++;
  }
  eat(str: string) {
    if (this.s.startsWith(str, this.i)) {
      this.i += str.length;
      return true;
    }
    return false;
  }
  steps(): JpStep[] {
    const out: JpStep[] = [];
    for (;;) {
      if (this.eat("..")) out.push({ desc: true, sels: this.s[this.i] === "[" ? this.bracket() : [this.dotName()] });
      else if (this.eat(".")) out.push({ desc: false, sels: [this.dotName()] });
      else if (this.s[this.i] === "[") out.push({ desc: false, sels: this.bracket() });
      else return out;
    }
  }
  dotName(): JpSel {
    if (this.eat("*")) return { t: "wild" };
    const m = /^[^.[\]\s()=!<>&|,'"]+/.exec(this.s.slice(this.i));
    if (!m) this.err("Expected a property name");
    this.i += m[0].length;
    return { t: "name", name: m[0] };
  }
  bracket(): JpSel[] {
    this.i++;
    this.ws();
    if (this.eat("?")) {
      const f = this.or();
      this.ws();
      if (!this.eat("]")) this.err("Expected ] to close the filter");
      return [{ t: "filter", f }];
    }
    const sels: JpSel[] = [];
    for (;;) {
      this.ws();
      const c = this.s[this.i];
      if (c === "*") {
        this.i++;
        sels.push({ t: "wild" });
      } else if (c === "'" || c === '"') sels.push({ t: "name", name: this.str() });
      else if (c === ":" || c === "-" || /\d/.test(c ?? "")) sels.push(this.indexOrSlice());
      else this.err("Expected a name in quotes, an index, a slice, * or a ?filter");
      this.ws();
      if (this.eat(",")) continue;
      if (this.eat("]")) return sels;
      this.err("Expected , or ]");
    }
  }
  int(): number | undefined {
    const m = /^-?\d+/.exec(this.s.slice(this.i));
    if (!m) return undefined;
    this.i += m[0].length;
    return Number(m[0]);
  }
  indexOrSlice(): JpSel {
    const a = this.int();
    this.ws();
    if (!this.eat(":")) {
      if (a === undefined) this.err("Expected a number");
      return { t: "index", i: a };
    }
    this.ws();
    const b = this.int();
    this.ws();
    let step: number | undefined;
    if (this.eat(":")) {
      this.ws();
      step = this.int();
    }
    return { t: "slice", start: a, end: b, step };
  }
  str(): string {
    const q = this.s[this.i++];
    let out = "";
    while (this.i < this.s.length) {
      const c = this.s[this.i++];
      if (c === q) return out;
      if (c === "\\") {
        const n = this.s[this.i++];
        out += n === "n" ? "\n" : n === "t" ? "\t" : n;
      } else out += c;
    }
    this.err("Unclosed quote");
  }
  or(): JpExpr {
    let a = this.and();
    for (;;) {
      this.ws();
      if (this.eat("||")) a = { t: "or", a, b: this.and() };
      else return a;
    }
  }
  and(): JpExpr {
    let a = this.unary();
    for (;;) {
      this.ws();
      if (this.eat("&&")) a = { t: "and", a, b: this.unary() };
      else return a;
    }
  }
  unary(): JpExpr {
    this.ws();
    if (this.s[this.i] === "!" && this.s[this.i + 1] !== "=") {
      this.i++;
      return { t: "not", a: this.unary() };
    }
    const a = this.operand();
    this.ws();
    for (const op of ["==", "!=", "<=", ">=", "=~", "<", ">"])
      if (this.eat(op)) return { t: "cmp", op, a, b: this.operand() };
    return a;
  }
  operand(): JpExpr {
    this.ws();
    const c = this.s[this.i];
    if (c === "(") {
      this.i++;
      const e = this.or();
      this.ws();
      if (!this.eat(")")) this.err("Expected )");
      return e;
    }
    if (c === "@" || c === "$") {
      this.i++;
      return { t: "path", rel: c === "@", steps: this.steps() };
    }
    if (c === "'" || c === '"') return { t: "lit", v: this.str() };
    if (c === "/") {
      const m = /^\/((?:\\.|[^/\\])+)\/([a-z]*)/.exec(this.s.slice(this.i));
      if (!m) this.err("Unclosed regular expression");
      this.i += m[0].length;
      try {
        return { t: "re", re: new RegExp(m[1], m[2]) };
      } catch {
        this.err("Invalid regular expression");
      }
    }
    const m = /^(-?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?|true|false|null)/.exec(this.s.slice(this.i));
    if (m) {
      this.i += m[0].length;
      return { t: "lit", v: JSON.parse(m[0]) };
    }
    this.err("Expected a value, @ or $ in the filter");
  }
}

const NOTHING = Symbol("nothing");
const jpChildren = (n: JpNode): JpNode[] =>
  Array.isArray(n.v)
    ? n.v.map((v, i) => ({ v, p: [...n.p, i] }))
    : isPlainObject(n.v)
      ? Object.keys(n.v).map((k) => ({ v: (n.v as Record<string, unknown>)[k], p: [...n.p, k] }))
      : [];
const jpDescend = (n: JpNode, out: JpNode[]) => {
  out.push(n);
  for (const c of jpChildren(n)) jpDescend(c, out);
};
const deepEqual = (a: unknown, b: unknown): boolean => a === b || (typeof a === "object" && typeof b === "object" && a !== null && b !== null && JSON.stringify(a) === JSON.stringify(b));

function jpSelect(n: JpNode, s: JpSel, root: JpNode): JpNode[] {
  switch (s.t) {
    case "name":
      return isPlainObject(n.v) && Object.prototype.hasOwnProperty.call(n.v, s.name) ? [{ v: n.v[s.name], p: [...n.p, s.name] }] : [];
    case "wild":
      return jpChildren(n);
    case "index": {
      if (!Array.isArray(n.v)) return [];
      const i = s.i < 0 ? n.v.length + s.i : s.i;
      return i >= 0 && i < n.v.length ? [{ v: n.v[i], p: [...n.p, i] }] : [];
    }
    case "slice": {
      if (!Array.isArray(n.v)) return [];
      const len = n.v.length;
      const step = s.step ?? 1;
      if (step === 0) return [];
      const norm = (x: number | undefined, def: number) => (x === undefined ? def : x < 0 ? Math.max(x + len, step > 0 ? 0 : -1) : Math.min(x, step > 0 ? len : len - 1));
      const start = norm(s.start, step > 0 ? 0 : len - 1);
      const end = norm(s.end, step > 0 ? len : -1);
      const out: JpNode[] = [];
      for (let i = start; step > 0 ? i < end : i > end; i += step) out.push({ v: n.v[i], p: [...n.p, i] });
      return out;
    }
    case "filter":
      return jpChildren(n).filter((c) => jpTest(s.f, c, root));
  }
}

function jpRun(steps: JpStep[], start: JpNode, root: JpNode): JpNode[] {
  let nodes = [start];
  for (const st of steps) {
    const base = st.desc
      ? nodes.flatMap((n) => {
          const o: JpNode[] = [];
          jpDescend(n, o);
          return o;
        })
      : nodes;
    nodes = base.flatMap((n) => st.sels.flatMap((s) => jpSelect(n, s, root)));
  }
  return nodes;
}

function jpValue(e: JpExpr, cur: JpNode, root: JpNode): unknown {
  switch (e.t) {
    case "lit":
      return e.v;
    case "re":
      return e.re;
    case "path": {
      const from = e.rel ? cur : root;
      const ns = jpRun(e.steps, from, root);
      if (ns.length) return ns[0].v;
      const last = e.steps[e.steps.length - 1];
      if (last && !last.desc && last.sels.length === 1 && last.sels[0].t === "name" && last.sels[0].name === "length") {
        const parent = jpRun(e.steps.slice(0, -1), from, root)[0]?.v;
        if (Array.isArray(parent) || typeof parent === "string") return parent.length;
      }
      return NOTHING;
    }
    default:
      return jpTest(e, cur, root);
  }
}

function jpTest(e: JpExpr, cur: JpNode, root: JpNode): boolean {
  switch (e.t) {
    case "or":
      return jpTest(e.a, cur, root) || jpTest(e.b, cur, root);
    case "and":
      return jpTest(e.a, cur, root) && jpTest(e.b, cur, root);
    case "not":
      return !jpTest(e.a, cur, root);
    case "path":
      return jpValue(e, cur, root) !== NOTHING;
    case "lit":
      return Boolean(e.v);
    case "re":
      return true;
    case "cmp": {
      const a = jpValue(e.a, cur, root);
      const b = jpValue(e.b, cur, root);
      switch (e.op) {
        case "==":
          return deepEqual(a, b);
        case "!=":
          return !deepEqual(a, b);
        case "=~":
          return typeof a === "string" && (b instanceof RegExp ? b.test(a) : typeof b === "string" && new RegExp(b).test(a));
        default: {
          const ok = (typeof a === "number" && typeof b === "number") || (typeof a === "string" && typeof b === "string");
          if (!ok) return false;
          const x = a as number, y = b as number;
          return e.op === "<" ? x < y : e.op === "<=" ? x <= y : e.op === ">" ? x > y : x >= y;
        }
      }
    }
  }
}

/** A JSONPath location like $.store.book[0]['first name']. */
export const formatJsonPath = (p: (string | number)[]) =>
  "$" + p.map((k) => (typeof k === "number" ? `[${k}]` : /^[A-Za-z_$][\w$]*$/.test(k) ? `.${k}` : `['${k.replace(/\\/g, "\\\\").replace(/'/g, "\\'")}']`)).join("");

/** Evaluate a JSONPath expression (RFC 9535 style, plus =~ regex and .length in filters). */
export function queryJsonPath(doc: unknown, expr: string): { path: string; value: unknown }[] {
  let e = expr.trim();
  if (!e) throw new Error("Type a JSONPath expression, like $.store.book[*].title.");
  if (!e.startsWith("$")) e = "$" + (e.startsWith(".") || e.startsWith("[") ? "" : ".") + e;
  const p = new JsonPathParser(e);
  p.i = 1;
  const steps = p.steps();
  p.ws();
  if (p.i < e.length) p.err(`Unexpected “${e[p.i]}”`);
  const root: JpNode = { v: doc, p: [] };
  return jpRun(steps, root, root).map((n) => ({ path: formatJsonPath(n.p), value: n.v }));
}

/* -------------------------------------- SQL --------------------------------------- */

export type SqlDialect = "postgres" | "mysql" | "sqlite" | "mssql";
export const SQL_DIALECTS: { value: SqlDialect; label: string }[] = [
  { value: "postgres", label: "PostgreSQL" },
  { value: "mysql", label: "MySQL / MariaDB" },
  { value: "sqlite", label: "SQLite" },
  { value: "mssql", label: "SQL Server" },
];

/** Quote one identifier for the dialect. */
export const quoteIdent = (name: string, d: SqlDialect) =>
  d === "mysql" ? "`" + name.replace(/`/g, "``") + "`" : d === "mssql" ? "[" + name.replace(/]/g, "]]") + "]" : '"' + name.replace(/"/g, '""') + '"';
/** Quote a table name, keeping schema.table as two parts. */
export const quoteTable = (name: string, d: SqlDialect) => name.split(".").map((p) => quoteIdent(p.trim(), d)).join(".");

/** A value as an SQL literal. Objects become JSON text. */
export function sqlLiteral(v: unknown, d: SqlDialect): string {
  if (v === null || v === undefined) return "NULL";
  if (typeof v === "boolean") return d === "postgres" || d === "mysql" ? (v ? "TRUE" : "FALSE") : v ? "1" : "0";
  if (typeof v === "number") return Number.isFinite(v) ? String(v) : "NULL";
  if (typeof v === "bigint") return String(v);
  let s = typeof v === "object" ? JSON.stringify(v) : String(v);
  if (d === "mysql") s = s.replace(/\\/g, "\\\\");
  s = s.replace(/'/g, "''");
  return d === "mssql" && /[^\x00-\x7f]/.test(s) ? `N'${s}'` : `'${s}'`;
}

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;
const ISO_DATETIME = /^\d{4}-\d{2}-\d{2}[T ]\d{2}:\d{2}(:\d{2}(\.\d+)?)?(Z|[+-]\d{2}:?\d{2})?$/;

/** A column type that fits every non-null value in the column. */
export function sqlColumnType(values: unknown[], d: SqlDialect): string {
  const vs = values.filter((v) => v !== null && v !== undefined);
  if (!vs.length) return d === "mssql" ? "NVARCHAR(255)" : d === "mysql" ? "VARCHAR(255)" : "TEXT";
  if (vs.every((v) => typeof v === "boolean")) return d === "mssql" ? "BIT" : d === "sqlite" ? "INTEGER" : "BOOLEAN";
  if (vs.every((v) => typeof v === "number" && Number.isInteger(v))) return vs.some((v) => Math.abs(v as number) > 2147483647) ? "BIGINT" : "INTEGER";
  if (vs.every((v) => typeof v === "number")) return { postgres: "NUMERIC", mysql: "DOUBLE", sqlite: "REAL", mssql: "FLOAT" }[d];
  if (vs.every((v) => typeof v === "object")) return { postgres: "JSONB", mysql: "JSON", sqlite: "TEXT", mssql: "NVARCHAR(MAX)" }[d];
  const strs = vs.map((v) => (typeof v === "string" ? v : JSON.stringify(v)));
  if (strs.every((s) => ISO_DATE.test(s))) return d === "sqlite" ? "TEXT" : "DATE";
  if (strs.every((s) => ISO_DATETIME.test(s))) return { postgres: "TIMESTAMP", mysql: "DATETIME", sqlite: "TEXT", mssql: "DATETIME2" }[d];
  if (d === "postgres" || d === "sqlite") return "TEXT";
  const max = Math.max(...strs.map((s) => s.length));
  const n = max <= 50 ? 50 : max <= 255 ? 255 : 0;
  return d === "mysql" ? (n ? `VARCHAR(${n})` : "TEXT") : n ? `NVARCHAR(${n})` : "NVARCHAR(MAX)";
}

export type SqlConflict = "none" | "ignore" | "update";
export interface InsertOptions {
  table: string;
  dialect: SqlDialect;
  /** Rows per INSERT statement. */
  batch?: number;
  create?: boolean;
  conflict?: SqlConflict;
  /** The column that identifies a row (primary key) for upserts and CREATE TABLE. */
  key?: string;
  transaction?: boolean;
}

/** INSERT statements (optionally CREATE TABLE, upserts and a transaction) for rows of values. */
export function buildInserts(columns: string[], rows: unknown[][], o: InsertOptions): { sql: string; statements: number; note?: string } {
  const d = o.dialect;
  if (!columns.length) throw new Error("There are no columns to insert.");
  const conflict = o.conflict ?? "none";
  const key = o.key?.trim();
  if (conflict === "update" && !key) throw new Error("Name the key column that identifies a row, so the update knows which row to change.");
  if (key && !columns.includes(key)) throw new Error(`“${key}” isn't one of the columns: ${columns.join(", ")}.`);
  const t = quoteTable(o.table.trim() || "my_table", d);
  const cols = columns.map((c) => quoteIdent(c, d)).join(", ");
  const out: string[] = [];
  let note: string | undefined;
  if (o.transaction) out.push(d === "mssql" ? "BEGIN TRANSACTION;" : d === "mysql" ? "START TRANSACTION;" : "BEGIN;");
  if (o.create)
    out.push(
      `CREATE TABLE ${d === "mssql" ? "" : "IF NOT EXISTS "}${t} (\n${columns
        .map((c, i) => `  ${quoteIdent(c, d)} ${sqlColumnType(rows.map((r) => r[i]), d)}${key === c ? " PRIMARY KEY" : ""}`)
        .join(",\n")}\n);`
    );
  let batch = Math.max(1, Math.floor(o.batch || 1));
  if (d === "mssql") batch = Math.min(batch, 1000);
  if (conflict !== "none" && d === "mssql") note = "SQL Server has no ON CONFLICT. Use a MERGE statement for upserts; these INSERTs don't skip duplicates.";
  const verb = conflict === "ignore" && d === "mysql" ? "INSERT IGNORE INTO" : conflict === "ignore" && d === "sqlite" ? "INSERT OR IGNORE INTO" : "INSERT INTO";
  const others = columns.filter((c) => c !== key).map((c) => quoteIdent(c, d));
  let tail = "";
  if (d !== "mssql" && conflict === "ignore" && d === "postgres") tail = "\nON CONFLICT DO NOTHING";
  if (d !== "mssql" && conflict === "update") {
    const k = quoteIdent(key!, d);
    if (d === "mysql") tail = `\nON DUPLICATE KEY UPDATE ${(others.length ? others : [k]).map((c) => `${c} = VALUES(${c})`).join(", ")}`;
    else
      tail = others.length
        ? `\nON CONFLICT (${k}) DO UPDATE SET ${others.map((c) => `${c} = ${d === "postgres" ? "EXCLUDED" : "excluded"}.${c}`).join(", ")}`
        : `\nON CONFLICT (${k}) DO NOTHING`;
  }
  let statements = 0;
  for (let i = 0; i < rows.length; i += batch) {
    const chunk = rows.slice(i, i + batch).map((r) => `(${columns.map((_, j) => sqlLiteral(r[j], d)).join(", ")})`);
    out.push(chunk.length === 1 ? `${verb} ${t} (${cols}) VALUES ${chunk[0]}${tail};` : `${verb} ${t} (${cols}) VALUES\n  ${chunk.join(",\n  ")}${tail};`);
    statements++;
  }
  if (o.transaction) out.push("COMMIT;");
  return { sql: out.join("\n\n"), statements, note };
}

/** An array of objects (or one object) → columns in first-seen order and rows; missing fields are NULL. */
export function jsonRows(v: unknown): { columns: string[]; rows: unknown[][] } {
  const arr = Array.isArray(v) ? v : [v];
  if (!arr.length) throw new Error("The array is empty, so there are no rows to insert.");
  if (!arr.every(isPlainObject)) throw new Error('JSON to SQL needs an array of objects, like [{"id": 1, "name": "Ada"}].');
  const columns: string[] = [];
  const seen = new Set<string>();
  for (const o of arr as Record<string, unknown>[]) 
    for (const k of Object.keys(o))
      if (!seen.has(k)) {
        seen.add(k);
        columns.push(k);
      }
  return { columns, rows: (arr as Record<string, unknown>[]).map((o) => columns.map((c) => (Object.prototype.hasOwnProperty.call(o, c) ? o[c] : null))) };
}


/** CSV or tab-separated text → column names and string rows (delimiter detected). */
export function parseDelimited(input: string, header = true): { columns: string[]; rows: string[][] } {
  const r = Papa.parse<string[]>(input.trim(), { skipEmptyLines: "greedy" });
  if (!r.data.length) throw new Error("Paste some CSV to start.");
  const width = Math.max(...r.data.map((x) => x.length));
  const names = header ? r.data[0].map((c, i) => c.trim() || `column_${i + 1}`) : [];
  while (names.length < width) names.push(`column_${names.length + 1}`);
  const seen = new Map<string, number>();
  const columns = names.map((n) => {
    const k = (seen.get(n) ?? 0) + 1;
    seen.set(n, k);
    return k > 1 ? `${n}_${k}` : n;
  });
  const rows = (header ? r.data.slice(1) : r.data).map((row) => columns.map((_, i) => row[i] ?? ""));
  return { columns, rows };
}

/** A text cell as a typed value: numbers (no leading zeros), true/false, and empty or NULL as null. */
export function inferCell(s: string, emptyNull = true): unknown {
  const t = s.trim();
  if (emptyNull && (t === "" || /^null$/i.test(t))) return null;
  if (/^-?(0|[1-9]\d*)(\.\d+)?$/.test(t) && Number.isSafeInteger(Math.trunc(Number(t)))) return Number(t);
  if (/^(true|false)$/i.test(t)) return t.toLowerCase() === "true";
  return s;
}

/** Split one typed or pasted row: tabs if present, else commas; spaces around values and before quotes are allowed. */
export function splitRow(line: string): string[] {
  const sep = line.includes("\t") ? "\t" : ",";
  const out: string[] = [];
  let i = 0;
  while (i <= line.length) {
    while (line[i] === " ") i++;
    if (line[i] === '"') {
      let v = "";
      i++;
      while (i < line.length) {
        if (line[i] === '"') {
          if (line[i + 1] === '"') {
            v += '"';
            i += 2;
          } else {
            i++;
            break;
          }
        } else v += line[i++];
      }
      while (i < line.length && line[i] !== sep) i++;
      out.push(v);
      i++;
    } else {
      const e = line.indexOf(sep, i);
      const end = e < 0 ? line.length : e;
      out.push(line.slice(i, end).trim());
      i = end + 1;
    }
  }
  return out;
}

export interface InClauseOptions {
  split?: "auto" | "lines" | "commas";
  quote?: "auto" | "always" | "never";
  unique?: boolean;
  column?: string;
  /** Max values per IN list (Oracle allows 1000); 0 = no limit. */
  chunk?: number;
  multiline?: boolean;
}

/** A list of values → IN (…), quoted and de-duplicated. */
export function sqlInClause(input: string, o: InClauseOptions = {}): { sql: string; count: number; removed: number } {
  const sep = o.split === "lines" ? /\r?\n/ : o.split === "commas" ? /,/ : /[\r\n,\t;]+/;
  let vals = input
    .split(sep)
    .map((s) => s.trim().replace(/^(['"])(.*)\1$/, "$2"))
    .filter((s) => s !== "");
  const before = vals.length;
  if (o.unique !== false) vals = [...new Set(vals)];
  const numeric = vals.length > 0 && vals.every((v) => /^-?\d+(\.\d+)?$/.test(v));
  const bare = o.quote === "never" || (o.quote !== "always" && numeric);
  const lit = (v: string) => (bare ? v : `'${v.replace(/'/g, "''")}'`);
  const col = (o.column ?? "").trim();
  const size = o.chunk && o.chunk > 0 ? o.chunk : vals.length || 1;
  const groups: string[][] = [];
  for (let i = 0; i < vals.length; i += size) groups.push(vals.slice(i, i + size).map(lit));
  const list = (g: string[]) => (o.multiline ? `(\n  ${g.join(",\n  ")}\n)` : `(${g.join(", ")})`);
  let sql: string;
  if (!groups.length) sql = "";
  else if (groups.length === 1) sql = `${col ? col + " " : ""}IN ${list(groups[0])}`;
  else sql = `(${groups.map((g) => `${col || "column_name"} IN ${list(g)}`).join(o.multiline ? "\n OR " : " OR ")})`;
  return { sql, count: vals.length, removed: before - vals.length };
}

/** Minify SQL: comments removed, whitespace collapsed, strings and quoted names kept exactly. */
export function minifySql(sql: string, keepComments = false): string {
  const re = /'(?:[^']|'')*'|"(?:[^"]|"")*"|`[^`]*`|\[[^\]\n]*\]|\$([A-Za-z_]\w*)?\$[\s\S]*?\$\1\$|--[^\n]*|\/\*[\s\S]*?\*\//g;
  let out = "";
  let code = "";
  const flush = () => {
    out += code.replace(/\s+/g, " ").replace(/\s*([,();])\s*/g, "$1");
    code = "";
  };
  let last = 0;
  for (const m of sql.matchAll(re)) {
    code += sql.slice(last, m.index);
    last = m.index! + m[0].length;
    const tok = m[0];
    const isComment = tok.startsWith("--") || tok.startsWith("/*");
    const hint = tok.startsWith("/*!") || tok.startsWith("/*+");
    if (isComment && !keepComments && !hint) {
      code += " ";
      continue;
    }
    flush();
    out += tok.startsWith("--") ? `/*${tok.slice(2).replace(/\*\//g, "* /")} */` : tok;
  }
  code += sql.slice(last);
  flush();
  return out.trim();
}

/* ------------------------------------ HTML minify --------------------------------- */

const HTML_BLOCK_TAGS = "html|head|body|div|p|ul|ol|li|table|thead|tbody|tfoot|tr|td|th|caption|colgroup|col|section|article|header|footer|nav|main|aside|h[1-6]|meta|link|title|script|style|base|br|hr|form|fieldset|legend|figure|figcaption|blockquote|dl|dt|dd|option|optgroup|select|details|summary|address|noscript|template|!doctype";
const HTML_BOOLEAN_ATTRS = new Set("allowfullscreen async autofocus autoplay checked controls default defer disabled formnovalidate hidden inert ismap itemscope loop multiple muted nomodule novalidate open playsinline readonly required reversed selected".split(" "));

export interface HtmlMinifyOptions {
  comments?: boolean;
  whitespace?: boolean;
  attributes?: boolean;
}

/** Conservative HTML minifier: never changes <pre>, <textarea>, <script> or <style> contents or inline spacing between words. */
export function minifyHtml(html: string, o: HtmlMinifyOptions = {}): string {
  const keep: string[] = [];
  const stash = (s: string) => `\u0000${keep.push(s) - 1}\u0000`;
  let s = html.replace(/<(pre|textarea|script|style)\b[^>]*>[\s\S]*?<\/\1\s*>/gi, (m) => {
    const open = /^<[^>]*>/.exec(m)![0];
    return stash(minifyTag(open, o) + m.slice(open.length));
  });
  s = s.replace(/<!--\[if[\s\S]*?<!\[endif\]-->/gi, stash);
  if (o.comments !== false) s = s.replace(/<!--(?!!)[\s\S]*?-->/g, "");
  s = s.replace(/<[a-zA-Z][^>]*>/g, (t) => minifyTag(t, o));
  if (o.whitespace !== false) {
    s = s.replace(/\s+/g, " ");
    s = s.replace(new RegExp(`\\s*(</?(?:${HTML_BLOCK_TAGS})\\b[^>]*>)\\s*`, "gi"), "$1");
    s = s.replace(new RegExp(`\\s*(\u0000\\d+\u0000)\\s*`, "g"), "$1");
  }
  return s.replace(/\u0000(\d+)\u0000/g, (_m, i) => keep[Number(i)]).trim();
}

function minifyTag(tag: string, o: HtmlMinifyOptions): string {
  const m = /^<([a-zA-Z][^\s/>]*)([\s\S]*?)(\/?)>$/.exec(tag);
  if (!m) return tag;
  const name = m[1].toLowerCase();
  const attrs: string[] = [];
  for (const a of m[2].matchAll(/([^\s=/]+)(?:\s*=\s*("[^"]*"|'[^']*'|[^\s"'=<>`]+))?/g)) {
    const an = a[1];
    let val: string | undefined = a[2];
    const raw = val?.replace(/^["']|["']$/g, "");
    if (o.attributes !== false) {
      if (an.toLowerCase() === "type" && ((name === "script" && /^text\/javascript$/i.test(raw ?? "")) || ((name === "style" || name === "link") && /^text\/css$/i.test(raw ?? "")))) continue;
      if (HTML_BOOLEAN_ATTRS.has(an.toLowerCase()) && (raw === "" || raw?.toLowerCase() === an.toLowerCase())) val = undefined;
    }
    attrs.push(val === undefined ? an : `${an}=${val}`);
  }
  return `<${m[1]}${attrs.map((a) => " " + a).join("")}${m[3] ? "/" : ""}>`;
}

/* ---------------------------------------- XML -------------------------------------- */

export class XmlError extends Error {
  constructor(message: string, readonly line: number, readonly column: number) {
    super(`Line ${line}, column ${column}: ${message}`);
  }
}

export interface XmlAttr {
  name: string;
  value: string;
  quote: string;
}
export interface XmlToken {
  t: "open" | "close" | "self" | "text" | "comment" | "cdata" | "pi" | "doctype";
  raw: string;
  pos: number;
  name?: string;
  attrs?: XmlAttr[];
}

const lineCol = (src: string, pos: number) => {
  const before = src.slice(0, pos).split("\n");
  return { line: before.length, column: before[before.length - 1].length + 1 };
};
function xmlErr(src: string, pos: number, msg: string): never {
  const { line, column } = lineCol(src, pos);
  throw new XmlError(msg, line, column);
}

const XML_NAME = /^[A-Za-z_:À-￿][\w:.\-·À-￿]*/;

/** Split XML into tokens, checking tag and attribute syntax as it goes. */
export function tokenizeXml(src: string): XmlToken[] {
  const toks: XmlToken[] = [];
  let i = 0;
  const until = (end: string, what: string) => {
    const e = src.indexOf(end, i);
    if (e < 0) xmlErr(src, i, `${what} is never closed (missing ${end}).`);
    return e + end.length;
  };
  while (i < src.length) {
    if (src[i] !== "<") {
      const e = src.indexOf("<", i);
      const end = e < 0 ? src.length : e;
      const text = src.slice(i, end);
      const amp = /&(?!(?:[A-Za-z_][\w.-]*|#\d+|#x[0-9a-fA-F]+);)/.exec(text);
      if (amp) xmlErr(src, i + amp.index, "A bare & must be written as &amp;.");
      if (text.includes("]]>")) xmlErr(src, i + text.indexOf("]]>"), "]]> is not allowed in text.");
      toks.push({ t: "text", raw: text, pos: i });
      i = end;
      continue;
    }
    const start = i;
    if (src.startsWith("<!--", i)) {
      i = until("-->", "A comment");
      const body = src.slice(start + 4, i - 3);
      if (body.includes("--")) xmlErr(src, start + 4 + body.indexOf("--"), "-- is not allowed inside a comment.");
      toks.push({ t: "comment", raw: src.slice(start, i), pos: start });
    } else if (src.startsWith("<![CDATA[", i)) {
      i = until("]]>", "A CDATA section");
      toks.push({ t: "cdata", raw: src.slice(start, i), pos: start });
    } else if (src.startsWith("<?", i)) {
      i = until("?>", "A processing instruction");
      const name = /^<\?([^\s?]+)/.exec(src.slice(start))?.[1] ?? "";
      toks.push({ t: "pi", raw: src.slice(start, i), pos: start, name });
    } else if (/^<!DOCTYPE/i.test(src.slice(i, i + 9))) {
      let depth = 0;
      for (i += 9; i < src.length; i++) {
        if (src[i] === "[") depth++;
        else if (src[i] === "]") depth--;
        else if (src[i] === ">" && depth <= 0) break;
      }
      if (i >= src.length) xmlErr(src, start, "The DOCTYPE is never closed.");
      i++;
      toks.push({ t: "doctype", raw: src.slice(start, i), pos: start });
    } else if (src.startsWith("</", i)) {
      const m = /^<\/([^\s>]+)\s*>/.exec(src.slice(i));
      if (!m) xmlErr(src, i, "This closing tag is not written correctly; it should look like </name>.");
      i += m[0].length;
      toks.push({ t: "close", raw: m[0], pos: start, name: m[1] });
    } else {
      const nm = XML_NAME.exec(src.slice(i + 1));
      if (!nm) xmlErr(src, i, "“<” must start a tag. Write &lt; for a literal less-than sign.");
      i += 1 + nm[0].length;
      const attrs: XmlAttr[] = [];
      for (;;) {
        const ws = /^\s*/.exec(src.slice(i))![0].length;
        i += ws;
        if (src.startsWith("/>", i)) {
          i += 2;
          toks.push({ t: "self", raw: src.slice(start, i), pos: start, name: nm[0], attrs });
          break;
        }
        if (src[i] === ">") {
          i++;
          toks.push({ t: "open", raw: src.slice(start, i), pos: start, name: nm[0], attrs });
          break;
        }
        if (i >= src.length) xmlErr(src, start, `The tag <${nm[0]}> is never closed with >.`);
        if (!ws && attrs.length) xmlErr(src, i, "Attributes must be separated by a space.");
        const an = XML_NAME.exec(src.slice(i));
        if (!an) xmlErr(src, i, `Unexpected “${src[i]}” inside the tag <${nm[0]}>.`);
        const at = i;
        i += an[0].length;
        i += /^\s*/.exec(src.slice(i))![0].length;
        if (src[i] !== "=") xmlErr(src, i, `The attribute ${an[0]} needs a value, like ${an[0]}="…".`);
        i++;
        i += /^\s*/.exec(src.slice(i))![0].length;
        const q = src[i];
        if (q !== '"' && q !== "'") xmlErr(src, i, `The value of ${an[0]} must be in quotes.`);
        const e = src.indexOf(q, i + 1);
        if (e < 0) xmlErr(src, i, `The value of ${an[0]} is missing its closing quote.`);
        const value = src.slice(i + 1, e);
        if (value.includes("<")) xmlErr(src, i + 1 + value.indexOf("<"), `“<” is not allowed in an attribute value. Write &lt;.`);
        if (attrs.some((a) => a.name === an[0])) xmlErr(src, at, `The attribute ${an[0]} appears twice in <${nm[0]}>.`);
        attrs.push({ name: an[0], value, quote: q });
        i = e + 1;
      }
    }
  }
  return toks;
}

export interface XmlSummary {
  root: string;
  elements: number;
  attributes: number;
  depth: number;
}

/** Check that XML is well-formed: one root, tags balanced, nothing but whitespace outside the root. */
export function checkXml(src: string): { tokens: XmlToken[]; summary: XmlSummary } {
  const text = src.replace(/^﻿/, "");
  if (!text.trim()) throw new Error("Paste some XML to start.");
  const tokens = tokenizeXml(text);
  const stack: XmlToken[] = [];
  let root = "";
  let elements = 0;
  let attributes = 0;
  let depth = 0;
  tokens.forEach((tk) => {
    if (tk.t === "pi" && tk.name?.toLowerCase() === "xml" && tk.pos !== 0)
      xmlErr(text, tk.pos, "The <?xml … ?> declaration must be the very first thing in the file.");
    if (!stack.length && (tk.t === "text" ? tk.raw.trim() : tk.t === "cdata")) xmlErr(text, tk.pos, "Text outside the root element. Everything must be inside one root element.");
    if (tk.t === "open" || tk.t === "self") {
      if (!stack.length) {
        if (root) xmlErr(text, tk.pos, `A second root element <${tk.name}>. XML allows only one root element; wrap them in a parent.`);
        root = tk.name!;
      }
      elements++;
      attributes += tk.attrs!.length;
      if (tk.t === "open") {
        stack.push(tk);
        depth = Math.max(depth, stack.length);
      } else depth = Math.max(depth, stack.length + 1);
    } else if (tk.t === "close") {
      const top = stack.pop();
      if (!top) xmlErr(text, tk.pos, `</${tk.name}> closes a tag that was never opened.`);
      if (top.name !== tk.name) xmlErr(text, tk.pos, `</${tk.name}> doesn't match the open <${top.name}> from line ${lineCol(text, top.pos).line}.`);
    }
  });
  if (stack.length) {
    const top = stack[stack.length - 1];
    xmlErr(text, top.pos, `<${top.name}> is never closed.`);
  }
  if (!root) throw new Error("There is no root element.");
  return { tokens, summary: { root, elements, attributes, depth } };
}

const xmlTag = (tk: XmlToken) => `<${tk.name}${tk.attrs!.map((a) => ` ${a.name}=${a.quote}${a.value}${a.quote}`).join("")}${tk.t === "self" ? "/" : ""}>`;

/** Pretty-print XML. Elements holding only text stay on one line. */
export function formatXml(src: string, indent: string | number = 2): string {
  const { tokens } = checkXml(src);
  const pad = typeof indent === "number" ? " ".repeat(indent) : indent;
  const toks = tokens.filter((t) => t.t !== "text" || t.raw.trim());
  const lines: string[] = [];
  let level = 0;
  for (let k = 0; k < toks.length; k++) {
    const tk = toks[k];
    const ind = pad.repeat(level);
    if (tk.t === "open") {
      const next = toks[k + 1];
      const after = toks[k + 2];
      if (next?.t === "close") {
        lines.push(ind + xmlTag(tk) + next.raw);
        k++;
      } else if ((next?.t === "text" || next?.t === "cdata") && after?.t === "close") {
        lines.push(ind + xmlTag(tk) + (next.t === "text" ? next.raw.trim() : next.raw) + after.raw);
        k += 2;
      } else {
        lines.push(ind + xmlTag(tk));
        level++;
      }
    } else if (tk.t === "close") {
      level = Math.max(0, level - 1);
      lines.push(pad.repeat(level) + tk.raw);
    } else if (tk.t === "self") lines.push(ind + xmlTag(tk));
    else if (tk.t === "text") lines.push(ind + tk.raw.trim().replace(/\s*\n\s*/g, " "));
    else lines.push(ind + tk.raw);
  }
  return lines.join("\n");
}

/** Minify XML: whitespace-only text between tags removed, comments optional. */
export function minifyXml(src: string, comments = false): string {
  const { tokens } = checkXml(src);
  return tokens
    .filter((t) => (t.t === "text" ? t.raw.trim() !== "" : t.t !== "comment" || comments))
    .map((t) => (t.t === "open" || t.t === "self" ? xmlTag(t) : t.raw))
    .join("");
}

/** A validation report for XML: a summary when well-formed, or the error with the line and a caret. */
export function xmlReport(src: string): { ok: boolean; text: string; summary?: XmlSummary; message?: string } {
  try {
    const { summary } = checkXml(src);
    return {
      ok: true,
      summary,
      text: `Well-formed XML.\n\nRoot element: <${summary.root}>\nElements: ${summary.elements}\nAttributes: ${summary.attributes}\nDeepest nesting: ${summary.depth} levels`,
    };
  } catch (e) {
    if (!(e instanceof XmlError)) return { ok: false, text: "", message: (e as Error).message };
    const lines = src.replace(/^﻿/, "").split("\n");
    const from = Math.max(0, e.line - 3);
    const width = String(e.line + 1).length;
    const shown = lines.slice(from, e.line).map((l, k) => `${String(from + k + 1).padStart(width)} | ${l}`);
    const caret = `${" ".repeat(width)} | ${" ".repeat(Math.max(0, e.column - 1))}^`;
    const after = lines[e.line] !== undefined ? [`${String(e.line + 1).padStart(width)} | ${lines[e.line]}`] : [];
    return { ok: false, message: e.message, text: [...shown, caret, ...after].join("\n") };
  }
}

/* -------------------------------------- Regex -------------------------------------- */

/** Compile a pattern typed as plain text or as a /pattern/flags literal; the g flag is always added. */
export function compileRegex(pattern: string, flags = ""): RegExp {
  let p = pattern;
  let f = flags;
  const lit = /^\/([\s\S]+)\/([dgimsuyv]*)$/.exec(pattern.trim());
  if (lit) {
    p = lit[1];
    f += lit[2];
  }
  if (!p) throw new Error("Type a regular expression to search for.");
  try {
    return new RegExp(p, [...new Set((f + "g").split(""))].join(""));
  } catch (e) {
    throw new Error(`That isn't a valid regular expression: ${(e as Error).message.replace(/^Invalid regular expression: /, "")}`);
  }
}

/** Number of capture groups in a regex. */
export const groupCount = (re: RegExp) => new RegExp(re.source + "|", re.flags.replace(/[gy]/g, "")).exec("")!.length - 1;

export type MatchOutput = "match" | "group" | "groups" | "named";

/** Every match (or one group, all groups, or named groups) of a regex in a text. */
export function extractRegexMatches(text: string, re: RegExp, what: MatchOutput = "match", group = 1, unique = false, limit = 10000): { values: string[]; total: number; truncated: boolean } {
  const groups = groupCount(re);
  if (what === "group" && (group < 1 || group > groups)) throw new Error(groups ? `Pick a group from 1 to ${groups}; the pattern has ${groups}.` : "The pattern has no ( ) groups. Add one, or show the whole match.");
  if (what === "named" && !/\(\?<[A-Za-z_$]/.test(re.source)) throw new Error("The pattern has no named groups. Name one like (?<year>\\d{4}).");
  const values: string[] = [];
  let total = 0;
  let truncated = false;
  for (const m of text.matchAll(re)) {
    if (++total > limit) {
      truncated = true;
      total--;
      break;
    }
    values.push(what === "match" ? m[0] : what === "group" ? (m[group] ?? "") : what === "groups" ? m.slice(1).map((x) => x ?? "").join("\t") : JSON.stringify(m.groups ?? {}));
  }
  return { values: unique ? [...new Set(values)] : values, total, truncated };
}

/** Split text wherever a regex matches (empty matches at the very start or end are ignored, like String.split). */
export function regexSplit(text: string, re: RegExp, o: { trim?: boolean; removeEmpty?: boolean; keepGroups?: boolean } = {}): string[] {
  const out: string[] = [];
  let last = 0;
  for (const m of text.matchAll(re)) {
    if (m[0] === "" && (m.index === 0 || m.index === text.length)) continue;
    out.push(text.slice(last, m.index));
    if (o.keepGroups) out.push(...m.slice(1).filter((x): x is string => x !== undefined));
    last = m.index! + m[0].length;
  }
  out.push(text.slice(last));
  const parts = o.trim ? out.map((s) => s.trim()) : out;
  return o.removeEmpty ? parts.filter((s) => s !== "") : parts;
}

export interface RegexEntry {
  id: string;
  name: string;
  group: string;
  pattern: string;
  flags: string;
  desc: string;
  matches: string[];
  fails: string[];
}

const HEX16 = "[0-9a-fA-F]{1,4}";
const IPV6 = [
  `(?:${HEX16}:){7}${HEX16}`,
  `(?:${HEX16}:){1,7}:`,
  `(?:${HEX16}:){1,6}:${HEX16}`,
  `(?:${HEX16}:){1,5}(?::${HEX16}){1,2}`,
  `(?:${HEX16}:){1,4}(?::${HEX16}){1,3}`,
  `(?:${HEX16}:){1,3}(?::${HEX16}){1,4}`,
  `(?:${HEX16}:){1,2}(?::${HEX16}){1,5}`,
  `${HEX16}:(?::${HEX16}){1,6}`,
  `:(?:(?::${HEX16}){1,7}|:)`,
].join("|");

/** Ready-made patterns. Every example is checked by the unit tests. */
export const REGEX_LIBRARY: RegexEntry[] = [
  { id: "email", name: "Email address", group: "Web", pattern: "^[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(?:\\.[A-Za-z0-9-]+)*\\.[A-Za-z]{2,}$", flags: "", desc: "A practical check for name@domain.tld. Catches typos; the only real test is sending an email.", matches: ["ada@example.com", "first.last+tag@mail.example.co.uk"], fails: ["ada@", "@example.com", "ada@example", "ada lovelace@example.com"] },
  { id: "url", name: "Web address (http/https)", group: "Web", pattern: "^https?:\\/\\/(?:[A-Za-z0-9-]+\\.)+[A-Za-z]{2,}(?::\\d{2,5})?(?:[/?#][^\\s]*)?$", flags: "i", desc: "A full http:// or https:// link with a real domain, optional port, path, query and fragment.", matches: ["https://example.com", "http://sub.example.co.uk:8080/path?q=1#top"], fails: ["ftp://example.com", "example.com", "https://localhost", "https://exa mple.com"] },
  { id: "domain", name: "Domain name", group: "Web", pattern: "^(?=.{1,253}$)(?:(?!-)[A-Za-z0-9-]{1,63}(?<!-)\\.)+[A-Za-z]{2,63}$", flags: "", desc: "A hostname like example.com: labels of letters, digits and hyphens, not starting or ending with a hyphen.", matches: ["example.com", "a-b.example.org"], fails: ["-a.com", "example", "a..com", "exa_mple.com"] },
  { id: "slug", name: "URL slug", group: "Web", pattern: "^[a-z0-9]+(?:-[a-z0-9]+)*$", flags: "", desc: "Lowercase words joined by single hyphens, like my-first-post.", matches: ["hello-world-2", "post"], fails: ["Hello-World", "hello--world", "-hello", "hello_world"] },
  { id: "html-tag", name: "HTML tag", group: "Web", pattern: "<\\/?[a-zA-Z][\\w:-]*(?:\\s[^<>]*)?\\/?>", flags: "g", desc: "Finds opening, closing and self-closing tags inside text. For finding tags, not for parsing HTML.", matches: ['<div class="x">', "</p>", "<br/>"], fails: ["a < b", "<>", "< p>"] },
  { id: "ipv4", name: "IPv4 address", group: "Network", pattern: "^(?:(?:25[0-5]|2[0-4]\\d|1\\d\\d|[1-9]?\\d)\\.){3}(?:25[0-5]|2[0-4]\\d|1\\d\\d|[1-9]?\\d)$", flags: "", desc: "Four numbers from 0 to 255 separated by dots, without leading zeros.", matches: ["192.168.1.1", "0.0.0.0", "255.255.255.255"], fails: ["256.1.1.1", "1.2.3", "01.2.3.4", "1.2.3.4.5"] },
  { id: "ipv6", name: "IPv6 address", group: "Network", pattern: `^(?:${IPV6})$`, flags: "", desc: "Full or :: compressed IPv6 addresses.", matches: ["2001:db8::1", "::1", "fe80::", "2001:0db8:85a3:0000:0000:8a2e:0370:7334"], fails: ["2001:db8:::1", "12345::", "1:2:3:4:5:6:7:8:9", "g::1"] },
  { id: "mac", name: "MAC address", group: "Network", pattern: "^[0-9A-Fa-f]{2}([:-])(?:[0-9A-Fa-f]{2}\\1){4}[0-9A-Fa-f]{2}$", flags: "", desc: "Six hex pairs separated by colons or hyphens (the same one throughout).", matches: ["00:1A:2b:3C:4d:5E", "00-1A-2B-3C-4D-5E"], fails: ["00:1A-2B:3C:4D:5E", "001A2B3C4D5E", "00:1A:2B:3C:4D"] },
  { id: "iso-date", name: "Date (YYYY-MM-DD)", group: "Dates and times", pattern: "^\\d{4}-(?:0[1-9]|1[0-2])-(?:0[1-9]|[12]\\d|3[01])$", flags: "", desc: "ISO 8601 calendar dates. Checks month 01–12 and day 01–31, not days per month.", matches: ["2024-02-29", "1999-12-31"], fails: ["2024-13-01", "2024-1-5", "24-01-01"] },
  { id: "time24", name: "Time (24-hour)", group: "Dates and times", pattern: "^(?:[01]\\d|2[0-3]):[0-5]\\d(?::[0-5]\\d)?$", flags: "", desc: "HH:MM or HH:MM:SS from 00:00 to 23:59:59.", matches: ["09:30", "23:59:59", "00:00"], fails: ["24:00", "9:30", "12:60"] },
  { id: "hex-color", name: "Hex colour", group: "Design", pattern: "^#(?:[0-9a-fA-F]{3,4}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$", flags: "", desc: "CSS hex colours: #rgb, #rgba, #rrggbb or #rrggbbaa.", matches: ["#fff", "#1E90FF", "#1e90ff80"], fails: ["#ggg", "1e90ff", "#12345"] },
  { id: "uuid", name: "UUID", group: "Numbers and IDs", pattern: "^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$", flags: "i", desc: "RFC 9562 UUIDs, versions 1 to 8, in the usual hyphenated form.", matches: ["123e4567-e89b-12d3-a456-426614174000", "018f2b7e-3c4d-7a1b-9c2d-3e4f5a6b7c8d"], fails: ["123e4567e89b12d3a456426614174000", "123e4567-e89b-02d3-a456-426614174000"] },
  { id: "semver", name: "Semantic version", group: "Numbers and IDs", pattern: "^(0|[1-9]\\d*)\\.(0|[1-9]\\d*)\\.(0|[1-9]\\d*)(?:-((?:0|[1-9]\\d*|\\d*[a-zA-Z-][0-9a-zA-Z-]*)(?:\\.(?:0|[1-9]\\d*|\\d*[a-zA-Z-][0-9a-zA-Z-]*))*))?(?:\\+([0-9a-zA-Z-]+(?:\\.[0-9a-zA-Z-]+)*))?$", flags: "", desc: "The official pattern from semver.org: MAJOR.MINOR.PATCH with optional pre-release and build.", matches: ["1.2.3", "1.0.0-alpha.1+build.5", "0.0.1"], fails: ["1.2", "01.2.3", "v1.2.3", "1.2.3-01"] },
  { id: "number", name: "Number with thousands separators", group: "Numbers and IDs", pattern: "^-?\\d{1,3}(?:,\\d{3})*(?:\\.\\d+)?$", flags: "", desc: "Numbers like 1,234,567.89 with commas every three digits.", matches: ["1,234,567.89", "-12", "999"], fails: ["1,23", "12,3456", "1,234."] },
  { id: "card", name: "Card number (format only)", group: "Numbers and IDs", pattern: "^(?:\\d[ -]?){12,18}\\d$", flags: "", desc: "13 to 19 digits, optionally grouped with spaces or hyphens. Checks the shape, not the Luhn checksum.", matches: ["4111 1111 1111 1111", "4111111111111111"], fails: ["4111-1111", "4111 1111 1111 111a"] },
  { id: "phone", name: "Phone number (E.164)", group: "Contact", pattern: "^\\+[1-9]\\d{6,14}$", flags: "", desc: "International numbers in E.164 form: a plus, the country code, then the number, no spaces.", matches: ["+14155552671", "+919876543210"], fails: ["4155552671", "+0123456", "+1 415 555 2671"] },
  { id: "us-zip", name: "US ZIP code", group: "Contact", pattern: "^\\d{5}(?:-\\d{4})?$", flags: "", desc: "Five digits, optionally followed by a hyphen and four more (ZIP+4).", matches: ["94105", "94105-1234"], fails: ["9410", "94105-12"] },
  { id: "uk-postcode", name: "UK postcode", group: "Contact", pattern: "^(?:GIR ?0AA|[A-Z]{1,2}\\d[A-Z\\d]? ?\\d[A-Z]{2})$", flags: "i", desc: "UK postcodes with or without the space, like SW1A 1AA or M1 1AE.", matches: ["SW1A 1AA", "M1 1AE", "ec1a1bb"], fails: ["12345", "SW1A 1A"] },
  { id: "in-pin", name: "India PIN code", group: "Contact", pattern: "^[1-9]\\d{5}$", flags: "", desc: "Six digits that don't start with 0.", matches: ["110001", "560034"], fails: ["011000", "1100011", "11000"] },
  { id: "username", name: "Username", group: "Accounts", pattern: "^[a-zA-Z0-9_]{3,16}$", flags: "", desc: "3 to 16 letters, digits or underscores.", matches: ["ada_99", "Grace"], fails: ["ab", "ada lovelace", "way_too_long_username"] },
  { id: "password", name: "Strong password", group: "Accounts", pattern: "^(?=.*[a-z])(?=.*[A-Z])(?=.*\\d)(?=.*[^A-Za-z\\d]).{12,}$", flags: "", desc: "At least 12 characters with a lowercase letter, an uppercase letter, a digit and a symbol.", matches: ["Tr0ub4dor&3xyz", "Correct-Horse-9"], fails: ["password123", "SHORT1!a", "NoDigitsHere!!"] },
  { id: "jwt", name: "JSON Web Token", group: "Accounts", pattern: "^[A-Za-z0-9_-]+\\.[A-Za-z0-9_-]+\\.[A-Za-z0-9_-]*$", flags: "", desc: "Three base64url parts separated by dots (the signature can be empty for unsigned tokens).", matches: ["eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxIn0.c2ln", "eyJhbGciOiJub25lIn0.eyJ4IjoxfQ."], fails: ["abc.def", "a.b.c.d", "a b.c.d"] },
  { id: "base64", name: "Base64 text", group: "Encoding", pattern: "^(?:[A-Za-z0-9+/]{4})+(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$|^[A-Za-z0-9+/]{2}==$|^[A-Za-z0-9+/]{3}=$", flags: "", desc: "Standard Base64 with correct = padding.", matches: ["SGVsbG8=", "SGVsbG8gd29ybGQ=", "TWFu"], fails: ["SGVsbG8", "abc$", "SGV=sbG8"] },
  { id: "latlng", name: "Latitude, longitude", group: "Location", pattern: "^[-+]?(?:90(?:\\.0+)?|[1-8]?\\d(?:\\.\\d+)?),\\s*[-+]?(?:180(?:\\.0+)?|(?:1[0-7]\\d|[1-9]?\\d)(?:\\.\\d+)?)$", flags: "", desc: "A decimal coordinate pair like 51.5074, -0.1278 within valid ranges.", matches: ["51.5074, -0.1278", "-33.8688,151.2093", "90, 180"], fails: ["91.0, 10", "45, 181", "45 10"] },
  { id: "dup-words", name: "Repeated word", group: "Text", pattern: "\\b(\\w+)\\s+\\1\\b", flags: "gi", desc: "Finds a word typed twice in a row, like “the the”.", matches: ["the the cat", "It is is fine"], fails: ["the cat", "then the"] },
  { id: "trailing-ws", name: "Trailing spaces", group: "Text", pattern: "[ \\t]+$", flags: "gm", desc: "Spaces or tabs at the end of a line.", matches: ["line   ", "tab\t"], fails: ["line", "  indented"] },
  { id: "hashtag", name: "Hashtag", group: "Text", pattern: "(?<![\\p{L}\\p{N}_])#[\\p{L}\\p{N}_]+", flags: "gu", desc: "#tags in any language, but not the # in issue#5.", matches: ["#launch day", "Hello #café"], fails: ["issue#5", "# alone"] },
  { id: "file-ext", name: "File extension", group: "Text", pattern: "\\.([A-Za-z0-9]+)$", flags: "", desc: "The extension at the end of a file name; group 1 holds it without the dot.", matches: ["report.final.pdf", "photo.JPG"], fails: ["README", "archive."] },
];

/* -------------------------------------- URLs -------------------------------------- */

const safeDecode = (s: string) => {
  try {
    return decodeURIComponent(s);
  } catch {
    return s;
  }
};

/** Parse a URL, adding https:// when the scheme is missing (example.com/path). */
export function parseUrlLoose(input: string): { url: URL; assumed: boolean } {
  const t = input.trim();
  if (!t) throw new Error("Paste a URL to start.");
  if (/^[a-z][a-z0-9+.-]*:/i.test(t) && !/^[^:/]+:\d+(\/|$)/.test(t)) {
    try {
      return { url: new URL(t), assumed: false };
    } catch {
      /* fall through */
    }
  }
  try {
    const u = new URL("https://" + t.replace(/^\/\//, ""));
    if (u.hostname.includes(".") || u.hostname === "localhost" || /^\[/.test(u.hostname)) return { url: u, assumed: true };
  } catch {
    /* fall through */
  }
  throw new Error("This doesn't look like a URL. It should look like https://example.com/path.");
}

const DEFAULT_PORTS: Record<string, string> = { "http:": "80", "https:": "443", "ftp:": "21", "ws:": "80", "wss:": "443" };

/** Every part of a URL, decoded for reading. Query parameters are listed one by one. */
export function urlBreakdown(u: URL): { label: string; value: string }[] {
  const rows: { label: string; value: string }[] = [{ label: "Protocol", value: u.protocol.replace(/:$/, "") }];
  if (u.username) rows.push({ label: "Username", value: safeDecode(u.username) });
  if (u.password) rows.push({ label: "Password", value: safeDecode(u.password) });
  rows.push({ label: "Host", value: u.hostname });
  const def = DEFAULT_PORTS[u.protocol];
  if (u.port || def) rows.push({ label: "Port", value: u.port || `${def} (default)` });
  rows.push({ label: "Path", value: safeDecode(u.pathname) });
  if (u.search) {
    rows.push({ label: "Query", value: u.search });
    for (const part of u.search.slice(1).split("&").filter(Boolean)) {
      const eq = part.indexOf("=");
      const k = safeDecode((eq < 0 ? part : part.slice(0, eq)).replace(/\+/g, " "));
      const v = eq < 0 ? "" : safeDecode(part.slice(eq + 1).replace(/\+/g, " "));
      rows.push({ label: `?${k}`, value: v });
    }
  }
  if (u.hash) rows.push({ label: "Fragment", value: safeDecode(u.hash.slice(1)) });
  if (u.origin !== "null") rows.push({ label: "Origin", value: u.origin });
  return rows;
}

/** Remove query parameters from a URL string without re-encoding the ones that stay. */
export function filterQueryString(url: string, drop: (key: string) => boolean): { url: string; removed: string[] } {
  const hashAt = url.indexOf("#");
  const base = hashAt < 0 ? url : url.slice(0, hashAt);
  const hash = hashAt < 0 ? "" : url.slice(hashAt);
  const q = base.indexOf("?");
  if (q < 0) return { url, removed: [] };
  const removed: string[] = [];
  const kept = base
    .slice(q + 1)
    .split("&")
    .filter((p) => {
      if (!p) return false;
      const k = safeDecode(p.split("=")[0].replace(/\+/g, " "));
      if (drop(k)) {
        removed.push(k);
        return false;
      }
      return true;
    });
  return { url: base.slice(0, q) + (kept.length ? "?" + kept.join("&") : "") + hash, removed };
}

const TRACKING_ANYWHERE =
  /^(?:utm_\w+|fbclid|gclid|gclsrc|dclid|gbraid|wbraid|msclkid|yclid|twclid|ttclid|li_fat_id|mc_cid|mc_eid|_ga|_gl|_hsenc|_hsmi|__hssc|__hstc|__hsfp|hsctatracking|mkt_tok|oly_anon_id|oly_enc_id|vero_id|vero_conv|wickedid|rb_clickid|s_cid|ef_id|_openstat|igshid|igsh|guccounter|guce_referrer|guce_referrer_sig|_branch_match_id|_kx|epik|pk_\w+|piwik_\w+|mtm_\w+|matomo_\w+)$/i;
const TRACKING_BY_SITE: [RegExp, RegExp][] = [
  [/(^|\.)(youtube\.com|youtu\.be)$/, /^(si|feature|pp|ab_channel)$/i],
  [/(^|\.)spotify\.com$/, /^(si|context)$/i],
  [/(^|\.)(twitter\.com|x\.com)$/, /^(s|t|ref_src|ref_url)$/i],
  [/(^|\.)linkedin\.com$/, /^(trk|trackingid|lipi|midtoken|midsig|trkemail|refid)$/i],
  [/(^|\.)aliexpress\.\w+$/, /^(spm|scm|algo_pvid|algo_exp_id|pdp_\w+|gatewayadapt)$/i],
  [/(^|\.)instagram\.com$/, /^(igsh|igshid|img_index)$/i],
  [/(^|\.)reddit\.com$/, /^(share_id|utm_\w+|rdt)$/i],
  [/(^|\.)tiktok\.com$/, /^(is_from_webapp|sender_device|web_id|_r|_t)$/i],
];
const REFERRAL = /^(ref|ref_src|ref_url|referrer|source|src|via)$/i;

/** Where a redirect wrapper points, if the URL is one (Google, Facebook, YouTube, Instagram, LinkedIn). */
function unwrapRedirect(u: URL): string | null {
  const host = u.hostname.replace(/^www\./, "");
  const p = u.searchParams;
  if (/^google\.[a-z.]+$/.test(host) && u.pathname === "/url") return p.get("q") || p.get("url");
  if (/^(l|lm)\.facebook\.com$/.test(host) && u.pathname === "/l.php") return p.get("u");
  if (host === "youtube.com" && u.pathname === "/redirect") return p.get("q");
  if (host === "l.instagram.com") return p.get("u");
  if (host === "linkedin.com" && u.pathname.startsWith("/redir/redirect")) return p.get("url");
  return null;
}

/** Strip tracking from one link: unwrap redirects, drop tracking parameters, shorten Amazon product links. */
export function cleanUrl(raw: string, o: { referral?: boolean } = {}): { url: string; removed: string[]; unwrapped: boolean } {
  let u = parseUrlLoose(raw).url;
  let unwrapped = false;
  for (let i = 0; i < 3; i++) {
    const target = unwrapRedirect(u);
    if (!target) break;
    try {
      u = new URL(target);
      unwrapped = true;
    } catch {
      break;
    }
  }
  const host = u.hostname.replace(/^www\./, "");
  const amazon = /(^|\.)amazon\.[a-z.]+$/.test(host) && /\/(?:dp|gp\/product)\/([A-Z0-9]{10})/.exec(u.pathname);
  if (amazon) {
    const removed = [...new Set([...u.searchParams.keys()])];
    return { url: `${u.origin}/dp/${amazon[1]}`, removed, unwrapped };
  }
  const site = TRACKING_BY_SITE.filter(([h]) => h.test(host)).map(([, k]) => k);
  const r = filterQueryString(u.href, (k) => TRACKING_ANYWHERE.test(k) || site.some((re) => re.test(k)) || (Boolean(o.referral) && REFERRAL.test(k)));
  return { ...r, unwrapped };
}

/** Remove utm_ parameters from every link inside a text, leaving everything else untouched. */
export function stripUtm(text: string): { output: string; removed: number; links: number } {
  let removed = 0;
  let links = 0;
  const output = text.replace(/\bhttps?:\/\/[^\s<>"'`)\]]+/gi, (m) => {
    const trail = /[.,;:!?]+$/.exec(m)?.[0] ?? "";
    const url = trail ? m.slice(0, -trail.length) : m;
    const r = filterQueryString(url, (k) => /^utm_/i.test(k));
    if (r.removed.length) links++;
    removed += r.removed.length;
    return r.url + trail;
  });
  return { output, removed, links };
}

/** Add UTM campaign parameters to a URL, replacing any it already has and keeping the fragment last. */
export function buildUtmUrl(base: string, params: Record<string, string>, o: { lower?: boolean; spaces?: "_" | "-" | "%20" } = {}): string {
  const { url } = parseUrlLoose(base);
  const cleaned = filterQueryString(url.href, (k) => /^utm_/i.test(k)).url;
  const hashAt = cleaned.indexOf("#");
  const head = hashAt < 0 ? cleaned : cleaned.slice(0, hashAt);
  const hash = hashAt < 0 ? "" : cleaned.slice(hashAt);
  const add = Object.entries(params)
    .map(([k, v]) => [k, v.trim()] as const)
    .filter(([, v]) => v)
    .map(([k, v]) => {
      let val = o.lower === false ? v : v.toLowerCase();
      const spaces = o.spaces ?? "_";
      if (spaces !== "%20") val = val.replace(/\s+/g, spaces);
      return `${k}=${encodeURIComponent(val)}`;
    });
  if (!add.length) return cleaned;
  return head + (head.includes("?") ? "&" : "?") + add.join("&") + hash;
}

export interface QueryBuildOptions {
  plus?: boolean;
  prefix?: boolean;
  skipEmpty?: boolean;
  sort?: boolean;
}

/** "key = value" lines → an encoded query string. A line with only a key becomes a flag (?debug). */
export function buildQueryString(lines: string, o: QueryBuildOptions = {}): string {
  let pairs = lines
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean)
    .map((l) => {
      const m = /^(.*?)\s*[=:]\s*(.*)$/.exec(l);
      return m ? ([m[1].trim(), m[2]] as [string, string | null]) : ([l, null] as [string, string | null]);
    });
  if (o.skipEmpty) pairs = pairs.filter(([, v]) => v !== "");
  if (o.sort) pairs = [...pairs].sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));
  const enc = (s: string) => (o.plus ? encodeURIComponent(s).replace(/%20/g, "+") : encodeURIComponent(s));
  const q = pairs.map(([k, v]) => (v === null ? enc(k) : `${enc(k)}=${enc(v)}`)).join("&");
  return q && o.prefix !== false ? "?" + q : q;
}

/** A query string or full URL → decoded [key, value] pairs (value null for flags). */
export function parseQueryString(input: string): [string, string | null][] {
  let s = input.trim();
  const q = s.indexOf("?");
  if (q >= 0) s = s.slice(q + 1);
  s = s.replace(/#.*$/, "");
  return s
    .split("&")
    .filter(Boolean)
    .map((p) => {
      const eq = p.indexOf("=");
      const dec = (x: string) => safeDecode(x.replace(/\+/g, " "));
      return eq < 0 ? [dec(p), null] : [dec(p.slice(0, eq)), dec(p.slice(eq + 1))];
    });
}

export interface GitHubParts {
  owner: string;
  repo: string;
  kind: "repo" | "tree" | "blob" | "raw" | "commit" | "issue" | "pull" | "release";
  ref?: string;
  path?: string;
  number?: string;
}

/** Read a GitHub web, raw, clone or SSH URL. */
export function parseGitHubUrl(input: string): GitHubParts {
  const t = input.trim();
  const ssh = /^(?:ssh:\/\/)?git@github\.com[:/]([^/\s]+)\/([^/\s]+?)(?:\.git)?\/?$/.exec(t);
  if (ssh) return { owner: ssh[1], repo: ssh[2], kind: "repo" };
  const { url } = parseUrlLoose(t);
  const host = url.hostname.replace(/^www\./, "");
  const seg = url.pathname.split("/").filter(Boolean).map(safeDecode);
  if (host === "raw.githubusercontent.com") {
    if (seg.length < 4) throw new Error("A raw.githubusercontent.com link needs owner/repo/branch/path.");
    const [owner, repo, ...rest] = seg;
    const ref = rest[0] === "refs" && (rest[1] === "heads" || rest[1] === "tags") ? rest[2] : rest[0];
    const path = (rest[0] === "refs" ? rest.slice(3) : rest.slice(1)).join("/");
    return { owner, repo, kind: "raw", ref, path };
  }
  if (host !== "github.com") throw new Error("That isn't a github.com link.");
  if (seg.length < 2) throw new Error("The link needs an owner and a repository, like github.com/owner/repo.");
  const owner = seg[0];
  const repo = seg[1].replace(/\.git$/, "");
  const [type, ...rest] = seg.slice(2);
  switch (type) {
    case "tree":
    case "blob":
      return { owner, repo, kind: type, ref: rest[0], path: rest.slice(1).join("/") || undefined };
    case "commit":
      return { owner, repo, kind: "commit", ref: rest[0] };
    case "issues":
      return { owner, repo, kind: "issue", number: rest[0] };
    case "pull":
      return { owner, repo, kind: "pull", number: rest[0] };
    case "releases":
      return rest[0] === "tag" ? { owner, repo, kind: "release", ref: rest[1] } : { owner, repo, kind: "repo" };
    case "archive": {
      const m = /^(?:refs\/(?:heads|tags)\/)?(.+?)\.(?:zip|tar\.gz)$/.exec(rest.join("/"));
      return { owner, repo, kind: "tree", ref: m?.[1] };
    }
    default:
      return { owner, repo, kind: "repo" };
  }
}

/** Useful links for a parsed GitHub URL. */
export function gitHubLinks(p: GitHubParts): { label: string; value: string }[] {
  const base = `https://github.com/${p.owner}/${p.repo}`;
  const rows = [
    { label: "Owner", value: p.owner },
    { label: "Repository", value: p.repo },
  ];
  if (p.ref) rows.push({ label: p.kind === "commit" ? "Commit" : p.kind === "release" ? "Tag" : "Branch, tag or commit", value: p.ref });
  if (p.path) rows.push({ label: "Path", value: p.path });
  if (p.number) rows.push({ label: p.kind === "pull" ? "Pull request" : "Issue", value: `#${p.number}` });
  rows.push({ label: "Repository page", value: base }, { label: "Clone (HTTPS)", value: `${base}.git` }, { label: "Clone (SSH)", value: `git@github.com:${p.owner}/${p.repo}.git` });
  if (p.ref && p.path && (p.kind === "blob" || p.kind === "raw")) {
    rows.push(
      { label: "File page", value: `${base}/blob/${p.ref}/${p.path}` },
      { label: "Raw file", value: `https://raw.githubusercontent.com/${p.owner}/${p.repo}/${p.ref}/${p.path}` },
      { label: "CDN (jsDelivr)", value: `https://cdn.jsdelivr.net/gh/${p.owner}/${p.repo}@${p.ref}/${p.path}` }
    );
  } else if (p.ref && p.kind !== "commit") rows.push({ label: "Browse files", value: `${base}/tree/${p.ref}${p.path ? "/" + p.path : ""}` });
  rows.push({ label: "Download ZIP", value: `${base}/archive/${p.ref ?? "HEAD"}.zip` }, { label: "API", value: `https://api.github.com/repos/${p.owner}/${p.repo}` });
  return rows;
}

/* ----------------------------------- User agent ----------------------------------- */

export interface UaInfo {
  browser: string;
  version: string;
  engine: string;
  os: string;
  osVersion: string;
  device: "Desktop" | "Phone" | "Tablet" | "TV" | "Console" | "Bot" | "Script or HTTP client";
  vendor?: string;
  model?: string;
}

const UA_BOTS: [RegExp, string][] = [
  [/Googlebot(?:-\w+)?\/?([\d.]*)/i, "Googlebot"],
  [/bingbot\/?([\d.]*)/i, "Bingbot"],
  [/DuckDuckBot\/?([\d.]*)/i, "DuckDuckBot"],
  [/YandexBot\/?([\d.]*)/i, "YandexBot"],
  [/Baiduspider\/?([\d.]*)/i, "Baiduspider"],
  [/Applebot\/?([\d.]*)/i, "Applebot"],
  [/GPTBot\/?([\d.]*)/i, "GPTBot (OpenAI)"],
  [/ClaudeBot\/?([\d.]*)/i, "ClaudeBot (Anthropic)"],
  [/CCBot\/?([\d.]*)/i, "CCBot (Common Crawl)"],
  [/AhrefsBot\/?([\d.]*)/i, "AhrefsBot"],
  [/SemrushBot\/?([\d.]*)/i, "SemrushBot"],
  [/facebookexternalhit\/?([\d.]*)/i, "Facebook link preview"],
  [/Twitterbot\/?([\d.]*)/i, "X (Twitter) link preview"],
  [/LinkedInBot\/?([\d.]*)/i, "LinkedIn link preview"],
  [/Slackbot(?:-LinkExpanding)?\s?([\d.]*)/i, "Slack link preview"],
  [/Discordbot\/?([\d.]*)/i, "Discord link preview"],
  [/TelegramBot/i, "Telegram link preview"],
  [/WhatsApp\/?([\d.]*)/i, "WhatsApp link preview"],
  [/\b(?:bot|crawler|spider)\b/i, "Unknown bot"],
];
const UA_CLIENTS: [RegExp, string][] = [
  [/^curl\/([\d.]+)/i, "curl"],
  [/^Wget\/([\d.]+)/i, "Wget"],
  [/python-requests\/([\d.]+)/i, "Python requests"],
  [/python-urllib\/([\d.]+)/i, "Python urllib"],
  [/PostmanRuntime\/([\d.]+)/i, "Postman"],
  [/insomnia\/([\d.]+)/i, "Insomnia"],
  [/okhttp\/([\d.]+)/i, "OkHttp"],
  [/axios\/([\d.]+)/i, "Axios"],
  [/node-fetch\/?([\d.]*)/i, "node-fetch"],
  [/^Go-http-client\/([\d.]+)/i, "Go net/http"],
  [/^Java\/([\d._]+)/i, "Java"],
];
const UA_BROWSERS: [RegExp, string][] = [
  [/Edg(?:e|A|iOS)?\/([\d.]+)/, "Microsoft Edge"],
  [/OPR\/([\d.]+)/, "Opera"],
  [/SamsungBrowser\/([\d.]+)/, "Samsung Internet"],
  [/YaBrowser\/([\d.]+)/, "Yandex Browser"],
  [/Vivaldi\/([\d.]+)/, "Vivaldi"],
  [/UCBrowser\/([\d.]+)/, "UC Browser"],
  [/FxiOS\/([\d.]+)/, "Firefox"],
  [/CriOS\/([\d.]+)/, "Chrome"],
  [/Firefox\/([\d.]+)/, "Firefox"],
  [/Chrome\/([\d.]+)/, "Chrome"],
  [/Version\/([\d.]+).*Safari\//, "Safari"],
  [/MSIE ([\d.]+)/, "Internet Explorer"],
  [/Trident\/.*rv:([\d.]+)/, "Internet Explorer"],
];
const WINDOWS: Record<string, string> = { "10.0": "10 or 11", "6.3": "8.1", "6.2": "8", "6.1": "7", "6.0": "Vista", "5.2": "XP", "5.1": "XP" };

/** Read browser, engine, operating system and device type from a User-Agent string. */
export function parseUserAgent(ua: string): UaInfo {
  const s = ua.trim();
  if (!s) throw new Error("Paste a User-Agent string.");
  const os = (): Pick<UaInfo, "os" | "osVersion" | "vendor" | "model"> => {
    let m: RegExpExecArray | null;
    if ((m = /Windows NT ([\d.]+)/.exec(s))) return { os: "Windows", osVersion: WINDOWS[m[1]] ?? m[1] };
    if ((m = /(iPhone|iPad|iPod)(?:.*?OS ([\d_]+))?/.exec(s))) return { os: m[1] === "iPad" ? "iPadOS" : "iOS", osVersion: (m[2] ?? "").replace(/_/g, "."), vendor: "Apple", model: m[1] };
    if ((m = /Android ([\d.]+)/.exec(s))) {
      const model = /Android [\d.]+;(?: [a-z]{2}[-_][a-zA-Z]{2};)? ([^;)]+?)(?: Build\/[^;)]*)?[;)]/.exec(s)?.[1]?.trim();
      const vendor = !model || model === "K" ? undefined : /^SM-|^GT-|Galaxy/i.test(model) ? "Samsung" : /^Pixel/i.test(model) ? "Google" : /^(Redmi|Mi |M2|22|23)/.test(model) ? "Xiaomi" : /^(CPH|OPPO)/i.test(model) ? "OPPO" : /^(RMX)/i.test(model) ? "realme" : /^(V2|vivo)/i.test(model) ? "vivo" : /OnePlus|^(NE|KB|LE|IN|HD|GM)2/i.test(model) ? "OnePlus" : undefined;
      return { os: "Android", osVersion: m[1], vendor, model: model === "K" ? undefined : model };
    }
    if ((m = /CrOS \S+ ([\d.]+)/.exec(s))) return { os: "ChromeOS", osVersion: m[1] };
    if ((m = /Mac OS X ([\d_.]+)/.exec(s))) return { os: "macOS", osVersion: m[1].replace(/_/g, "."), vendor: "Apple" };
    if (/Macintosh/.test(s)) return { os: "macOS", osVersion: "", vendor: "Apple" };
    if (/PlayStation|Xbox|Nintendo/i.test(s)) return { os: /PlayStation/i.test(s) ? "PlayStation" : /Xbox/i.test(s) ? "Xbox" : "Nintendo", osVersion: "" };
    if (/Tizen/.test(s)) return { os: "Tizen", osVersion: "" };
    if (/Web0S|webOS/.test(s)) return { os: "webOS", osVersion: "" };
    if (/Linux/.test(s)) return { os: "Linux", osVersion: "" };
    return { os: "Unknown", osVersion: "" };
  };
  for (const [re, name] of UA_BOTS) {
    const m = re.exec(s);
    if (m) return { browser: name, version: m[1] ?? "", engine: "", ...os(), device: "Bot" };
  }
  for (const [re, name] of UA_CLIENTS) {
    const m = re.exec(s);
    if (m) return { browser: name, version: m[1] ?? "", engine: "", os: "", osVersion: "", device: "Script or HTTP client" };
  }
  let browser = "Unknown";
  let version = "";
  for (const [re, name] of UA_BROWSERS) {
    const m = re.exec(s);
    if (m) {
      browser = name;
      version = m[1];
      break;
    }
  }
  const o = os();
  const ios = o.os === "iOS" || o.os === "iPadOS";
  const engine = ios ? "WebKit" : /Trident/.test(s) ? "Trident" : /Edge\/\d/.test(s) ? "EdgeHTML" : /Chrome\/|Chromium/.test(s) ? "Blink" : /Gecko\/\d/.test(s) && /Firefox|rv:/.test(s) ? "Gecko" : /AppleWebKit/.test(s) ? "WebKit" : "Unknown";
  const device: UaInfo["device"] = /PlayStation|Xbox|Nintendo/i.test(s)
    ? "Console"
    : /SmartTV|SMART-TV|Tizen|Web0S|webOS|BRAVIA|AppleTV|CrKey/i.test(s)
      ? "TV"
      : /iPad|Tablet|PlayBook|Silk/i.test(s) || (/Android/.test(s) && !/Mobile/.test(s))
        ? "Tablet"
        : /Mobi|iPhone|iPod|Android.*Mobile|Windows Phone/i.test(s)
          ? "Phone"
          : "Desktop";
  return { browser, version, engine, ...o, device };
}

/** The parsed fields as labelled rows, skipping empty ones. */
export function uaRows(i: UaInfo): { label: string; value: string }[] {
  return [
    { label: i.device === "Bot" ? "Bot" : i.device === "Script or HTTP client" ? "Client" : "Browser", value: i.browser },
    { label: "Version", value: i.version },
    { label: "Engine", value: i.engine },
    { label: "Operating system", value: i.os },
    { label: "OS version", value: i.osVersion },
    { label: "Device type", value: i.device },
    { label: "Vendor", value: i.vendor ?? "" },
    { label: "Model", value: i.model ?? "" },
  ].filter((r) => r.value);
}

/* ---------------------------------- MIME types ------------------------------------ */

const MIME_PAIRS =
  "html text/html|htm text/html|css text/css|js text/javascript|mjs text/javascript|json application/json|jsonld application/ld+json|map application/json|xml application/xml|xhtml application/xhtml+xml|txt text/plain|md text/markdown|csv text/csv|tsv text/tab-separated-values|ics text/calendar|vcf text/vcard|rtf application/rtf|yaml application/yaml|yml application/yaml|toml application/toml|wasm application/wasm|webmanifest application/manifest+json|" +
  "png image/png|jpg image/jpeg|jpeg image/jpeg|jfif image/jpeg|gif image/gif|webp image/webp|avif image/avif|heic image/heic|heif image/heif|jxl image/jxl|apng image/apng|bmp image/bmp|ico image/vnd.microsoft.icon|svg image/svg+xml|tif image/tiff|tiff image/tiff|psd image/vnd.adobe.photoshop|" +
  "mp3 audio/mpeg|wav audio/wav|ogg audio/ogg|oga audio/ogg|opus audio/opus|flac audio/flac|aac audio/aac|m4a audio/mp4|weba audio/webm|mid audio/midi|midi audio/midi|" +
  "mp4 video/mp4|m4v video/x-m4v|webm video/webm|ogv video/ogg|mov video/quicktime|avi video/x-msvideo|mkv video/x-matroska|mpeg video/mpeg|mpg video/mpeg|3gp video/3gpp|ts video/mp2t|m3u8 application/vnd.apple.mpegurl|mpd application/dash+xml|" +
  "woff font/woff|woff2 font/woff2|ttf font/ttf|otf font/otf|eot application/vnd.ms-fontobject|" +
  "pdf application/pdf|doc application/msword|docx application/vnd.openxmlformats-officedocument.wordprocessingml.document|xls application/vnd.ms-excel|xlsx application/vnd.openxmlformats-officedocument.spreadsheetml.sheet|ppt application/vnd.ms-powerpoint|pptx application/vnd.openxmlformats-officedocument.presentationml.presentation|odt application/vnd.oasis.opendocument.text|ods application/vnd.oasis.opendocument.spreadsheet|odp application/vnd.oasis.opendocument.presentation|epub application/epub+zip|pages application/vnd.apple.pages|key application/vnd.apple.keynote|numbers application/vnd.apple.numbers|" +
  "zip application/zip|gz application/gzip|tgz application/gzip|tar application/x-tar|bz2 application/x-bzip2|xz application/x-xz|7z application/x-7z-compressed|rar application/vnd.rar|zst application/zstd|" +
  "exe application/vnd.microsoft.portable-executable|msi application/x-msi|dmg application/x-apple-diskimage|apk application/vnd.android.package-archive|deb application/vnd.debian.binary-package|rpm application/x-rpm|jar application/java-archive|bin application/octet-stream|iso application/x-iso9660-image|" +
  "sh application/x-sh|php application/x-httpd-php|py text/x-python|sql application/sql|pem application/x-pem-file|crt application/x-x509-ca-cert|cer application/pkix-cert|p12 application/x-pkcs12|" +
  "gpx application/gpx+xml|kml application/vnd.google-earth.kml+xml|kmz application/vnd.google-earth.kmz|geojson application/geo+json|glb model/gltf-binary|gltf model/gltf+json|stl model/stl|obj model/obj|usdz model/vnd.usdz+zip";
export const MIME_BY_EXT: Record<string, string> = Object.fromEntries(MIME_PAIRS.split("|").map((p) => p.split(" ") as [string, string]));

/** Look up one extension, file name or MIME type (wildcards like image/* work). */
export function mimeLookup(q: string): { query: string; results: string[]; kind: "ext" | "mime" } {
  const t = q.trim().toLowerCase();
  if (t.includes("/")) {
    const mime = t.split(";")[0].trim();
    const star = mime.endsWith("/*") ? mime.slice(0, -1) : null;
    const exts = Object.entries(MIME_BY_EXT)
      .filter(([, m]) => (star ? m.startsWith(star) : m === mime))
      .map(([e]) => (star ? `.${e} (${MIME_BY_EXT[e]})` : "." + e));
    return { query: q.trim(), results: exts, kind: "mime" };
  }
  const ext = t.includes(".") ? t.slice(t.lastIndexOf(".") + 1) : t;
  return { query: q.trim(), results: MIME_BY_EXT[ext] ? [MIME_BY_EXT[ext]] : [], kind: "ext" };
}

/* --------------------------------- HTTP reference --------------------------------- */

export interface RefEntry {
  key: string;
  title: string;
  group: string;
  desc: string;
  example?: string;
}

const STATUS_ROWS =
  "100|Continue|The server got the request headers; the client can send the body.\n" +
  "101|Switching Protocols|The server agrees to change protocol, usually to WebSocket.\n" +
  "102|Processing|WebDAV: the request is still being worked on.\n" +
  "103|Early Hints|Preload hints sent before the real response, so the browser can start fetching CSS and fonts.\n" +
  "200|OK|The request worked. The body holds the result.\n" +
  "201|Created|A new resource was created. The Location header usually says where.\n" +
  "202|Accepted|The request was accepted for processing later, for example a queued job.\n" +
  "203|Non-Authoritative Information|The response was changed by a proxy.\n" +
  "204|No Content|It worked and there is nothing to send back. Common after DELETE or a saved form.\n" +
  "205|Reset Content|It worked; the client should clear the form.\n" +
  "206|Partial Content|Only the requested byte range is sent. Used for video seeking and resumed downloads.\n" +
  "207|Multi-Status|WebDAV: several results for several resources.\n" +
  "208|Already Reported|WebDAV: members already listed earlier in the response.\n" +
  "226|IM Used|The response is a delta applied to the current version.\n" +
  "300|Multiple Choices|Several versions are available; the client should pick one.\n" +
  "301|Moved Permanently|The page has a new permanent address. Browsers and search engines update to it. May turn POST into GET.\n" +
  "302|Found|A temporary redirect. Browsers usually turn a POST into a GET when following it.\n" +
  "303|See Other|Go to another URL with GET, typically after a form submission.\n" +
  "304|Not Modified|The cached copy is still good; no body is sent.\n" +
  "305|Use Proxy|Deprecated. Not used by browsers.\n" +
  "307|Temporary Redirect|A temporary redirect that keeps the method and body (a POST stays a POST).\n" +
  "308|Permanent Redirect|A permanent redirect that keeps the method and body.\n" +
  "400|Bad Request|The server couldn't understand the request: bad syntax, invalid JSON or missing fields.\n" +
  "401|Unauthorized|You need to sign in, or the credentials sent were wrong. Despite the name, it means unauthenticated.\n" +
  "402|Payment Required|Reserved; some APIs use it when a plan or quota needs paying for.\n" +
  "403|Forbidden|The server knows who you are and won't allow this.\n" +
  "404|Not Found|Nothing exists at this address.\n" +
  "405|Method Not Allowed|The URL exists but not for this method (for example POST to a read-only page). The Allow header lists valid ones.\n" +
  "406|Not Acceptable|The server can't produce any format listed in the Accept header.\n" +
  "407|Proxy Authentication Required|Sign in to the proxy first.\n" +
  "408|Request Timeout|The client took too long to send the request.\n" +
  "409|Conflict|The request conflicts with the current state, like an edit to an outdated version or a duplicate.\n" +
  "410|Gone|The resource was deleted on purpose and won't come back.\n" +
  "411|Length Required|The server needs a Content-Length header.\n" +
  "412|Precondition Failed|An If-Match or If-Unmodified-Since condition wasn't met.\n" +
  "413|Content Too Large|The request body is bigger than the server accepts, often a file upload limit.\n" +
  "414|URI Too Long|The URL is longer than the server accepts. Send the data in the body instead.\n" +
  "415|Unsupported Media Type|The body's Content-Type isn't accepted, such as form data sent to a JSON-only API.\n" +
  "416|Range Not Satisfiable|The requested byte range is outside the file.\n" +
  "417|Expectation Failed|The server can't meet the Expect header.\n" +
  "418|I'm a teapot|An April Fools' joke from 1998, kept by some servers for fun.\n" +
  "421|Misdirected Request|The request reached a server that can't answer for this host.\n" +
  "422|Unprocessable Content|The syntax is fine but the data is invalid, like a validation error.\n" +
  "423|Locked|WebDAV: the resource is locked.\n" +
  "424|Failed Dependency|WebDAV: an earlier request this one depends on failed.\n" +
  "425|Too Early|The server won't risk processing a request that might be replayed.\n" +
  "426|Upgrade Required|Switch to another protocol, named in the Upgrade header.\n" +
  "428|Precondition Required|The server needs a conditional request (If-Match) to avoid lost updates.\n" +
  "429|Too Many Requests|Rate limit hit. Retry-After says how long to wait.\n" +
  "431|Request Header Fields Too Large|The headers are too big, often because of too many or too large cookies.\n" +
  "451|Unavailable For Legal Reasons|Blocked for legal reasons, such as a court order.\n" +
  "500|Internal Server Error|Something broke on the server. Its logs say what.\n" +
  "501|Not Implemented|The server doesn't support this method at all.\n" +
  "502|Bad Gateway|A proxy or load balancer got a bad answer from the server behind it.\n" +
  "503|Service Unavailable|The server is overloaded or down for maintenance. Retry-After may say when to come back.\n" +
  "504|Gateway Timeout|A proxy or load balancer waited too long for the server behind it.\n" +
  "505|HTTP Version Not Supported|The server doesn't support this HTTP version.\n" +
  "506|Variant Also Negotiates|A content negotiation configuration error on the server.\n" +
  "507|Insufficient Storage|WebDAV: the server is out of space.\n" +
  "508|Loop Detected|WebDAV: an infinite loop was found while processing.\n" +
  "510|Not Extended|Further extensions are required. Rarely used.\n" +
  "511|Network Authentication Required|Sign in to the network first, like hotel or airport Wi-Fi.";

const STATUS_GROUPS: Record<string, string> = { "1": "1xx Information", "2": "2xx Success", "3": "3xx Redirect", "4": "4xx Client error", "5": "5xx Server error" };
export const HTTP_STATUS: RefEntry[] = STATUS_ROWS.split("\n").map((l) => {
  const [key, title, desc] = l.split("|");
  return { key, title, desc, group: STATUS_GROUPS[key[0]] };
});

const HEADER_ROWS =
  "Accept|Request|Formats the client can handle, in order of preference.|Accept: application/json, text/html;q=0.9\n" +
  "Accept-Encoding|Request|Compression the client understands. The server answers with Content-Encoding.|Accept-Encoding: gzip, br, zstd\n" +
  "Accept-Language|Request|Preferred languages, used to pick a translation.|Accept-Language: en-GB, en;q=0.8, hi;q=0.6\n" +
  "Authorization|Request|Credentials for the request, most often a bearer token or Basic username:password.|Authorization: Bearer eyJhbGciOi…\n" +
  "Cookie|Request|Cookies the browser stored for this site, sent with each request.|Cookie: session=abc123; theme=dark\n" +
  "Host|Request|The domain being requested. Required in HTTP/1.1; lets one server host many sites.|Host: api.example.com\n" +
  "If-Match|Request|Only act if the resource's ETag still matches, which prevents overwriting someone else's change.|If-Match: \"33a64df5\"\n" +
  "If-Modified-Since|Request|Send the body only if it changed after this date; otherwise expect 304.|If-Modified-Since: Wed, 21 Oct 2025 07:28:00 GMT\n" +
  "If-None-Match|Request|Send the body only if the ETag differs; otherwise expect 304 Not Modified.|If-None-Match: \"33a64df5\"\n" +
  "Origin|Request|The site that started the request. Servers check it for CORS and CSRF.|Origin: https://app.example.com\n" +
  "Range|Request|Ask for part of a file, for video seeking and resumable downloads.|Range: bytes=0-1023\n" +
  "Referer|Request|The page the request came from (the misspelling is in the standard).|Referer: https://example.com/pricing\n" +
  "User-Agent|Request|Identifies the browser or program making the request.|User-Agent: Mozilla/5.0 (Windows NT 10.0; Win64; x64) …\n" +
  "X-Forwarded-For|Request|The original client IP when a request passes through proxies or a load balancer.|X-Forwarded-For: 203.0.113.7, 10.0.0.2\n" +
  "Content-Type|Content|The format of the body. Include the charset for text.|Content-Type: application/json; charset=utf-8\n" +
  "Content-Length|Content|Size of the body in bytes.|Content-Length: 348\n" +
  "Content-Encoding|Content|How the body is compressed.|Content-Encoding: br\n" +
  "Content-Disposition|Content|Whether to show the body or download it, and the file name to use.|Content-Disposition: attachment; filename=\"report.pdf\"\n" +
  "Content-Language|Content|The language of the body.|Content-Language: en-GB\n" +
  "Transfer-Encoding|Content|How the body is sent, chunked when the length isn't known in advance (HTTP/1.1).|Transfer-Encoding: chunked\n" +
  "Location|Response|Where to go next: the target of a redirect, or the URL of something just created.|Location: https://example.com/new-page\n" +
  "Retry-After|Response|How long to wait before trying again, after 429 or 503.|Retry-After: 120\n" +
  "Server|Response|The server software. Often hidden or shortened for security.|Server: nginx\n" +
  "Set-Cookie|Response|Stores a cookie in the browser. Add Secure, HttpOnly and SameSite for session cookies.|Set-Cookie: session=abc123; Path=/; Secure; HttpOnly; SameSite=Lax\n" +
  "Allow|Response|Methods the resource supports, sent with 405.|Allow: GET, HEAD, OPTIONS\n" +
  "Link|Response|Related resources, such as preload hints or pagination links.|Link: </app.css>; rel=preload; as=style\n" +
  "Vary|Response|Which request headers change the response, so caches store separate copies.|Vary: Accept-Encoding, Accept-Language\n" +
  "WWW-Authenticate|Response|How to authenticate, sent with 401.|WWW-Authenticate: Bearer realm=\"api\"\n" +
  "Cache-Control|Caching|How long and where a response may be cached. The main caching header.|Cache-Control: public, max-age=31536000, immutable\n" +
  "Age|Caching|Seconds the response has been in a shared cache.|Age: 3600\n" +
  "ETag|Caching|A version tag for the resource, used for revalidation and safe updates.|ETag: \"33a64df5\"\n" +
  "Expires|Caching|An absolute expiry date. Cache-Control max-age takes priority when both are sent.|Expires: Wed, 21 Oct 2026 07:28:00 GMT\n" +
  "Last-Modified|Caching|When the resource last changed, for If-Modified-Since checks.|Last-Modified: Tue, 14 Oct 2025 10:00:00 GMT\n" +
  "Access-Control-Allow-Origin|CORS|Which other sites may read this response from the browser.|Access-Control-Allow-Origin: https://app.example.com\n" +
  "Access-Control-Allow-Methods|CORS|Methods allowed for cross-site requests, in a preflight response.|Access-Control-Allow-Methods: GET, POST, PUT, DELETE\n" +
  "Access-Control-Allow-Headers|CORS|Request headers allowed in cross-site requests.|Access-Control-Allow-Headers: Content-Type, Authorization\n" +
  "Access-Control-Allow-Credentials|CORS|Whether cookies and auth may be sent cross-site. Can't be combined with Allow-Origin *.|Access-Control-Allow-Credentials: true\n" +
  "Access-Control-Expose-Headers|CORS|Response headers that page scripts may read.|Access-Control-Expose-Headers: X-Request-Id\n" +
  "Access-Control-Max-Age|CORS|How long the browser may cache a preflight result, in seconds.|Access-Control-Max-Age: 600\n" +
  "Access-Control-Request-Method|CORS|Sent by the browser in a preflight: the method it wants to use.|Access-Control-Request-Method: PUT\n" +
  "Strict-Transport-Security|Security|Tells browsers to use HTTPS only for this site, for the given time.|Strict-Transport-Security: max-age=63072000; includeSubDomains; preload\n" +
  "Content-Security-Policy|Security|Which sources of scripts, styles, images and frames the page may load. The strongest defence against XSS.|Content-Security-Policy: default-src 'self'; img-src 'self' data:\n" +
  "X-Content-Type-Options|Security|nosniff stops browsers guessing a different type than Content-Type says.|X-Content-Type-Options: nosniff\n" +
  "X-Frame-Options|Security|Whether other sites may show this page in a frame. CSP frame-ancestors is the modern way.|X-Frame-Options: DENY\n" +
  "Referrer-Policy|Security|How much of the URL is sent as Referer to other sites.|Referrer-Policy: strict-origin-when-cross-origin\n" +
  "Permissions-Policy|Security|Which browser features (camera, microphone, location) the page and its frames may use.|Permissions-Policy: camera=(), microphone=(), geolocation=()\n" +
  "Cross-Origin-Opener-Policy|Security|Isolates the page from windows it opens, needed for some powerful features.|Cross-Origin-Opener-Policy: same-origin\n" +
  "Cross-Origin-Resource-Policy|Security|Which sites may embed this resource.|Cross-Origin-Resource-Policy: same-site";

export const HTTP_HEADERS: RefEntry[] = HEADER_ROWS.split("\n").map((l) => {
  const [key, group, desc, example] = l.split("|");
  return { key, title: key, group, desc, example };
});

/* ------------------------------------- IPv4 ---------------------------------------- */

/** Dotted-quad IPv4 → unsigned 32-bit number. Leading zeros are refused (some systems read them as octal). */
export function parseIPv4(s: string): number {
  const t = s.trim();
  const m = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(t);
  if (!m) throw new Error(`“${t}” isn't an IPv4 address like 192.168.1.10.`);
  const p = m.slice(1).map((x) => {
    if (x.length > 1 && x[0] === "0") throw new Error(`“${x}” in ${t} has a leading zero, which some systems read as octal. Write ${Number(x)}.`);
    if (Number(x) > 255) throw new Error(`${x} in ${t} is bigger than 255.`);
    return Number(x);
  });
  return p[0] * 16777216 + p[1] * 65536 + p[2] * 256 + p[3];
}
export const ipv4ToString = (n: number) => [n >>> 24, (n >>> 16) & 255, (n >>> 8) & 255, n & 255].join(".");
export const maskOf = (p: number) => (p === 0 ? 0 : (0xffffffff << (32 - p)) >>> 0);

/** A netmask → its prefix length; refuses masks whose 1 bits aren't contiguous. */
export function prefixFromMask(mask: number): number {
  const inv = ~mask >>> 0;
  if ((inv & (inv + 1)) !== 0) throw new Error("That netmask isn't valid: its 1 bits must be contiguous, like 255.255.255.0.");
  return 32 - Math.log2(inv + 1);
}

/** "192.168.1.10/24", "192.168.1.10 255.255.255.0" or a bare address (/32). */
export function parseIPv4Cidr(s: string): { ip: number; prefix: number } {
  const t = s.trim();
  let m = /^(\S+?)\s*\/\s*(\d{1,2})$/.exec(t);
  if (m) {
    const prefix = Number(m[2]);
    if (prefix > 32) throw new Error(`/${prefix} is too long: IPv4 prefixes go from /0 to /32.`);
    return { ip: parseIPv4(m[1]), prefix };
  }
  m = /^(\S+)\s+(\d+\.\d+\.\d+\.\d+)$/.exec(t);
  if (m) return { ip: parseIPv4(m[1]), prefix: prefixFromMask(parseIPv4(m[2])) };
  return { ip: parseIPv4(t), prefix: 32 };
}

const IPV4_SCOPES: [string, string][] = [
  ["255.255.255.255/32", "Broadcast"],
  ["0.0.0.0/8", "“This network” (not routable)"],
  ["10.0.0.0/8", "Private (RFC 1918)"],
  ["100.64.0.0/10", "Carrier-grade NAT (RFC 6598)"],
  ["127.0.0.0/8", "Loopback"],
  ["169.254.0.0/16", "Link-local"],
  ["172.16.0.0/12", "Private (RFC 1918)"],
  ["192.0.2.0/24", "Documentation (TEST-NET-1)"],
  ["192.168.0.0/16", "Private (RFC 1918)"],
  ["198.18.0.0/15", "Benchmarking"],
  ["198.51.100.0/24", "Documentation (TEST-NET-2)"],
  ["203.0.113.0/24", "Documentation (TEST-NET-3)"],
  ["224.0.0.0/4", "Multicast"],
  ["240.0.0.0/4", "Reserved"],
];

/** What kind of address this is: private, loopback, documentation, multicast or public. */
export function ipv4Scope(ip: number): string {
  for (const [cidr, label] of IPV4_SCOPES) {
    const { ip: net, prefix } = parseIPv4Cidr(cidr);
    const mk = maskOf(prefix);
    if (((ip & mk) >>> 0) === ((net & mk) >>> 0)) return label;
  }
  return "Public";
}

export interface SubnetInfo {
  network: number;
  broadcast: number;
  first: number;
  last: number;
  hosts: number;
  size: number;
  mask: number;
  wildcard: number;
  prefix: number;
}

/** Network, broadcast and host range for an address and prefix (RFC 3021 for /31, single host for /32). */
export function subnetInfo(ip: number, prefix: number): SubnetInfo {
  const mask = maskOf(prefix);
  const network = (ip & mask) >>> 0;
  const size = 2 ** (32 - prefix);
  const broadcast = network + size - 1;
  const hosts = prefix === 32 ? 1 : prefix === 31 ? 2 : size - 2;
  const first = prefix >= 31 ? network : network + 1;
  const last = prefix >= 31 ? broadcast : broadcast - 1;
  return { network, broadcast, first, last, hosts, size, mask, wildcard: ~mask >>> 0, prefix };
}

export const bin32 = (n: number) => n.toString(2).padStart(32, "0").replace(/(.{8})(?!$)/g, "$1.");

/** Divide a network into equal smaller subnets. */
export function splitCidr(ip: number, prefix: number, newPrefix: number, limit = 1024): { subnets: SubnetInfo[]; total: number } {
  if (!Number.isInteger(newPrefix) || newPrefix > 32) throw new Error("The new prefix must be a whole number up to /32.");
  if (newPrefix <= prefix) throw new Error(`The new prefix must be longer than /${prefix} (a bigger number) to make smaller subnets.`);
  const total = 2 ** (newPrefix - prefix);
  const size = 2 ** (32 - newPrefix);
  const base = (ip & maskOf(prefix)) >>> 0;
  const subnets: SubnetInfo[] = [];
  for (let i = 0; i < Math.min(total, limit); i++) subnets.push(subnetInfo(base + i * size, newPrefix));
  return { subnets, total };
}

/** The smallest list of CIDR blocks that exactly covers a range of IPv4 addresses. */
export function rangeToCidrs(start: number, end: number): string[] {
  if (start > end) throw new Error("The first address of the range is after the last one.");
  const out: string[] = [];
  let cur = start;
  while (cur <= end) {
    let p = 32;
    while (p > 0) {
      const size = 2 ** (33 - p);
      if (cur % size !== 0 || cur + size - 1 > end) break;
      p--;
    }
    out.push(`${ipv4ToString(cur)}/${p}`);
    cur += 2 ** (32 - p);
  }
  return out;
}

/** Read an IPv4 address written as dotted decimal, an integer, hex, binary or IPv4-mapped IPv6. */
export function anyToIPv4(s: string): number {
  const t = s.trim();
  let m: RegExpExecArray | null;
  if (/^[01]{32}$/.test(t) || /^[01]{8}(\.[01]{8}){3}$/.test(t)) return parseInt(t.replace(/\./g, ""), 2);
  if (/^\d+\.\d+\.\d+\.\d+$/.test(t)) return parseIPv4(t);
  if ((m = /^::ffff:(\d+\.\d+\.\d+\.\d+)$/i.exec(t))) return parseIPv4(m[1]);
  if ((m = /^::ffff:([0-9a-f]{1,4}):([0-9a-f]{1,4})$/i.exec(t))) return parseInt(m[1], 16) * 65536 + parseInt(m[2], 16);
  if (/^0x[0-9a-f]{1,8}$/i.test(t)) return parseInt(t, 16);
  if (/^\d{1,10}$/.test(t) && Number(t) <= 4294967295) return Number(t);
  throw new Error(`Couldn't read “${t}”. Use 192.168.1.10, 3232235786, 0xC0A8010A, binary or ::ffff:192.168.1.10.`);
}

/** Every common way of writing an IPv4 address. */
export function ipv4Forms(n: number): { label: string; value: string }[] {
  const o = [n >>> 24, (n >>> 16) & 255, (n >>> 8) & 255, n & 255];
  const hex = n.toString(16).padStart(8, "0");
  return [
    { label: "Dotted decimal", value: ipv4ToString(n) },
    { label: "Integer", value: String(n) },
    { label: "Hex", value: "0x" + hex.toUpperCase() },
    { label: "Dotted hex", value: o.map((x) => x.toString(16).padStart(2, "0")).join(".") },
    { label: "Binary", value: o.map((x) => x.toString(2).padStart(8, "0")).join(".") },
    { label: "Dotted octal", value: o.map((x) => "0" + x.toString(8)).join(".") },
    { label: "IPv4-mapped IPv6", value: `::ffff:${ipv4ToString(n)}` },
    { label: "IPv4-mapped IPv6 (hex)", value: `::ffff:${parseInt(hex.slice(0, 4), 16).toString(16)}:${parseInt(hex.slice(4), 16).toString(16)}` },
    { label: "6to4 prefix", value: `2002:${hex.slice(0, 4)}:${hex.slice(4)}::/48` },
    { label: "Reverse DNS", value: `${[...o].reverse().join(".")}.in-addr.arpa` },
    { label: "Address type", value: ipv4Scope(n) },
  ];
}

/* ------------------------------------- IPv6 ---------------------------------------- */

/** An IPv6 address (with ::, embedded IPv4, brackets or a %zone) → 128-bit BigInt. */
export function parseIPv6(s: string): bigint {
  let t = s.trim().replace(/^\[|\]$/g, "").split("%")[0];
  if (!t) throw new Error("Type an IPv6 address like 2001:db8::1.");
  const v4 = /(\d+\.\d+\.\d+\.\d+)$/.exec(t);
  if (v4) {
    const n = parseIPv4(v4[1]);
    t = t.slice(0, -v4[1].length) + (n >>> 16).toString(16) + ":" + (n & 0xffff).toString(16);
  }
  const halves = t.split("::");
  if (halves.length > 2) throw new Error("An IPv6 address can contain :: only once.");
  const head = halves[0] ? halves[0].split(":") : [];
  const tail = halves.length === 2 && halves[1] ? halves[1].split(":") : [];
  if (halves.length === 1 && head.length !== 8) throw new Error(`An IPv6 address needs 8 groups (or :: to skip zeros); this has ${head.length}.`);
  if (halves.length === 2 && head.length + tail.length > 7) throw new Error("Too many groups for an address that uses ::.");
  const groups = halves.length === 2 ? [...head, ...Array(8 - head.length - tail.length).fill("0"), ...tail] : head;
  return groups.reduce((acc, g) => {
    if (!/^[0-9a-f]{1,4}$/i.test(g)) throw new Error(`“${g}” isn't a valid group: each group is 1 to 4 hex digits.`);
    return (acc << 16n) | BigInt(parseInt(g, 16));
  }, 0n);
}

const ipv6Groups = (n: bigint) => Array.from({ length: 8 }, (_, i) => Number((n >> BigInt(112 - i * 16)) & 0xffffn));
export const expandIPv6 = (n: bigint) => ipv6Groups(n).map((g) => g.toString(16).padStart(4, "0")).join(":");

/** Canonical short form (RFC 5952): lowercase, no leading zeros, the longest zero run as ::. */
export function compressIPv6(n: bigint): string {
  const g = ipv6Groups(n);
  if (g.slice(0, 5).every((x) => x === 0) && g[5] === 0xffff) return `::ffff:${ipv4ToString(Number(n & 0xffffffffn))}`;
  let bestStart = -1;
  let bestLen = 0;
  for (let i = 0; i < 8; ) {
    if (g[i] !== 0) {
      i++;
      continue;
    }
    let j = i;
    while (j < 8 && g[j] === 0) j++;
    if (j - i > bestLen && j - i >= 2) {
      bestStart = i;
      bestLen = j - i;
    }
    i = j;
  }
  const hex = g.map((x) => x.toString(16));
  if (bestStart < 0) return hex.join(":");
  return hex.slice(0, bestStart).join(":") + "::" + hex.slice(bestStart + bestLen).join(":");
}

const IPV6_SCOPES: [string, number, string][] = [
  ["::", 128, "Unspecified"],
  ["::1", 128, "Loopback"],
  ["::ffff:0:0", 96, "IPv4-mapped"],
  ["64:ff9b::", 96, "IPv4/IPv6 translation (NAT64)"],
  ["100::", 64, "Discard"],
  ["2001:db8::", 32, "Documentation"],
  ["2001::", 32, "Teredo tunnel"],
  ["2002::", 16, "6to4"],
  ["fc00::", 7, "Unique local (private)"],
  ["fe80::", 10, "Link-local"],
  ["ff00::", 8, "Multicast"],
  ["2000::", 3, "Global unicast (public)"],
];
const mask6 = (p: number) => (p === 0 ? 0n : ((1n << 128n) - 1n) ^ ((1n << BigInt(128 - p)) - 1n));
export const ipv6Scope = (n: bigint) => IPV6_SCOPES.find(([a, p]) => (n & mask6(p)) === (parseIPv6(a) & mask6(p)))?.[2] ?? "Reserved";

/** Network, range and address count for an IPv6 address and prefix. */
export function ipv6Info(input: string): { label: string; value: string }[] {
  const m = /^(.+?)(?:\/(\d{1,3}))?$/.exec(input.trim());
  const n = parseIPv6(m![1]);
  const prefix = m![2] === undefined ? 128 : Number(m![2]);
  if (prefix > 128) throw new Error(`/${prefix} is too long: IPv6 prefixes go from /0 to /128.`);
  const mk = mask6(prefix);
  const net = n & mk;
  const last = net | (((1n << 128n) - 1n) ^ mk);
  const count = 1n << BigInt(128 - prefix);
  const rows = [
    { label: "Compressed", value: compressIPv6(n) },
    { label: "Expanded", value: expandIPv6(n) },
    { label: "Prefix length", value: `/${prefix}` },
    { label: "Network", value: `${compressIPv6(net)}/${prefix}` },
    { label: "First address", value: compressIPv6(net) },
    { label: "Last address", value: compressIPv6(last) },
    { label: "Addresses", value: prefix >= 64 ? count.toLocaleString("en-US") : `2^${128 - prefix} (${count.toLocaleString("en-US")})` },
    { label: "Address type", value: ipv6Scope(n) },
    { label: "Reverse DNS", value: `${expandIPv6(n).replace(/:/g, "").split("").reverse().join(".")}.ip6.arpa` },
  ];
  if (prefix <= 64 && prefix % 4 === 0) rows.splice(7, 0, { label: "/64 subnets", value: (1n << BigInt(64 - prefix)).toLocaleString("en-US") });
  if (ipv6Scope(n) === "IPv4-mapped") rows.push({ label: "IPv4", value: ipv4ToString(Number(n & 0xffffffffn)) });
  return rows;
}

/* ------------------------------------- chmod --------------------------------------- */

/** "755", "0644" or "4755" → mode number (0–0o7777). */
export function parseOctalMode(s: string): number {
  const t = s.trim().replace(/^0o/i, "");
  if (!/^[0-7]{3,4}$/.test(t)) throw new Error("An octal mode is 3 or 4 digits from 0 to 7, like 755 or 4755.");
  return parseInt(t, 8);
}

/** Mode → ls-style permissions (rwxr-xr-x), including setuid, setgid and sticky bits. */
export function toSymbolicMode(mode: number): string {
  const bit = (b: number, c: string) => (mode & b ? c : "-");
  const exec = (x: number, special: number, on: string, off: string) => (mode & special ? (mode & x ? on : off) : mode & x ? "x" : "-");
  return (
    bit(0o400, "r") + bit(0o200, "w") + exec(0o100, 0o4000, "s", "S") +
    bit(0o40, "r") + bit(0o20, "w") + exec(0o10, 0o2000, "s", "S") +
    bit(0o4, "r") + bit(0o2, "w") + exec(0o1, 0o1000, "t", "T")
  );
}

/** ls-style permissions (9 characters, or 10 with the file-type letter) → mode number. */
export function parseSymbolicMode(s: string): number {
  let t = s.trim();
  if (t.length === 10) t = t.slice(1);
  if (!/^[r-][w-][xsS-][r-][w-][xsS-][r-][w-][xtT-]$/.test(t)) throw new Error("Write permissions as 9 characters like rwxr-xr-x (s, S, t and T are allowed in the x positions).");
  let m = 0;
  const vals = [0o400, 0o200, 0o100, 0o40, 0o20, 0o10, 0o4, 0o2, 0o1];
  [...t].forEach((c, i) => {
    if (c !== "-" && c !== "S" && c !== "T") m |= vals[i];
    if (i === 2 && /[sS]/.test(c)) m |= 0o4000;
    if (i === 5 && /[sS]/.test(c)) m |= 0o2000;
    if (i === 8 && /[tT]/.test(c)) m |= 0o1000;
  });
  return m;
}

/** The symbolic argument for chmod: u=rwx,g=rx,o=rx (plus u+s, g+s, +t for special bits). */
export function chmodSymbolicArg(mode: number): string {
  const part = (shift: number) => ["r", "w", "x"].filter((_, i) => mode & (0o4 >> i) << shift).join("");
  const base = `u=${part(6)},g=${part(3)},o=${part(0)}`;
  return base + (mode & 0o4000 ? ",u+s" : "") + (mode & 0o2000 ? ",g+s" : "") + (mode & 0o1000 ? ",+t" : "");
}

const octal = (mode: number) => mode.toString(8).padStart(mode > 0o777 ? 4 : 3, "0");
export const formatOctalMode = octal;

/** Plain-language summary of who can do what. */
export function describeMode(mode: number): string {
  const who = (shift: number, name: string) => {
    const can = [mode & (0o4 << shift) ? "read" : "", mode & (0o2 << shift) ? "write" : "", mode & (0o1 << shift) ? "run" : ""].filter(Boolean);
    return `${name} can ${can.length ? can.join(can.length === 3 ? ", " : " and ").replace(/, (run)$/, " and $1") : "do nothing"}`;
  };
  const extra = [mode & 0o4000 ? "runs as the file's owner (setuid)" : "", mode & 0o2000 ? "runs with the file's group (setgid)" : "", mode & 0o1000 ? "only owners can delete files inside (sticky)" : ""].filter(Boolean);
  return `${who(6, "Owner")}; ${who(3, "group")}; ${who(0, "others")}.${extra.length ? " Also: " + extra.join("; ") + "." : ""}`;
}

/** The umask that gives new files (created as 666) or folders (777) this mode; null when no umask can (files never get execute). */
export function umaskFor(mode: number, kind: "file" | "dir" = "dir"): string | null {
  const m = mode & 0o777;
  if (kind === "file" && m & 0o111) return null;
  return ((kind === "file" ? 0o666 : 0o777) & ~m).toString(8).padStart(3, "0");
}

/* ---------------------------------- HTTP requests ---------------------------------- */

export type BodyKind = "none" | "json" | "form" | "text" | "multipart";
export interface ReqModel {
  method: string;
  url: string;
  headers: [string, string][];
  body: string;
  bodyKind: BodyKind;
  /** Form or multipart fields. */
  fields: [string, string][];
  basic?: [string, string];
  notes: string[];
}

/** "Name: value" lines → header pairs. */
export function parseHeaderLines(text: string): [string, string][] {
  return text
    .split(/\r?\n/)
    .filter((l) => l.trim())
    .map((l) => {
      const i = l.indexOf(":");
      if (i <= 0) throw new Error(`“${l.trim()}” isn't a header. Write one per line as Name: value.`);
      return [l.slice(0, i).trim(), l.slice(i + 1).trim()] as [string, string];
    });
}

/** "a=1&b=2" or "a = 1" lines → decoded pairs. */
export function parseFormFields(text: string): [string, string][] {
  const t = text.trim();
  if (!t) return [];
  const parts = /\n/.test(t) || / = /.test(t) ? t.split(/\r?\n/) : t.split("&");
  return parts
    .filter((p) => p.trim())
    .map((p) => {
      const i = p.indexOf("=");
      const dec = (x: string) => safeDecode(x.replace(/\+/g, " ")).trim();
      return i < 0 ? [dec(p), ""] : [dec(p.slice(0, i)), dec(p.slice(i + 1))];
    });
}

const hasHeader = (r: { headers: [string, string][] }, name: string) => r.headers.some(([k]) => k.toLowerCase() === name.toLowerCase());
const jsonOf = (s: string): unknown => {
  try {
    return JSON.parse(s);
  } catch {
    return undefined;
  }
};

/** Build a request from the shared generator form. */
export function requestFromForm(v: Record<string, unknown>): ReqModel {
  const url = String(v.url ?? "").trim();
  if (!url) throw new Error("Enter the URL to call.");
  const { url: parsed } = parseUrlLoose(url);
  const r: ReqModel = { method: String(v.method || "GET").toUpperCase(), url: parsed.href, headers: parseHeaderLines(String(v.headers ?? "")), body: "", bodyKind: "none", fields: [], notes: [] };
  if (v.auth === "bearer" && String(v.token ?? "").trim()) r.headers.push(["Authorization", `Bearer ${String(v.token).trim()}`]);
  if (v.auth === "basic") r.basic = [String(v.user ?? ""), String(v.pass ?? "")];
  const kind = String(v.bodyKind || "none") as BodyKind;
  const body = String(v.body ?? "");
  if (kind !== "none" && body.trim() && !["GET", "HEAD"].includes(r.method)) {
    r.bodyKind = kind;
    if (kind === "form" || kind === "multipart") r.fields = parseFormFields(body);
    else r.body = body;
    if (kind === "json") {
      if (jsonOf(body) === undefined) r.notes.push("The body isn't valid JSON, so it is sent as plain text.");
      if (!hasHeader(r, "Content-Type")) r.headers.push(["Content-Type", "application/json"]);
    }
    if (kind === "form" && !hasHeader(r, "Content-Type")) r.headers.push(["Content-Type", "application/x-www-form-urlencoded"]);
  } else if (kind !== "none" && body.trim()) r.notes.push(`${r.method} requests don't send a body, so it was left out.`);
  return r;
}

const sq = (s: string) => (/^[\w@%+=:,./-]+$/.test(s) ? s : `'${s.replace(/'/g, `'\\''`)}'`);
export const formBody = (f: [string, string][]) => f.map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(v)}`).join("&");

/** A curl command for the request. */
export function toCurl(r: ReqModel, multiline = true): string {
  const p: string[] = ["curl"];
  const sendsBody = r.bodyKind !== "none";
  if (r.method === "HEAD") p.push("-I");
  else if (r.method !== "GET" && !(r.method === "POST" && sendsBody)) p.push(`-X ${r.method}`);
  p.push(sq(r.url));
  for (const [k, v] of r.headers) if (!(r.bodyKind === "multipart" && /^content-type$/i.test(k))) p.push(`-H ${sq(`${k}: ${v}`)}`);
  if (r.basic) p.push(`-u ${sq(`${r.basic[0]}:${r.basic[1]}`)}`);
  if (r.bodyKind === "form") for (const [k, v] of r.fields) p.push(`--data-urlencode ${sq(`${k}=${v}`)}`);
  else if (r.bodyKind === "multipart") for (const [k, v] of r.fields) p.push(`-F ${sq(`${k}=${v}`)}`);
  else if (sendsBody) p.push(`--data-raw ${sq(r.body)}`);
  return p.join(multiline ? " \\\n  " : " ");
}

/** Shared fields for the request code generators. */
export const REQUEST_FIELDS = [
  { id: "method", label: "Method", type: "select" as const, options: ["GET", "POST", "PUT", "PATCH", "DELETE", "HEAD", "OPTIONS"].map((m) => ({ value: m, label: m })), default: "POST" },
  { id: "url", label: "URL", type: "text" as const, default: "https://api.example.com/v1/orders?expand=items", placeholder: "https://api.example.com/v1/items" },
  { id: "headers", label: "Headers", type: "textarea" as const, rows: 3, default: "Accept: application/json\nX-Request-Id: 7f3c9a", placeholder: "Name: value, one per line" },
  { id: "bodyKind", label: "Body", type: "select" as const, options: [{ value: "none", label: "None" }, { value: "json", label: "JSON" }, { value: "form", label: "Form (URL-encoded)" }, { value: "multipart", label: "Multipart form" }, { value: "text", label: "Plain text" }], default: "json" },
  { id: "body", label: "Body content", type: "textarea" as const, rows: 5, default: '{\n  "customer": "Ada Lovelace",\n  "items": [{ "sku": "MUG-01", "qty": 2 }],\n  "gift": true\n}', hint: "For forms: name=value lines" },
  { id: "auth", label: "Authentication", type: "select" as const, options: [{ value: "none", label: "None" }, { value: "bearer", label: "Bearer token" }, { value: "basic", label: "Username and password" }], default: "bearer" },
  { id: "token", label: "Token", type: "text" as const, default: "YOUR_TOKEN", placeholder: "For bearer auth" },
  { id: "user", label: "Username", type: "text" as const, default: "", placeholder: "For basic auth" },
  { id: "pass", label: "Password", type: "text" as const, default: "", placeholder: "For basic auth" },
];

/** Shared compute for the request code generators. */
export function generatorResult(v: Record<string, unknown>, label: string, gen: (r: ReqModel) => string): FormResultLike {
  const r = requestFromForm(v);
  return { code: { label, text: gen(r) }, note: r.notes.join(" ") || undefined };
}
export interface FormResultLike {
  code: { label: string; text: string };
  note?: string;
}

const js = (s: string) => JSON.stringify(s);
const jsKey = (k: string) => (/^[A-Za-z_$][\w$]*$/.test(k) ? k : js(k));
const indentLines = (s: string, pad: string) => s.split("\n").join("\n" + pad);

/** The value a JS client should send as the body. */
function jsBody(r: ReqModel, pad: string): string | null {
  if (r.bodyKind === "none") return null;
  if (r.bodyKind === "form") return `new URLSearchParams({\n${pad}  ${r.fields.map(([k, v]) => `${jsKey(k)}: ${js(v)}`).join(`,\n${pad}  `)},\n${pad}})`;
  if (r.bodyKind === "multipart") return "form";
  const parsed = r.bodyKind === "json" ? jsonOf(r.body) : undefined;
  return parsed !== undefined ? indentLines(JSON.stringify(parsed, null, 2), pad) : js(r.body);
}
const multipartPrelude = (r: ReqModel) =>
  r.bodyKind === "multipart" ? `const form = new FormData();\n${r.fields.map(([k, v]) => `form.append(${js(k)}, ${js(v)});`).join("\n")}\n\n` : "";
const jsHeaders = (r: ReqModel, pad: string) => {
  const h = r.headers.filter(([k]) => !(r.bodyKind === "multipart" && /^content-type$/i.test(k))).map(([k, v]) => `${jsKey(k)}: ${js(v)}`);
  if (r.basic) h.push(`Authorization: "Basic " + btoa(${js(`${r.basic[0]}:${r.basic[1]}`)})`);
  return h.length ? `{\n${pad}  ${h.join(`,\n${pad}  `)},\n${pad}}` : null;
};
const wantsJson = (r: ReqModel) => r.bodyKind === "json" || r.headers.some(([k, v]) => /^accept$/i.test(k) && /json/i.test(v));

/** JavaScript fetch() code for the request. */
export function toFetch(r: ReqModel, style: "await" | "then" = "await"): string {
  const opts: string[] = [];
  if (r.method !== "GET") opts.push(`method: ${js(r.method)}`);
  const h = jsHeaders(r, "  ");
  if (h) opts.push(`headers: ${h}`);
  const b = jsBody(r, "  ");
  if (b) opts.push(`body: ${r.bodyKind === "json" && jsonOf(r.body) !== undefined ? `JSON.stringify(${b})` : b}`);
  const call = opts.length ? `fetch(${js(r.url)}, {\n  ${opts.join(",\n  ")},\n})` : `fetch(${js(r.url)})`;
  const read = r.method === "HEAD" ? null : wantsJson(r) ? "json" : "text";
  const pre = multipartPrelude(r);
  if (style === "then")
    return `${pre}${call}\n  .then((response) => {\n    if (!response.ok) throw new Error(\`HTTP \${response.status}\`);\n    return ${read ? `response.${read}()` : "response.headers"};\n  })\n  .then((data) => console.log(data))\n  .catch((error) => console.error(error));`;
  return `${pre}const response = await ${call};\n\nif (!response.ok) throw new Error(\`HTTP \${response.status}\`);\n${read ? `const data = await response.${read}();\nconsole.log(data);` : "console.log(response.headers);"}`;
}

/** Axios code for the request. */
export function toAxios(r: ReqModel): string {
  const cfg: string[] = [`method: ${js(r.method.toLowerCase())}`, `url: ${js(r.url)}`];
  const h = r.headers.filter(([k]) => !(r.bodyKind === "multipart" && /^content-type$/i.test(k))).map(([k, v]) => `${jsKey(k)}: ${js(v)}`);
  if (h.length) cfg.push(`headers: {\n    ${h.join(",\n    ")},\n  }`);
  const b = jsBody(r, "  ");
  if (b) cfg.push(`data: ${b}`);
  if (r.basic) cfg.push(`auth: { username: ${js(r.basic[0])}, password: ${js(r.basic[1])} }`);
  return `import axios from "axios";\n\n${multipartPrelude(r)}const { data } = await axios({\n  ${cfg.join(",\n  ")},\n});\nconsole.log(data);`;
}

/** An HTTPie command for the request (flat JSON objects become key=value items). */
export function toHttpie(r: ReqModel): string {
  const p: string[] = ["http"];
  if (r.bodyKind === "form") p.push("--form");
  if (r.bodyKind === "multipart") p.push("--multipart");
  if (r.method !== "GET" || r.bodyKind !== "none") p.push(r.method);
  p.push(sq(r.url));
  for (const [k, v] of r.headers) if (!/^content-type$/i.test(k) || r.bodyKind === "text") p.push(sq(`${k}:${v}`));
  if (r.basic) p.push(`-a ${sq(`${r.basic[0]}:${r.basic[1]}`)}`);
  if (r.bodyKind === "form" || r.bodyKind === "multipart") for (const [k, v] of r.fields) p.push(sq(`${k}=${v}`));
  else if (r.bodyKind === "json") {
    const obj = jsonOf(r.body);
    const flat = obj !== null && typeof obj === "object" && !Array.isArray(obj) && Object.values(obj).every((x) => x === null || typeof x !== "object");
    if (flat) for (const [k, v] of Object.entries(obj as object)) p.push(sq(typeof v === "string" ? `${k}=${v}` : `${k}:=${JSON.stringify(v)}`));
    else p.push(`--raw ${sq(r.body)}`);
  } else if (r.bodyKind === "text") p.push(`--raw ${sq(r.body)}`);
  return p.join(" ");
}

/* ---------------------------------- cURL parsing ----------------------------------- */

/** Split a shell command into words: quotes, $'…', backslash escapes and line continuations. */
export function shellSplit(cmd: string): string[] {
  const s = cmd.replace(/\\\r?\n/g, " ").replace(/\^\r?\n/g, " ").replace(/`\r?\n/g, " ");
  const out: string[] = [];
  let cur = "";
  let inTok = false;
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (/\s/.test(c)) {
      if (inTok) out.push(cur);
      cur = "";
      inTok = false;
      continue;
    }
    inTok = true;
    if (c === "'") {
      const e = s.indexOf("'", i + 1);
      if (e < 0) throw new Error("A single quote is never closed.");
      cur += s.slice(i + 1, e);
      i = e;
    } else if (c === "$" && s[i + 1] === "'") {
      i += 2;
      for (; i < s.length && s[i] !== "'"; i++) {
        if (s[i] === "\\") {
          const n = s[++i];
          cur += n === "n" ? "\n" : n === "t" ? "\t" : n === "r" ? "\r" : n;
        } else cur += s[i];
      }
    } else if (c === '"') {
      for (i++; i < s.length && s[i] !== '"'; i++) {
        if (s[i] === "\\" && /["\\$`]/.test(s[i + 1] ?? "")) cur += s[++i];
        else cur += s[i];
      }
      if (i >= s.length) throw new Error("A double quote is never closed.");
    } else if (c === "\\" && i + 1 < s.length) cur += s[++i];
    else cur += c;
  }
  if (inTok) out.push(cur);
  return out;
}

const CURL_VALUE_FLAGS = new Set(
  "-X --request -H --header -d --data --data-raw --data-binary --data-ascii --data-urlencode --json -u --user -A --user-agent -b --cookie -e --referer -F --form --form-string --url -o --output -m --max-time --connect-timeout -w --write-out -x --proxy --retry -c --cookie-jar -T --upload-file --cacert --cert --key -r --range -U --proxy-user -K --config --resolve --interface".split(" ")
);
const CURL_SHORT_VALUE = "XHduAbeFomwxTrcKU";

/** Read a curl command into a request. Unsupported options are listed in notes. */
export function parseCurl(cmd: string): ReqModel {
  const words = shellSplit(cmd.trim());
  if (!/^curl(\.exe)?$/i.test(words[0] ?? "")) throw new Error("Paste a command that starts with curl.");
  const r: ReqModel = { method: "", url: "", headers: [], body: "", bodyKind: "none", fields: [], notes: [] };
  const data: string[] = [];
  let get = false;
  let head = false;
  const ignored = new Set<string>();
  const args: [string, string | null][] = [];
  for (let i = 1; i < words.length; i++) {
    const w = words[i];
    if (w.startsWith("--") && w.includes("=")) {
      args.push([w.slice(0, w.indexOf("=")), w.slice(w.indexOf("=") + 1)]);
      continue;
    }
    if (/^-[A-Za-z]{2,}/.test(w) && !w.startsWith("--")) {
      for (let j = 1; j < w.length; j++) {
        const f = "-" + w[j];
        if (CURL_SHORT_VALUE.includes(w[j])) {
          args.push([f, j + 1 < w.length ? w.slice(j + 1) : words[++i] ?? ""]);
          break;
        }
        args.push([f, null]);
      }
      continue;
    }
    if (CURL_VALUE_FLAGS.has(w)) args.push([w, words[++i] ?? ""]);
    else if (w.startsWith("-")) args.push([w, null]);
    else args.push(["", w]);
  }
  for (const [f, v] of args) {
    switch (f) {
      case "":
      case "--url":
        if (!r.url) r.url = v!;
        break;
      case "-X":
      case "--request":
        r.method = v!.toUpperCase();
        break;
      case "-H":
      case "--header": {
        const i = v!.indexOf(":");
        if (i > 0) r.headers.push([v!.slice(0, i).trim(), v!.slice(i + 1).trim()]);
        break;
      }
      case "-d":
      case "--data":
      case "--data-raw":
      case "--data-binary":
      case "--data-ascii":
        data.push(v!);
        break;
      case "--data-urlencode": {
        const i = v!.indexOf("=");
        data.push(i < 0 ? encodeURIComponent(v!) : `${v!.slice(0, i)}=${encodeURIComponent(v!.slice(i + 1))}`);
        break;
      }
      case "--json":
        data.push(v!);
        if (!hasHeader(r, "Content-Type")) r.headers.push(["Content-Type", "application/json"]);
        if (!hasHeader(r, "Accept")) r.headers.push(["Accept", "application/json"]);
        break;
      case "-u":
      case "--user": {
        const i = v!.indexOf(":");
        r.basic = i < 0 ? [v!, ""] : [v!.slice(0, i), v!.slice(i + 1)];
        break;
      }
      case "-A":
      case "--user-agent":
        r.headers.push(["User-Agent", v!]);
        break;
      case "-b":
      case "--cookie":
        r.headers.push(["Cookie", v!]);
        break;
      case "-e":
      case "--referer":
        r.headers.push(["Referer", v!]);
        break;
      case "-F":
      case "--form":
      case "--form-string": {
        const i = v!.indexOf("=");
        r.fields.push(i < 0 ? [v!, ""] : [v!.slice(0, i), v!.slice(i + 1)]);
        r.bodyKind = "multipart";
        break;
      }
      case "-G":
      case "--get":
        get = true;
        break;
      case "-I":
      case "--head":
        head = true;
        break;
      case "-L":
      case "--location":
      case "-s":
      case "--silent":
      case "-S":
      case "--show-error":
      case "--compressed":
      case "-i":
      case "--include":
      case "-v":
      case "--verbose":
      case "-o":
      case "--output":
      case "-f":
      case "--fail":
        break;
      default:
        ignored.add(f);
    }
  }
  if (!r.url) throw new Error("The command has no URL.");
  if (!/^[a-z][a-z0-9+.-]*:\/\//i.test(r.url)) r.url = "http://" + r.url;
  if (get && data.length) {
    r.url += (r.url.includes("?") ? "&" : "?") + data.join("&");
    data.length = 0;
  }
  r.method = r.method || (head ? "HEAD" : data.length || r.fields.length ? "POST" : "GET");
  if (data.length) {
    r.body = data.join("&");
    const ct = r.headers.find(([k]) => /^content-type$/i.test(k))?.[1] ?? "";
    if (/json/i.test(ct) || (!ct && jsonOf(r.body) !== undefined && /^[[{]/.test(r.body.trim()))) r.bodyKind = "json";
    else if (!ct || /x-www-form-urlencoded/i.test(ct)) {
      r.bodyKind = "form";
      r.fields = parseFormFields(r.body);
      if (!ct) r.headers.push(["Content-Type", "application/x-www-form-urlencoded"]);
    } else r.bodyKind = "text";
  }
  if (ignored.size) r.notes.push(`Not converted: ${[...ignored].join(" ")}`);
  if (ignored.has("-k") || ignored.has("--insecure")) r.notes.push("-k turns off certificate checks; the generated code keeps them on.");
  return r;
}

const py = (s: string) => JSON.stringify(s);
function pyLiteral(v: unknown, pad = ""): string {
  if (v === null) return "None";
  if (v === true) return "True";
  if (v === false) return "False";
  if (typeof v === "string") return py(v);
  if (typeof v === "number") return String(v);
  const inner = pad + "    ";
  if (Array.isArray(v)) return v.length ? `[\n${v.map((x) => inner + pyLiteral(x, inner)).join(",\n")},\n${pad}]` : "[]";
  const e = Object.entries(v as object);
  return e.length ? `{\n${e.map(([k, x]) => `${inner}${py(k)}: ${pyLiteral(x, inner)}`).join(",\n")},\n${pad}}` : "{}";
}

/** Python requests code. */
export function toPython(r: ReqModel): string {
  const out = ["import requests", ""];
  const args = [py(r.url)];
  const headers = r.headers.filter(([k]) => !(r.bodyKind === "multipart" && /^content-type$/i.test(k)));
  if (headers.length) {
    out.push(`headers = {\n${headers.map(([k, v]) => `    ${py(k)}: ${py(v)},`).join("\n")}\n}`, "");
    args.push("headers=headers");
  }
  const parsed = r.bodyKind === "json" ? jsonOf(r.body) : undefined;
  if (parsed !== undefined) {
    out.push(`json_data = ${pyLiteral(parsed)}`, "");
    args.push("json=json_data");
  } else if (r.bodyKind === "form" || r.bodyKind === "multipart") {
    out.push(`${r.bodyKind === "form" ? "data" : "files"} = {\n${r.fields.map(([k, v]) => `    ${py(k)}: ${r.bodyKind === "multipart" && v.startsWith("@") ? `open(${py(v.slice(1))}, "rb")` : r.bodyKind === "multipart" ? `(None, ${py(v)})` : py(v)},`).join("\n")}\n}`, "");
    args.push(r.bodyKind === "form" ? "data=data" : "files=files");
  } else if (r.bodyKind !== "none") {
    out.push(`data = ${py(r.body)}`, "");
    args.push("data=data");
  }
  if (r.basic) args.push(`auth=(${py(r.basic[0])}, ${py(r.basic[1])})`);
  const m = r.method.toLowerCase();
  const call = ["get", "post", "put", "patch", "delete", "head", "options"].includes(m) ? `requests.${m}(${args.join(", ")})` : `requests.request(${py(r.method)}, ${args.join(", ")})`;
  out.push(`response = ${call}`, "response.raise_for_status()", wantsJson(r) ? "print(response.json())" : "print(response.text)");
  return out.join("\n");
}

const goStr = (s: string) => (!s.includes("`") ? "`" + s + "`" : JSON.stringify(s));

/** Go net/http code. */
export function toGo(r: ReqModel): string {
  const body = r.bodyKind === "form" ? formBody(r.fields) : r.bodyKind === "multipart" ? null : r.bodyKind !== "none" ? r.body : null;
  const lines = [
    "package main",
    "",
    "import (",
    '\t"fmt"',
    '\t"io"',
    '\t"net/http"',
    ...(body !== null ? ['\t"strings"'] : []),
    ")",
    "",
    "func main() {",
    ...(body !== null ? [`\tbody := strings.NewReader(${goStr(body)})`] : []),
    `\treq, err := http.NewRequest(${JSON.stringify(r.method)}, ${JSON.stringify(r.url)}, ${body !== null ? "body" : "nil"})`,
    "\tif err != nil {",
    "\t\tpanic(err)",
    "\t}",
    ...r.headers.map(([k, v]) => `\treq.Header.Set(${JSON.stringify(k)}, ${JSON.stringify(v)})`),
    ...(r.basic ? [`\treq.SetBasicAuth(${JSON.stringify(r.basic[0])}, ${JSON.stringify(r.basic[1])})`] : []),
    "",
    "\tresp, err := http.DefaultClient.Do(req)",
    "\tif err != nil {",
    "\t\tpanic(err)",
    "\t}",
    "\tdefer resp.Body.Close()",
    "",
    "\tdata, err := io.ReadAll(resp.Body)",
    "\tif err != nil {",
    "\t\tpanic(err)",
    "\t}",
    "\tfmt.Println(resp.Status)",
    "\tfmt.Println(string(data))",
    "}",
  ];
  if (r.bodyKind === "multipart") lines.splice(lines.indexOf("func main() {"), 0, "// Multipart forms need mime/multipart; see pkg.go.dev/mime/multipart.", "");
  return lines.join("\n");
}

const php = (s: string) => `'${s.replace(/\\/g, "\\\\").replace(/'/g, "\\'")}'`;

/** PHP cURL code. */
export function toPhp(r: ReqModel): string {
  const opts = ["    CURLOPT_RETURNTRANSFER => true,"];
  if (r.method === "HEAD") opts.push("    CURLOPT_NOBODY => true,");
  else if (r.method !== "GET") opts.push(`    CURLOPT_CUSTOMREQUEST => ${php(r.method)},`);
  const headers = r.headers.filter(([k]) => !(r.bodyKind === "multipart" && /^content-type$/i.test(k)));
  if (headers.length) opts.push(`    CURLOPT_HTTPHEADER => [\n${headers.map(([k, v]) => `        ${php(`${k}: ${v}`)},`).join("\n")}\n    ],`);
  if (r.bodyKind === "form") opts.push(`    CURLOPT_POSTFIELDS => http_build_query([\n${r.fields.map(([k, v]) => `        ${php(k)} => ${php(v)},`).join("\n")}\n    ]),`);
  else if (r.bodyKind === "multipart") opts.push(`    CURLOPT_POSTFIELDS => [\n${r.fields.map(([k, v]) => `        ${php(k)} => ${v.startsWith("@") ? `new CURLFile(${php(v.slice(1))})` : php(v)},`).join("\n")}\n    ],`);
  else if (r.bodyKind !== "none") opts.push(`    CURLOPT_POSTFIELDS => ${php(r.body)},`);
  if (r.basic) opts.push(`    CURLOPT_USERPWD => ${php(`${r.basic[0]}:${r.basic[1]}`)},`);
  return `<?php\n\n$ch = curl_init(${php(r.url)});\ncurl_setopt_array($ch, [\n${opts.join("\n")}\n]);\n\n$response = curl_exec($ch);\nif ($response === false) {\n    throw new RuntimeException(curl_error($ch));\n}\n$status = curl_getinfo($ch, CURLINFO_RESPONSE_CODE);\ncurl_close($ch);\n\necho $status . PHP_EOL . $response;`;
}

/* --------------------------------------- Git --------------------------------------- */

export const COMMIT_TYPES: { value: string; label: string }[] = [
  { value: "feat", label: "feat: a new feature" },
  { value: "fix", label: "fix: a bug fix" },
  { value: "docs", label: "docs: documentation only" },
  { value: "style", label: "style: formatting, no code change" },
  { value: "refactor", label: "refactor: neither fixes nor adds" },
  { value: "perf", label: "perf: faster or lighter" },
  { value: "test", label: "test: adding or fixing tests" },
  { value: "build", label: "build: build system or dependencies" },
  { value: "ci", label: "ci: CI configuration" },
  { value: "chore", label: "chore: other maintenance" },
  { value: "revert", label: "revert: undo an earlier commit" },
];

/** Wrap prose at a width, keeping existing line breaks and long words intact. */
export function wrapText(text: string, width = 72): string {
  return text
    .split("\n")
    .map((line) => {
      if (line.length <= width) return line;
      const indent = /^(\s*(?:[-*]|\d+\.)?\s*)/.exec(line)![1];
      const words = line.slice(indent.length).split(/ +/);
      const out: string[] = [];
      let cur = indent;
      for (const w of words) {
        if (cur.trim() && (cur + w).length > width) {
          out.push(cur.trimEnd());
          cur = " ".repeat(indent.length);
        }
        cur += w + " ";
      }
      out.push(cur.trimEnd());
      return out.join("\n");
    })
    .join("\n");
}

export interface CommitParts {
  type: string;
  scope?: string;
  description: string;
  body?: string;
  breaking?: boolean;
  breakingNote?: string;
  refs?: string;
  wrap?: boolean;
}

/** A Conventional Commits message, with warnings for common mistakes. */
export function buildCommit(p: CommitParts): { message: string; header: string; warnings: string[] } {
  const desc = p.description.trim();
  if (!desc) throw new Error("Write a short description of the change.");
  const scope = p.scope?.trim().replace(/[()\s]+/g, "-").replace(/^-|-$/g, "");
  const header = `${p.type}${scope ? `(${scope})` : ""}${p.breaking ? "!" : ""}: ${desc}`;
  const warnings: string[] = [];
  if (header.length > 72) warnings.push(`The first line is ${header.length} characters; keep it under 72 so it isn't cut off in git log and on GitHub.`);
  if (/\.$/.test(desc)) warnings.push("Leave out the full stop at the end of the description.");
  if (/^[A-Z][a-z]/.test(desc)) warnings.push("Start the description with a lowercase letter, as most projects using this convention do.");
  if (/^(added|adds|fixed|fixes|updated|updates|changed|changes|removed|removes)\b/i.test(desc)) warnings.push("Write it as a command (“add”, “fix”), as if finishing “If applied, this commit will…”.");
  const body = p.body?.trim();
  const footers: string[] = [];
  if (p.breaking) footers.push(`BREAKING CHANGE: ${p.breakingNote?.trim() || desc}`);
  for (const ref of (p.refs ?? "").split(/[,\n]/).map((r) => r.trim()).filter(Boolean)) footers.push(/^[A-Za-z-]+(?:: | #)/.test(ref) ? ref : `Refs: ${ref}`);
  const parts = [header, body ? (p.wrap === false ? body : wrapText(body)) : "", footers.join("\n")].filter(Boolean);
  return { message: parts.join("\n\n"), header, warnings };
}

const shq = (s: string) => `'${s.replace(/'/g, `'\\''`)}'`;
/** git commit with one -m per paragraph. */
export const gitCommitCommand = (message: string) => "git commit " + message.split("\n\n").map((p) => `-m ${shq(p)}`).join(" ");

/** A git-safe branch name from a type, ticket and description. */
export function gitBranchName(o: { type?: string; ticket?: string; description: string; sep?: "-" | "_"; max?: number; lower?: boolean }): string {
  const sep = o.sep ?? "-";
  const clean = (s: string) => {
    let t = s.normalize("NFKD").replace(/[̀-ͯ]/g, "");
    if (o.lower !== false) t = t.toLowerCase();
    return t
      .replace(/['’]/g, "")
      .replace(/[^A-Za-z0-9]+/g, sep)
      .replace(new RegExp(`\\${sep}{2,}`, "g"), sep)
      .replace(new RegExp(`^\\${sep}|\\${sep}$`, "g"), "");
  };
  const ticket = (o.ticket ?? "").trim().replace(/[^A-Za-z0-9-]+/g, "-").replace(/^-|-$/g, "").toUpperCase();
  const desc = clean(o.description);
  if (!desc && !ticket) throw new Error("Write a short description or a ticket number.");
  const prefix = o.type && o.type !== "none" ? o.type + "/" : "";
  let name = prefix + [ticket, desc].filter(Boolean).join(sep);
  const max = o.max && o.max > 10 ? o.max : 60;
  if (name.length > max) {
    name = name.slice(0, max);
    const cut = name.lastIndexOf(sep);
    if (cut > prefix.length + ticket.length) name = name.slice(0, cut);
  }
  return name.replace(/\.lock$/, "").replace(/[./]+$/, "");
}

const GIT_ROWS =
  "git init|Start a repository|Setup|Create a new repository in the current folder.\n" +
  "git clone <url>|Copy a repository|Setup|Download a repository with its full history. Add a folder name at the end to choose where.\n" +
  "git config --global user.name \"Your Name\"|Set your name|Setup|The name recorded on your commits. Set user.email the same way.\n" +
  "git config --global init.defaultBranch main|Default branch name|Setup|New repositories start on main instead of master.\n" +
  "git status|What changed|Everyday|Shows changed, staged and untracked files, and which branch you're on.\n" +
  "git add <file>|Stage a file|Everyday|Mark changes to go into the next commit. git add . stages everything in the folder.\n" +
  "git add -p|Stage part of a file|Everyday|Go through changes piece by piece and choose which to stage.\n" +
  "git commit -m \"message\"|Commit|Everyday|Save the staged changes as a commit with a message.\n" +
  "git diff|Unstaged changes|Everyday|Line-by-line changes not yet staged. git diff --staged shows what will be committed.\n" +
  "git log --oneline --graph|History|History|Compact history with branches drawn as a graph.\n" +
  "git log -p <file>|History of a file|History|Every commit that touched a file, with its changes.\n" +
  "git blame <file>|Who changed each line|History|Shows the commit and author of every line.\n" +
  "git show <commit>|One commit|History|The message and changes of a single commit.\n" +
  "git branch|List branches|Branches|Local branches; -a includes remote ones.\n" +
  "git switch -c <branch>|New branch|Branches|Create a branch and switch to it (git checkout -b in older git).\n" +
  "git switch <branch>|Change branch|Branches|Move to another branch.\n" +
  "git merge <branch>|Merge|Branches|Bring another branch's commits into the current one.\n" +
  "git rebase main|Rebase|Branches|Replay your branch's commits on top of main for a straight history. Don't rebase commits others already pulled.\n" +
  "git branch -d <branch>|Delete a branch|Branches|Delete a merged branch. -D forces it even if unmerged.\n" +
  "git cherry-pick <commit>|Copy one commit|Branches|Apply a single commit from another branch onto this one.\n" +
  "git remote -v|List remotes|Remote|Shows where fetch and push go.\n" +
  "git fetch|Download changes|Remote|Get new commits from the remote without changing your files.\n" +
  "git pull --rebase|Update your branch|Remote|Fetch and put your local commits on top, avoiding merge commits.\n" +
  "git push -u origin <branch>|Publish a branch|Remote|Push a new branch and remember the remote, so later just git push.\n" +
  "git push --force-with-lease|Safer force push|Remote|Overwrite the remote branch, but only if nobody else pushed meanwhile.\n" +
  "git stash|Put changes aside|Stash|Save uncommitted changes and clean the working folder.\n" +
  "git stash pop|Bring them back|Stash|Re-apply the latest stash and remove it from the list.\n" +
  "git stash list|List stashes|Stash|All saved stashes, newest first.\n" +
  "git tag v1.2.0|Tag a release|Tags|Mark the current commit. Use -a -m \"…\" for an annotated tag with a message.\n" +
  "git push --tags|Publish tags|Tags|Tags aren't pushed with commits unless you ask.\n" +
  "git restore <file>|Discard changes to a file|Undo|Throw away uncommitted edits to a file. They can't be recovered.\n" +
  "git restore --staged <file>|Unstage a file|Undo|Keep the edits but take them out of the next commit.\n" +
  "git commit --amend|Fix the last commit|Undo|Change the last commit's message or add forgotten files. Only for commits you haven't pushed.\n" +
  "git reset --soft HEAD~1|Undo the last commit, keep changes|Undo|The commit is removed and its changes stay staged.\n" +
  "git reset --hard HEAD~1|Undo the last commit and its changes|Undo|Removes the commit and its changes completely. Careful: uncommitted work is lost too.\n" +
  "git revert <commit>|Undo a pushed commit|Undo|Adds a new commit that reverses an old one. Safe for shared branches.\n" +
  "git reflog|Find lost commits|Undo|Every place HEAD has been. Use it to recover after a bad reset or rebase: git reset --hard <entry>.\n" +
  "git clean -fd|Delete untracked files|Undo|Removes files git doesn't track. Run with -n first to see what would go.\n" +
  "git rm --cached <file>|Stop tracking a file|Undo|Remove it from git but keep it on disk, for example after adding it to .gitignore.\n" +
  "git merge --abort|Cancel a merge|Undo|Go back to before a merge that has conflicts.\n" +
  "git rebase --abort|Cancel a rebase|Undo|Go back to before a rebase that went wrong.\n" +
  "git bisect start|Find the commit that broke something|History|Mark a good and a bad commit and git helps you binary-search for the culprit.";

export const GIT_COMMANDS: RefEntry[] = GIT_ROWS.split("\n").map((l) => {
  const [key, title, group, desc] = l.split("|");
  return { key, title, group, desc, example: key };
});

/** .gitignore templates (our own, kept short and practical). */
export const GITIGNORE: { id: string; name: string; group: string; lines: string[] }[] = [
  { id: "node", name: "Node.js", group: "Languages", lines: ["node_modules/", "npm-debug.log*", "yarn-debug.log*", "yarn-error.log*", "pnpm-debug.log*", ".npm/", ".yarn/cache", ".pnp.*", "*.tsbuildinfo", "coverage/"] },
  { id: "python", name: "Python", group: "Languages", lines: ["__pycache__/", "*.py[cod]", "*.egg-info/", ".eggs/", "build/", "dist/", ".venv/", "venv/", ".pytest_cache/", ".mypy_cache/", ".ruff_cache/", ".coverage", "htmlcov/", ".ipynb_checkpoints/"] },
  { id: "go", name: "Go", group: "Languages", lines: ["*.exe", "*.test", "*.out", "/bin/", "/vendor/", "go.work.sum"] },
  { id: "rust", name: "Rust", group: "Languages", lines: ["/target/", "**/*.rs.bk", "*.pdb"] },
  { id: "java", name: "Java (Maven, Gradle)", group: "Languages", lines: ["*.class", "*.jar", "*.war", "target/", ".gradle/", "build/", "!gradle/wrapper/gradle-wrapper.jar", "hs_err_pid*"] },
  { id: "dotnet", name: ".NET", group: "Languages", lines: ["bin/", "obj/", "*.user", "*.suo", ".vs/", "TestResults/", "*.nupkg"] },
  { id: "php", name: "PHP (Composer, Laravel)", group: "Languages", lines: ["/vendor/", "/node_modules/", "/public/build/", "/public/hot", "/storage/*.key", ".phpunit.result.cache", "Homestead.json"] },
  { id: "ruby", name: "Ruby, Rails", group: "Languages", lines: ["/.bundle/", "/vendor/bundle/", "/log/*", "/tmp/*", "/storage/*", "/public/assets/", "/coverage/", ".byebug_history"] },
  { id: "nextjs", name: "Next.js", group: "Frameworks", lines: ["/.next/", "/out/", "next-env.d.ts", ".vercel/", "*.tsbuildinfo"] },
  { id: "vite", name: "Vite, React, Vue", group: "Frameworks", lines: ["dist/", "dist-ssr/", "*.local", ".vite/"] },
  { id: "nuxt", name: "Nuxt", group: "Frameworks", lines: [".nuxt/", ".output/", ".data/", ".nitro/", ".cache/", "dist/"] },
  { id: "django", name: "Django", group: "Frameworks", lines: ["*.log", "db.sqlite3", "db.sqlite3-journal", "media/", "staticfiles/", "local_settings.py"] },
  { id: "flutter", name: "Flutter, Dart", group: "Mobile", lines: [".dart_tool/", ".flutter-plugins", ".flutter-plugins-dependencies", ".packages", "build/", ".pub-cache/", "*.iml"] },
  { id: "android", name: "Android", group: "Mobile", lines: ["*.apk", "*.aab", ".gradle/", "local.properties", "/build/", "/captures/", ".externalNativeBuild/", ".cxx/", "*.keystore", "!debug.keystore"] },
  { id: "xcode", name: "Xcode, Swift", group: "Mobile", lines: ["DerivedData/", "xcuserdata/", "*.xcuserstate", "build/", ".build/", "Pods/", "*.ipa", "*.dSYM.zip", "*.dSYM"] },
  { id: "unity", name: "Unity", group: "Other", lines: ["/[Ll]ibrary/", "/[Tt]emp/", "/[Oo]bj/", "/[Bb]uild/", "/[Bb]uilds/", "/[Ll]ogs/", "/[Uu]ser[Ss]ettings/", "*.csproj", "*.sln", "*.pidb", "*.apk"] },
  { id: "terraform", name: "Terraform", group: "Other", lines: [".terraform/", "*.tfstate", "*.tfstate.*", "crash.log", "*.tfvars", "!example.tfvars", "override.tf", "override.tf.json", ".terraform.lock.hcl"] },
  { id: "docker", name: "Docker", group: "Other", lines: [".docker/", "docker-compose.override.yml"] },
  { id: "env", name: "Secrets (.env files)", group: "Other", lines: [".env", ".env.*", "!.env.example", "*.pem", "*.key", "secrets.json"] },
  { id: "logs", name: "Logs and temp files", group: "Other", lines: ["*.log", "logs/", "tmp/", "*.tmp", "*.swp", "*.bak"] },
  { id: "macos", name: "macOS", group: "Operating systems", lines: [".DS_Store", ".AppleDouble", ".LSOverride", "._*", ".Spotlight-V100", ".Trashes"] },
  { id: "windows", name: "Windows", group: "Operating systems", lines: ["Thumbs.db", "ehthumbs.db", "Desktop.ini", "$RECYCLE.BIN/", "*.lnk"] },
  { id: "linux", name: "Linux", group: "Operating systems", lines: ["*~", ".fuse_hidden*", ".directory", ".Trash-*", ".nfs*"] },
  { id: "vscode", name: "VS Code", group: "Editors", lines: [".vscode/*", "!.vscode/settings.json", "!.vscode/extensions.json", "!.vscode/launch.json", "*.code-workspace", ".history/"] },
  { id: "jetbrains", name: "JetBrains (IntelliJ, WebStorm, PyCharm)", group: "Editors", lines: [".idea/", "*.iml", "*.iws", "out/"] },
  { id: "vim", name: "Vim, Emacs", group: "Editors", lines: ["[._]*.s[a-v][a-z]", "[._]*.sw[a-p]", "Session.vim", "*~", "\\#*\\#", ".\\#*"] },
];

/** Combine templates into one .gitignore, skipping patterns an earlier section already added. */
export function buildGitignore(ids: string[], custom = ""): { text: string; lines: number } {
  const seen = new Set<string>();
  const sections: string[] = [];
  for (const t of GITIGNORE.filter((g) => ids.includes(g.id))) {
    const lines = t.lines.filter((l) => !seen.has(l));
    lines.forEach((l) => seen.add(l));
    if (lines.length) sections.push(`# ${t.name}\n${lines.join("\n")}`);
  }
  const extra = custom.split(/\r?\n/).map((l) => l.trim()).filter((l) => l && !seen.has(l));
  if (extra.length) sections.push(`# This project\n${extra.join("\n")}`);
  const text = sections.join("\n\n");
  return { text: text ? text + "\n" : "", lines: seen.size + extra.length };
}

/* ------------------------------------- SemVer -------------------------------------- */

export interface SemVer {
  major: number;
  minor: number;
  patch: number;
  pre: (string | number)[];
  build: string[];
}

const SEMVER_RE =
  /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)(?:-((?:0|[1-9]\d*|\d*[a-zA-Z-][0-9a-zA-Z-]*)(?:\.(?:0|[1-9]\d*|\d*[a-zA-Z-][0-9a-zA-Z-]*))*))?(?:\+([0-9a-zA-Z-]+(?:\.[0-9a-zA-Z-]+)*))?$/;

/** Parse a version (a leading v or = is allowed and reported). */
export function parseSemver(input: string): SemVer & { loose: boolean } {
  const t = input.trim();
  const stripped = t.replace(/^[v=]\s*/i, "");
  const m = SEMVER_RE.exec(stripped);
  if (!m) {
    const hint = /^\d+(\.\d+)?$/.test(stripped) ? " A version needs all three numbers, like 1.2.0." : /(^|\.)0\d/.test(stripped) ? " Numbers can't have leading zeros." : "";
    throw new Error(`“${t}” isn't a valid semantic version.${hint}`);
  }
  return {
    major: Number(m[1]),
    minor: Number(m[2]),
    patch: Number(m[3]),
    pre: m[4] ? m[4].split(".").map((x) => (/^\d+$/.test(x) ? Number(x) : x)) : [],
    build: m[5] ? m[5].split(".") : [],
    loose: stripped !== t,
  };
}

export const formatSemver = (v: SemVer, build = false) =>
  `${v.major}.${v.minor}.${v.patch}${v.pre.length ? "-" + v.pre.join(".") : ""}${build && v.build.length ? "+" + v.build.join(".") : ""}`;

/** Precedence comparison (spec item 11): -1, 0 or 1. Build metadata is ignored. */
export function compareSemver(a: SemVer, b: SemVer): number {
  for (const k of ["major", "minor", "patch"] as const) if (a[k] !== b[k]) return a[k] < b[k] ? -1 : 1;
  if (!a.pre.length || !b.pre.length) return a.pre.length === b.pre.length ? 0 : a.pre.length ? -1 : 1;
  for (let i = 0; i < Math.max(a.pre.length, b.pre.length); i++) {
    const x = a.pre[i];
    const y = b.pre[i];
    if (x === undefined) return -1;
    if (y === undefined) return 1;
    if (x === y) continue;
    if (typeof x === "number" && typeof y === "number") return x < y ? -1 : 1;
    if (typeof x === "number") return -1;
    if (typeof y === "number") return 1;
    return x < y ? -1 : 1;
  }
  return 0;
}

export type BumpKind = "major" | "minor" | "patch" | "premajor" | "preminor" | "prepatch" | "prerelease";

/** The next version, following npm version's rules. */
export function bumpSemver(input: SemVer, kind: BumpKind, preid = ""): SemVer {
  const v: SemVer = { ...input, pre: [...input.pre], build: [] };
  const startPre = () => (preid ? [preid, 0] : [0]);
  switch (kind) {
    case "major":
      if (!(v.pre.length && v.minor === 0 && v.patch === 0)) v.major++;
      v.minor = 0;
      v.patch = 0;
      v.pre = [];
      break;
    case "minor":
      if (!(v.pre.length && v.patch === 0)) v.minor++;
      v.patch = 0;
      v.pre = [];
      break;
    case "patch":
      if (!v.pre.length) v.patch++;
      v.pre = [];
      break;
    case "premajor":
      Object.assign(v, { major: v.major + 1, minor: 0, patch: 0, pre: startPre() });
      break;
    case "preminor":
      Object.assign(v, { minor: v.minor + 1, patch: 0, pre: startPre() });
      break;
    case "prepatch":
      Object.assign(v, { patch: v.patch + 1, pre: startPre() });
      break;
    case "prerelease":
      if (!v.pre.length) {
        v.patch++;
        v.pre = startPre();
      } else if (preid && v.pre[0] !== preid) v.pre = [preid, 0];
      else {
        let i = v.pre.length - 1;
        while (i >= 0 && typeof v.pre[i] !== "number") i--;
        if (i < 0) v.pre.push(0);
        else v.pre[i] = (v.pre[i] as number) + 1;
      }
      break;
  }
  return v;
}

type Comparator = { op: "<" | "<=" | ">" | ">=" | "="; v: SemVer };

/** Expand one npm range (no ||) into comparators: ^, ~, x-ranges, hyphen ranges and partial versions. */
function rangeSet(range: string): Comparator[] {
  const r = range.trim().replace(/\s+-\s+/, " - ");
  const P = (s: string) => /^[v=]?\s*(\*|x|X|\d+)(?:\.(\*|x|X|\d+))?(?:\.(\*|x|X|\d+))?(?:-([0-9A-Za-z.-]+))?(?:\+[0-9A-Za-z.-]+)?$/.exec(s);
  const isX = (p?: string) => p === undefined || /^[xX*]$/.test(p);
  const ver = (ma: number, mi: number, pa: number, pre: (string | number)[] = []): SemVer => ({ major: ma, minor: mi, patch: pa, pre, build: [] });
  const zero = [0];
  const pre = (s?: string) => (s ? s.split(".").map((x) => (/^\d+$/.test(x) ? Number(x) : x)) : []);
  const hy = /^(\S+) - (\S+)$/.exec(r);
  if (hy) {
    const a = P(hy[1]);
    const b = P(hy[2]);
    if (!a || !b) throw new Error(`Couldn't read the range “${range.trim()}”.`);
    const lo: Comparator = { op: ">=", v: ver(+(isX(a[1]) ? 0 : a[1]), isX(a[2]) ? 0 : +a[2], isX(a[3]) ? 0 : +a[3], pre(a[4])) };
    let hi: Comparator;
    if (isX(b[1])) return [lo];
    if (isX(b[2])) hi = { op: "<", v: ver(+b[1] + 1, 0, 0, zero) };
    else if (isX(b[3])) hi = { op: "<", v: ver(+b[1], +b[2] + 1, 0, zero) };
    else hi = { op: "<=", v: ver(+b[1], +b[2], +b[3], pre(b[4])) };
    return [lo, hi];
  }
  const out: Comparator[] = [];
  for (const part of r.split(/\s+/).filter(Boolean)) {
    const m = /^(\^|~>?|>=|<=|>|<|=)?\s*(.*)$/.exec(part)!;
    const op = m[1] ?? "";
    const p = P(m[2] || "*");
    if (!p) throw new Error(`Couldn't read “${part}” in the range.`);
    const [ma, mi, pa] = [p[1], p[2], p[3]];
    const X = isX(ma) ? 0 : isX(mi) ? 1 : isX(pa) ? 2 : 3;
    const M = +ma || 0;
    const N = +mi || 0;
    const Pt = +pa || 0;
    const pr = pre(p[4]);
    if (op === "^") {
      const lo = ver(M, N, Pt, pr);
      const hi = M > 0 || X === 1 ? ver(M + 1, 0, 0, zero) : N > 0 || X === 2 ? ver(0, N + 1, 0, zero) : ver(0, 0, Pt + 1, zero);
      if (X === 0) out.push({ op: ">=", v: ver(0, 0, 0) });
      else out.push({ op: ">=", v: lo }, { op: "<", v: hi });
    } else if (op.startsWith("~")) {
      if (X === 0) out.push({ op: ">=", v: ver(0, 0, 0) });
      else out.push({ op: ">=", v: ver(M, N, Pt, pr) }, { op: "<", v: X === 1 ? ver(M + 1, 0, 0, zero) : ver(M, N + 1, 0, zero) });
    } else if (X < 3) {
      if (X === 0) {
        if (op === "<" || op === ">") out.push({ op: "<", v: ver(0, 0, 0, zero) });
        else out.push({ op: ">=", v: ver(0, 0, 0) });
        continue;
      }
      const lo = X === 1 ? ver(M, 0, 0) : ver(M, N, 0);
      const next = X === 1 ? ver(M + 1, 0, 0, zero) : ver(M, N + 1, 0, zero);
      if (op === "" || op === "=") out.push({ op: ">=", v: lo }, { op: "<", v: next });
      else if (op === ">") out.push({ op: ">=", v: X === 1 ? ver(M + 1, 0, 0) : ver(M, N + 1, 0) });
      else if (op === ">=") out.push({ op: ">=", v: lo });
      else if (op === "<") out.push({ op: "<", v: ver(lo.major, lo.minor, 0, zero) });
      else out.push({ op: "<", v: next });
    } else out.push({ op: (op || "=") as Comparator["op"], v: ver(M, N, Pt, pr) });
  }
  return out.length ? out : [{ op: ">=", v: ver(0, 0, 0) }];
}

const cmpOk = (v: SemVer, c: Comparator) => {
  const d = compareSemver(v, c.v);
  return c.op === "<" ? d < 0 : c.op === "<=" ? d <= 0 : c.op === ">" ? d > 0 : c.op === ">=" ? d >= 0 : d === 0;
};

/** Does a version satisfy an npm range? Pre-releases only match when a comparator names the same major.minor.patch with a pre-release. */
export function satisfiesRange(version: SemVer, range: string): { ok: boolean; expanded: string } {
  const sets = range.split("||").map(rangeSet);
  const show = (c: Comparator) => `${c.op}${formatSemver(c.v)}`;
  const expanded = sets.map((s) => s.map(show).join(" ")).join(" || ");
  const ok = sets.some((set) => {
    if (!set.every((c) => cmpOk(version, c))) return false;
    if (!version.pre.length) return true;
    return set.some((c) => c.v.pre.length && !(c.v.pre.length === 1 && c.v.pre[0] === 0 && c.op === "<") && c.v.major === version.major && c.v.minor === version.minor && c.v.patch === version.patch);
  });
  return { ok, expanded };
}

/* ----------------------------------- Timestamps ------------------------------------ */

export const TS_ZONES = ["UTC", "local", "America/Los_Angeles", "America/New_York", "America/Sao_Paulo", "Europe/London", "Europe/Berlin", "Africa/Lagos", "Asia/Dubai", "Asia/Kolkata", "Asia/Singapore", "Asia/Tokyo", "Australia/Sydney"];
const realZone = (z: string) => (z === "local" ? Intl.DateTimeFormat().resolvedOptions().timeZone : z);

/** Milliseconds a zone is ahead of UTC at an instant. */
export function zoneOffsetMs(ms: number, zone: string): number {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat("en-US", { timeZone: realZone(zone), hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit" })
      .formatToParts(new Date(ms))
      .map((p) => [p.type, p.value])
  );
  const asUtc = Date.UTC(+parts.year, +parts.month - 1, +parts.day, +parts.hour, +parts.minute, +parts.second);
  return asUtc - Math.floor(ms / 1000) * 1000;
}

/** Read a timestamp in any common form. Times without an offset are read in `zone`. */
export function parseAnyTime(input: string, zone = "UTC"): { ms: number; read: string; lost?: string } {
  const t = input.trim();
  if (!t) throw new Error("Paste a timestamp or a date.");
  if (/^-?\d+(\.\d+)?$/.test(t)) {
    const digits = t.replace(/^-/, "").split(".")[0].length;
    const n = Number(t);
    if (digits <= 11) return { ms: Math.round(n * 1000), read: "Unix seconds" };
    if (digits <= 14) return { ms: Math.round(n), read: "Unix milliseconds" };
    if (digits <= 17) return { ms: Math.floor(n / 1000), read: "Unix microseconds", lost: "Microseconds below a millisecond can't be shown in the other formats." };
    return { ms: Number(BigInt(t.split(".")[0]) / 1000000n), read: "Unix nanoseconds", lost: "Nanoseconds below a millisecond can't be shown in the other formats." };
  }
  const iso = /^(\d{4})-(\d{2})-(\d{2})(?:[T ](\d{2}):(\d{2})(?::(\d{2})(?:[.,](\d+))?)?)?\s*(Z|[+-]\d{2}:?\d{2})?$/i.exec(t);
  if (iso) {
    const [, y, mo, d, h = "0", mi = "0", s = "0", frac = "", off] = iso;
    const msPart = Math.floor(Number((frac + "000").slice(0, 3)));
    const naive = Date.UTC(+y, +mo - 1, +d, +h, +mi, +s, msPart);
    if (+mo < 1 || +mo > 12 || +d < 1 || +d > 31 || +h > 23 || +mi > 59 || +s > 60) throw new Error(`“${t}” has a month, day or time out of range.`);
    if (off) {
      const sign = off[0] === "-" ? -1 : 1;
      const offMs = /z/i.test(off) ? 0 : sign * (Number(off.slice(1, 3)) * 60 + Number(off.slice(-2))) * 60000;
      return { ms: naive - offMs, read: iso[4] ? "ISO 8601 with offset" : "ISO 8601 date" };
    }
    let ms = naive - zoneOffsetMs(naive, zone);
    ms = naive - zoneOffsetMs(ms, zone);
    return { ms, read: `${iso[4] ? "Date and time" : "Date"} without an offset, read in ${zone === "local" ? "your time zone" : zone}` };
  }
  const parsed = Date.parse(t);
  if (Number.isNaN(parsed)) throw new Error(`Couldn't read “${t}”. Try a Unix timestamp, 2026-03-15T09:30:00Z or Sun, 15 Mar 2026 09:30:00 GMT.`);
  return { ms: parsed, read: /GMT|UTC|[+-]\d{4}$/.test(t) ? "RFC 2822 / HTTP date" : "Text date" };
}

const pad2 = (n: number) => String(n).padStart(2, "0");

/** One instant in every common format, plus how long ago it was. */
export function timestampFormats(ms: number, zone = "UTC", now = Date.now()): { label: string; value: string }[] {
  const d = new Date(ms);
  if (Number.isNaN(d.getTime())) throw new Error("That date is out of range.");
  const off = zoneOffsetMs(ms, zone);
  const local = new Date(ms + off);
  const sign = off < 0 ? "-" : "+";
  const offStr = `${sign}${pad2(Math.floor(Math.abs(off) / 3600000))}:${pad2(Math.floor((Math.abs(off) % 3600000) / 60000))}`;
  const isoLocal = `${local.toISOString().slice(0, 23)}${off === 0 ? "Z" : offStr}`;
  const diff = (ms - now) / 1000;
  const units: [number, string][] = [[31536000, "year"], [2592000, "month"], [604800, "week"], [86400, "day"], [3600, "hour"], [60, "minute"], [1, "second"]];
  const [size, unit] = units.find(([s]) => Math.abs(diff) >= s) ?? [1, "second"];
  const rel = new Intl.RelativeTimeFormat("en", { numeric: "auto" }).format(Math.round(diff / size), unit as Intl.RelativeTimeFormatUnit);
  const zoneName = zone === "local" ? `your time zone (${realZone(zone)})` : zone;
  return [
    { label: "Unix seconds", value: String(Math.floor(ms / 1000)) },
    { label: "Unix milliseconds", value: String(ms) },
    { label: "ISO 8601 (UTC)", value: d.toISOString() },
    ...(zone === "UTC" ? [] : [{ label: `ISO 8601 (${zoneName})`, value: isoLocal }]),
    { label: "RFC 2822 / HTTP date", value: d.toUTCString() },
    { label: `SQL DATETIME (${zoneName})`, value: isoLocal.slice(0, 19).replace("T", " ") },
    { label: `Readable (${zoneName})`, value: new Intl.DateTimeFormat("en-GB", { timeZone: realZone(zone), dateStyle: "full", timeStyle: "long" }).format(d) },
    { label: "Relative to now", value: rel },
    { label: "JavaScript", value: `new Date(${ms})` },
  ];
}

/* ------------------------------------- Hashes -------------------------------------- */

export type HashAlgo = "MD5" | "SHA-1" | "SHA-256" | "SHA-384" | "SHA-512";
export const HASH_ALGOS: HashAlgo[] = ["MD5", "SHA-1", "SHA-256", "SHA-384", "SHA-512"];

const MD5_S = [7, 12, 17, 22, 5, 9, 14, 20, 4, 11, 16, 23, 6, 10, 15, 21];
const MD5_K = Array.from({ length: 64 }, (_, i) => Math.floor(Math.abs(Math.sin(i + 1)) * 2 ** 32) >>> 0);

/** MD5 (RFC 1321). WebCrypto has no MD5, and checksums still use it. */
export function md5(data: Uint8Array): Uint8Array {
  const len = data.length;
  const blocks = ((len + 8) >> 6) + 1;
  const w = new Uint32Array(blocks * 16);
  for (let i = 0; i < len; i++) w[i >> 2] |= data[i] << ((i % 4) * 8);
  w[len >> 2] |= 0x80 << ((len % 4) * 8);
  w[blocks * 16 - 2] = (len * 8) >>> 0;
  w[blocks * 16 - 1] = Math.floor((len * 8) / 2 ** 32);
  let a0 = 0x67452301, b0 = 0xefcdab89, c0 = 0x98badcfe, d0 = 0x10325476;
  for (let b = 0; b < blocks; b++) {
    let A = a0, B = b0, C = c0, D = d0;
    for (let i = 0; i < 64; i++) {
      let F: number, g: number;
      if (i < 16) [F, g] = [(B & C) | (~B & D), i];
      else if (i < 32) [F, g] = [(D & B) | (~D & C), (5 * i + 1) % 16];
      else if (i < 48) [F, g] = [B ^ C ^ D, (3 * i + 5) % 16];
      else [F, g] = [C ^ (B | ~D), (7 * i) % 16];
      F = (F + A + MD5_K[i] + w[b * 16 + g]) >>> 0;
      const s = MD5_S[(i >> 4) * 4 + (i % 4)];
      A = D;
      D = C;
      C = B;
      B = (B + ((F << s) | (F >>> (32 - s)))) >>> 0;
    }
    a0 = (a0 + A) >>> 0;
    b0 = (b0 + B) >>> 0;
    c0 = (c0 + C) >>> 0;
    d0 = (d0 + D) >>> 0;
  }
  const out = new Uint8Array(16);
  [a0, b0, c0, d0].forEach((v, i) => {
    for (let j = 0; j < 4; j++) out[i * 4 + j] = (v >>> (j * 8)) & 255;
  });
  return out;
}

function hmacMd5(key: Uint8Array, data: Uint8Array): Uint8Array {
  let k = key.length > 64 ? md5(key) : key;
  const padded = new Uint8Array(64);
  padded.set(k);
  k = padded;
  const inner = new Uint8Array(64 + data.length);
  const outer = new Uint8Array(64 + 16);
  for (let i = 0; i < 64; i++) {
    inner[i] = k[i] ^ 0x36;
    outer[i] = k[i] ^ 0x5c;
  }
  inner.set(data, 64);
  outer.set(md5(inner), 64);
  return md5(outer);
}

const asBuf = (u: Uint8Array) => u.slice().buffer as ArrayBuffer;

/** A digest, or an HMAC when a key is given. */
export async function digest(algo: HashAlgo, data: Uint8Array, hmacKey?: Uint8Array): Promise<Uint8Array> {
  if (algo === "MD5") return hmacKey ? hmacMd5(hmacKey, data) : md5(data);
  if (hmacKey) {
    if (!hmacKey.length) throw new Error("Enter a key for the HMAC.");
    const key = await crypto.subtle.importKey("raw", asBuf(hmacKey), { name: "HMAC", hash: algo }, false, ["sign"]);
    return new Uint8Array(await crypto.subtle.sign("HMAC", key, asBuf(data)));
  }
  return new Uint8Array(await crypto.subtle.digest(algo, asBuf(data)));
}

export const bytesToHex = (b: Uint8Array) => Array.from(b, (x) => x.toString(16).padStart(2, "0")).join("");
export function bytesToBase64(b: Uint8Array): string {
  let s = "";
  for (let i = 0; i < b.length; i += 0x8000) s += String.fromCharCode(...b.subarray(i, i + 0x8000));
  return btoa(s);
}

/** Normalise a pasted checksum (hex with spaces/colons, or Base64) to lowercase hex. */
export function normaliseChecksum(s: string): string {
  const t = s.trim().split(/\s+/)[0] ?? "";
  if (/^[0-9a-f:\s-]+$/i.test(t) && t.replace(/[:\s-]/g, "").length % 2 === 0) return t.replace(/[:\s-]/g, "").toLowerCase();
  try {
    return bytesToHex(Uint8Array.from(atob(t.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0)));
  } catch {
    return t.toLowerCase();
  }
}

/* --------------------------------------- JWT --------------------------------------- */

type JwtAlgInfo = { kind: "hmac"; hash: string } | { kind: "rsa" | "pss"; hash: string; saltLength?: number } | { kind: "ec"; hash: string; curve: string } | { kind: "ed" };
export const JWT_ALGS: Record<string, JwtAlgInfo> = {
  HS256: { kind: "hmac", hash: "SHA-256" },
  HS384: { kind: "hmac", hash: "SHA-384" },
  HS512: { kind: "hmac", hash: "SHA-512" },
  RS256: { kind: "rsa", hash: "SHA-256" },
  RS384: { kind: "rsa", hash: "SHA-384" },
  RS512: { kind: "rsa", hash: "SHA-512" },
  PS256: { kind: "pss", hash: "SHA-256", saltLength: 32 },
  PS384: { kind: "pss", hash: "SHA-384", saltLength: 48 },
  PS512: { kind: "pss", hash: "SHA-512", saltLength: 64 },
  ES256: { kind: "ec", hash: "SHA-256", curve: "P-256" },
  ES384: { kind: "ec", hash: "SHA-384", curve: "P-384" },
  ES512: { kind: "ec", hash: "SHA-512", curve: "P-521" },
  EdDSA: { kind: "ed" },
};

export const b64urlBytes = (b: Uint8Array) => bytesToBase64(b).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const b64urlJson = (o: unknown) => b64urlBytes(new TextEncoder().encode(JSON.stringify(o)));

function keyParams(info: JwtAlgInfo): AlgorithmIdentifier | RsaHashedImportParams | EcKeyImportParams {
  if (info.kind === "rsa") return { name: "RSASSA-PKCS1-v1_5", hash: info.hash };
  if (info.kind === "pss") return { name: "RSA-PSS", hash: info.hash };
  if (info.kind === "ec") return { name: "ECDSA", namedCurve: info.curve };
  return { name: "Ed25519" };
}
function signParams(info: JwtAlgInfo): AlgorithmIdentifier | RsaPssParams | EcdsaParams {
  if (info.kind === "pss") return { name: "RSA-PSS", saltLength: info.saltLength! };
  if (info.kind === "ec") return { name: "ECDSA", hash: info.hash };
  if (info.kind === "rsa") return { name: "RSASSA-PKCS1-v1_5" };
  return { name: "Ed25519" };
}

/** PEM → DER bytes; explains how to convert older key formats. */
export function pemToDer(pem: string, want: "PRIVATE KEY" | "PUBLIC KEY"): ArrayBuffer {
  const t = pem.trim();
  if (/BEGIN (RSA|EC) PRIVATE KEY/.test(t))
    throw new Error("This key is in the older PKCS#1/SEC1 format. Convert it with: openssl pkcs8 -topk8 -nocrypt -in key.pem -out key-pkcs8.pem");
  if (/ENCRYPTED PRIVATE KEY/.test(t)) throw new Error("This key is protected with a passphrase. Remove it first: openssl pkcs8 -in key.pem -nocrypt -out key-plain.pem");
  const m = new RegExp(`-----BEGIN ${want}-----([\\s\\S]+?)-----END ${want}-----`).exec(t);
  if (!m) throw new Error(`Paste a key that starts with -----BEGIN ${want}-----.`);
  return asBuf(Uint8Array.from(atob(m[1].replace(/\s+/g, "")), (c) => c.charCodeAt(0)));
}
const toPem = (der: ArrayBuffer, label: string) => `-----BEGIN ${label}-----\n${bytesToBase64(new Uint8Array(der)).match(/.{1,64}/g)!.join("\n")}\n-----END ${label}-----`;

/** Sign a JWT. `key` is the shared secret for HS*, or a PKCS#8 private key PEM otherwise. */
export async function signJwt(alg: string, payload: unknown, key: string, extraHeader: Record<string, unknown> = {}): Promise<string> {
  const info = JWT_ALGS[alg];
  if (!info) throw new Error(`Unknown algorithm ${alg}.`);
  const rest = Object.fromEntries(Object.entries(extraHeader).filter(([k]) => k !== "alg"));
  const header = { alg, typ: "JWT", ...rest };
  const input = `${b64urlJson(header)}.${b64urlJson(payload)}`;
  const data = asBuf(new TextEncoder().encode(input));
  let sig: ArrayBuffer;
  if (info.kind === "hmac") {
    if (!key) throw new Error("Enter the secret to sign with.");
    const k = await crypto.subtle.importKey("raw", asBuf(new TextEncoder().encode(key)), { name: "HMAC", hash: info.hash }, false, ["sign"]);
    sig = await crypto.subtle.sign("HMAC", k, data);
  } else {
    let k: CryptoKey;
    try {
      k = await crypto.subtle.importKey("pkcs8", pemToDer(key, "PRIVATE KEY"), keyParams(info), false, ["sign"]);
    } catch (e) {
      if (e instanceof Error && /openssl|Paste a key/.test(e.message)) throw e;
      throw new Error(`That private key can't be used for ${alg}. Check it's a ${info.kind === "ec" ? `${info.curve} EC` : info.kind === "ed" ? "Ed25519" : "RSA"} key.`);
    }
    sig = await crypto.subtle.sign(signParams(info), k, data);
  }
  return `${input}.${b64urlBytes(new Uint8Array(sig))}`;
}

/** Make a key pair for an asymmetric algorithm, as PEM. */
export async function generateJwtKeyPair(alg: string): Promise<{ privatePem: string; publicPem: string }> {
  const info = JWT_ALGS[alg];
  if (!info || info.kind === "hmac") throw new Error("HMAC algorithms use a shared secret, not a key pair.");
  const params =
    info.kind === "rsa" || info.kind === "pss"
      ? { ...(keyParams(info) as RsaHashedImportParams), modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]) }
      : keyParams(info);
  const pair = (await crypto.subtle.generateKey(params as RsaHashedKeyGenParams, true, ["sign", "verify"])) as CryptoKeyPair;
  return {
    privatePem: toPem(await crypto.subtle.exportKey("pkcs8", pair.privateKey), "PRIVATE KEY"),
    publicPem: toPem(await crypto.subtle.exportKey("spki", pair.publicKey), "PUBLIC KEY"),
  };
}

/** Verify a token's signature with the secret (HS*) or a public key PEM. */
export async function verifyJwt(token: string, key: string): Promise<boolean> {
  const [h, p, s] = token.split(".");
  const alg = JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(h.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0)))).alg as string;
  const info = JWT_ALGS[alg];
  const sig = asBuf(Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0)));
  const data = asBuf(new TextEncoder().encode(`${h}.${p}`));
  if (info.kind === "hmac") {
    const k = await crypto.subtle.importKey("raw", asBuf(new TextEncoder().encode(key)), { name: "HMAC", hash: info.hash }, false, ["verify"]);
    return crypto.subtle.verify("HMAC", k, sig, data);
  }
  const k = await crypto.subtle.importKey("spki", pemToDer(key, "PUBLIC KEY"), keyParams(info), false, ["verify"]);
  return crypto.subtle.verify(signParams(info), k, sig, data);
}

/* ------------------------------------ Mock data ------------------------------------ */

/** Small fast seeded PRNG (mulberry32), so a seed always gives the same data. */
export function makeRng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const FIRST = "Ada Grace Alan Linus Margaret Katherine Tim Radia Barbara Dennis Frances Hedy Ken Sophie Yuki Priya Arjun Wei Mei Omar Leila Kwame Amara Diego Sofia Lucas Emma Noah Olivia Mateo Aisha Hiroshi Hana Ivan Elena Tomás Ines Kofi Zanele Liam Chloe Ravi Ananya Jamal Nadia Erik Freya Pablo Lucia Min-jun Seo-yeon Tariq Fatima Luca Giulia Oskar Maja Nikhil Kavya".split(" ");
const LAST = "Lovelace Hopper Turing Torvalds Hamilton Johnson Berners-Lee Perlman Liskov Ritchie Allen Lamarr Thompson Wilson Tanaka Sharma Patel Chen Wang Haddad Rahimi Mensah Okafor Garcia Rossi Martin Dubois Müller Silva Khan Sato Kim Petrov Ivanova Novak Costa Larsen Nielsen Moreau Fischer Nakamura Singh Iyer Ahmed Hassan Andersson Lindqvist Fernández López Park Lee Ali Bianchi Romano Kowalski Nowak Mehta Reddy".split(" ");
const CITIES: [string, string, string][] = [
  ["London", "United Kingdom", "GB"], ["Manchester", "United Kingdom", "GB"], ["New York", "United States", "US"], ["Austin", "United States", "US"], ["Seattle", "United States", "US"], ["Toronto", "Canada", "CA"],
  ["Berlin", "Germany", "DE"], ["Munich", "Germany", "DE"], ["Paris", "France", "FR"], ["Lyon", "France", "FR"], ["Madrid", "Spain", "ES"], ["Lisbon", "Portugal", "PT"], ["Amsterdam", "Netherlands", "NL"],
  ["Stockholm", "Sweden", "SE"], ["Warsaw", "Poland", "PL"], ["Milan", "Italy", "IT"], ["Bengaluru", "India", "IN"], ["Mumbai", "India", "IN"], ["Delhi", "India", "IN"], ["Ahmedabad", "India", "IN"],
  ["Singapore", "Singapore", "SG"], ["Tokyo", "Japan", "JP"], ["Seoul", "South Korea", "KR"], ["Sydney", "Australia", "AU"], ["Melbourne", "Australia", "AU"], ["Auckland", "New Zealand", "NZ"],
  ["São Paulo", "Brazil", "BR"], ["Mexico City", "Mexico", "MX"], ["Buenos Aires", "Argentina", "AR"], ["Lagos", "Nigeria", "NG"], ["Nairobi", "Kenya", "KE"], ["Cape Town", "South Africa", "ZA"], ["Dubai", "United Arab Emirates", "AE"],
];
const STREETS = "Oak Maple Cedar Elm Pine Park Lake Hill Station Church Mill River Market Bridge Garden Victoria King Queen High North".split(" ");
const STREET_KIND = "Street Road Avenue Lane Way Drive Close".split(" ");
const CO_A = "Blue Northern Bright Silver Open Clear Quiet Swift Green Golden Little Red Atlas Harbor Summit Lumen Nimbus Pioneer".split(" ");
const CO_B = "Labs Works Studio Systems Foods Logistics Health Analytics Robotics Media Supply Bank Energy Software Partners".split(" ");
const JOBS = "Software Engineer|Product Manager|Designer|Data Analyst|Support Specialist|Marketing Lead|Sales Manager|DevOps Engineer|Accountant|Recruiter|QA Engineer|Content Writer|Operations Manager|CTO|Founder".split("|");
const ADJ = "Classic Compact Wireless Organic Stainless Recycled Smart Portable Handmade Premium Everyday Lightweight Ergonomic Waterproof".split(" ");
const NOUN = "Mug Backpack Desk Lamp Notebook Headphones Water Bottle Keyboard Chair Jacket Sneakers Blender Kettle Speaker Plant Pot Wallet".split(" ");
const LOREM = "lorem ipsum dolor sit amet consectetur adipiscing elit sed do eiusmod tempor incididunt ut labore et dolore magna aliqua enim ad minim veniam quis nostrud exercitation ullamco laboris nisi aliquip ex ea commodo consequat".split(" ");
const MAIL_DOMAINS = ["example.com", "example.org", "example.net"];

export interface FakeCtx {
  rng: () => number;
  index: number;
  now: number;
}
const pick = <T,>(c: FakeCtx, a: readonly T[]) => a[Math.floor(c.rng() * a.length)];
const int = (c: FakeCtx, min: number, max: number) => min + Math.floor(c.rng() * (max - min + 1));
const ascii = (s: string) => s.normalize("NFKD").replace(/[̀-ͯ]/g, "").replace(/[^A-Za-z0-9]+/g, "").toLowerCase();
const uuid4 = (c: FakeCtx) => {
  const h = Array.from({ length: 32 }, () => Math.floor(c.rng() * 16).toString(16));
  h[12] = "4";
  h[16] = "89ab"[Math.floor(c.rng() * 4)];
  const s = h.join("");
  return `${s.slice(0, 8)}-${s.slice(8, 12)}-${s.slice(12, 16)}-${s.slice(16, 20)}-${s.slice(20)}`;
};
const words = (c: FakeCtx, n: number) => Array.from({ length: n }, () => pick(c, LOREM)).join(" ");
const sentence = (c: FakeCtx) => {
  const s = words(c, int(c, 6, 12));
  return s[0].toUpperCase() + s.slice(1) + ".";
};
const DAY = 86400000;
const num = (s: string | undefined, d: number) => (s === undefined || s === "" || Number.isNaN(Number(s)) ? d : Number(s));

/** Every field type the mock tools understand: name → [description, generator]. */
export const FAKE_TYPES: Record<string, [string, (c: FakeCtx, a: string[]) => unknown]> = {
  id: ["1, 2, 3… in row order", (c, a) => num(a[0], 1) + c.index],
  uuid: ["Random UUID v4", (c) => uuid4(c)],
  firstName: ["First name", (c) => pick(c, FIRST)],
  lastName: ["Last name", (c) => pick(c, LAST)],
  name: ["Full name", (c) => `${pick(c, FIRST)} ${pick(c, LAST)}`],
  username: ["Username like ada_lovelace42", (c) => `${ascii(pick(c, FIRST))}_${ascii(pick(c, LAST))}${int(c, 1, 99)}`],
  email: ["Email at example.com/.org/.net", (c) => `${ascii(pick(c, FIRST))}.${ascii(pick(c, LAST))}@${pick(c, MAIL_DOMAINS)}`],
  phone: ["Fictional phone, +1 555-01xx", (c) => `+1 ${int(c, 201, 989)}-555-01${String(int(c, 0, 99)).padStart(2, "0")}`],
  company: ["Company name", (c) => `${pick(c, CO_A)} ${pick(c, CO_B)}`],
  jobTitle: ["Job title", (c) => pick(c, JOBS)],
  street: ["Street address", (c) => `${int(c, 1, 250)} ${pick(c, STREETS)} ${pick(c, STREET_KIND)}`],
  city: ["City", (c) => pick(c, CITIES)[0]],
  country: ["Country", (c) => pick(c, CITIES)[1]],
  countryCode: ["ISO country code", (c) => pick(c, CITIES)[2]],
  zip: ["Postal code (5 digits)", (c) => String(int(c, 10000, 99999))],
  lat: ["Latitude", (c) => Number((c.rng() * 180 - 90).toFixed(5))],
  lng: ["Longitude", (c) => Number((c.rng() * 360 - 180).toFixed(5))],
  url: ["URL on example.com", (c) => `https://example.com/${words(c, 2).replace(/ /g, "-")}`],
  ip: ["IPv4 from documentation ranges", (c) => `${pick(c, ["192.0.2", "198.51.100", "203.0.113"])}.${int(c, 1, 254)}`],
  date: ["Date in the last 2 years (YYYY-MM-DD)", (c) => new Date(c.now - Math.floor(c.rng() * 730) * DAY).toISOString().slice(0, 10)],
  datetime: ["ISO date-time in the last 2 years", (c) => new Date(c.now - Math.floor(c.rng() * 730 * DAY)).toISOString().replace(/\.\d{3}Z$/, "Z")],
  futureDate: ["Date in the next year", (c) => new Date(c.now + Math.floor(c.rng() * 365 + 1) * DAY).toISOString().slice(0, 10)],
  bool: ["true or false", (c) => c.rng() < 0.5],
  int: ["Whole number: int min max", (c, a) => int(c, num(a[0], 0), num(a[1], 100))],
  float: ["Decimal: float min max decimals", (c, a) => Number((num(a[0], 0) + c.rng() * (num(a[1], 1) - num(a[0], 0))).toFixed(num(a[2], 2)))],
  price: ["Price: price min max", (c, a) => Number((num(a[0], 5) + c.rng() * (num(a[1], 200) - num(a[0], 5))).toFixed(2))],
  currency: ["Currency code", (c) => pick(c, ["USD", "EUR", "GBP", "INR", "JPY", "AUD", "CAD", "SGD"])],
  product: ["Product name", (c) => `${pick(c, ADJ)} ${pick(c, NOUN)}`],
  sku: ["SKU like ABC-12345", (c) => `${Array.from({ length: 3 }, () => String.fromCharCode(65 + int(c, 0, 25))).join("")}-${int(c, 10000, 99999)}`],
  color: ["Hex colour", (c) => "#" + Math.floor(c.rng() * 0x1000000).toString(16).padStart(6, "0")],
  word: ["One placeholder word", (c) => pick(c, LOREM)],
  words: ["Placeholder words: words n", (c, a) => words(c, num(a[0], 3))],
  sentence: ["Placeholder sentence", (c) => sentence(c)],
  paragraph: ["Placeholder paragraph", (c) => Array.from({ length: int(c, 3, 5) }, () => sentence(c)).join(" ")],
  enum: ["One of the given values: enum a|b|c", (c, a) => pick(c, (a.join(" ") || "a|b|c").split("|"))],
};

/** One value for a field written like "int 1 50" or "enum free|pro". */
export function fakeValue(spec: string, c: FakeCtx): unknown {
  const [type, ...args] = spec.trim().split(/\s+/);
  const f = FAKE_TYPES[type] ?? FAKE_TYPES[Object.keys(FAKE_TYPES).find((k) => k.toLowerCase() === type.toLowerCase()) ?? ""];
  if (!f) throw new Error(`Unknown field type “${type}”. Use one of: ${Object.keys(FAKE_TYPES).join(", ")}.`);
  return f[1](c, args);
}

export const fakeTypeList = () => Object.entries(FAKE_TYPES).map(([k, [d]]) => `${k}: ${d}`).join("\n");

/** "column: type args" lines → column names and field specs. */
export function parseColumns(text: string): [string, string][] {
  const cols = text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l && !l.startsWith("#"))
    .map((l) => {
      const m = /^([^:]+):\s*(.+)$/.exec(l);
      if (!m) throw new Error(`“${l}” needs a type, like ${l.replace(/:\s*$/, "")}: name`);
      return [m[1].trim(), m[2].trim()] as [string, string];
    });
  if (!cols.length) throw new Error("Add at least one column, like email: email");
  return cols;
}

/** Rows of fake values for the columns. */
/** Start of today (UTC), so a seed gives the same data all day. */
export const mockNow = () => Math.floor(Date.now() / 86400000) * 86400000;

export function mockRows(cols: [string, string][], count: number, seed: number, now = mockNow()): Record<string, unknown>[] {
  const rng = makeRng(seed);
  const n = Math.max(1, Math.min(10000, Math.floor(count) || 1));
  return Array.from({ length: n }, (_, index) => {
    const c = { rng, index, now };
    return Object.fromEntries(cols.map(([name, spec]) => [name, fakeValue(spec, c)]));
  });
}

/** CSV text with proper quoting. */
export function toCsvText(rows: Record<string, unknown>[], delimiter = ",", header = true): string {
  const cols = rows.length ? Object.keys(rows[0]) : [];
  const cell = (v: unknown) => {
    const s = v === null || v === undefined ? "" : typeof v === "object" ? JSON.stringify(v) : String(v);
    return s.includes(delimiter) || /["\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  return [...(header ? [cols.map(cell).join(delimiter)] : []), ...rows.map((r) => cols.map((c) => cell(r[c])).join(delimiter))].join("\n");
}

export const seedFrom = (v: unknown) => (Number(v) > 0 ? Math.floor(Number(v)) : Math.floor(Math.random() * 2 ** 31));

/** Fill a JSON template: "{{type args}}" strings become values; ["{{repeat min max}}", item] makes arrays. */
export function fillTemplate(tpl: unknown, c: FakeCtx): unknown {
  if (typeof tpl === "string") {
    const whole = /^\{\{\s*([^{}]+?)\s*\}\}$/.exec(tpl);
    if (whole) return fakeValue(whole[1], c);
    return tpl.replace(/\{\{\s*([^{}]+?)\s*\}\}/g, (_m, s: string) => String(fakeValue(s, c)));
  }
  if (Array.isArray(tpl)) {
    const rep = typeof tpl[0] === "string" ? /^\{\{\s*repeat\s+(\d+)(?:\s+(\d+))?\s*\}\}$/.exec(tpl[0]) : null;
    if (rep) {
      const n = rep[2] ? Number(rep[1]) + Math.floor(c.rng() * (Number(rep[2]) - Number(rep[1]) + 1)) : Number(rep[1]);
      return Array.from({ length: n }, () => fillTemplate(tpl[1], c));
    }
    return tpl.map((x) => fillTemplate(x, c));
  }
  if (tpl && typeof tpl === "object") return Object.fromEntries(Object.entries(tpl).map(([k, v]) => [k, fillTemplate(v, c)]));
  return tpl;
}

/** N records from a template. */
export function mockFromTemplate(tpl: unknown, count: number, seed: number, now = mockNow()): unknown[] {
  const rng = makeRng(seed);
  const n = Math.max(1, Math.min(5000, Math.floor(count) || 1));
  return Array.from({ length: n }, (_, index) => fillTemplate(tpl, { rng, index, now }));
}

/** Ready-made datasets: column specs with a sensible order. */
export const MOCK_DATASETS: Record<string, { label: string; table: string; cols: [string, string][] }> = {
  users: { label: "Users", table: "users", cols: [["id", "id"], ["first_name", "firstName"], ["last_name", "lastName"], ["email", "email"], ["username", "username"], ["phone", "phone"], ["city", "city"], ["country", "countryCode"], ["plan", "enum free|pro|team|enterprise"], ["is_active", "bool"], ["created_at", "datetime"]] },
  orders: { label: "Orders", table: "orders", cols: [["id", "id 1001"], ["order_uuid", "uuid"], ["customer_name", "name"], ["customer_email", "email"], ["total", "price 8 640"], ["currency", "currency"], ["items", "int 1 6"], ["status", "enum pending|paid|shipped|delivered|refunded"], ["ordered_at", "datetime"]] },
  products: { label: "Products", table: "products", cols: [["id", "id"], ["sku", "sku"], ["name", "product"], ["price", "price 4 400"], ["stock", "int 0 500"], ["color", "color"], ["category", "enum home|kitchen|office|outdoor|electronics"], ["rating", "float 1 5 1"], ["description", "sentence"]] },
  companies: { label: "Companies", table: "companies", cols: [["id", "id"], ["name", "company"], ["website", "url"], ["industry", "enum software|retail|health|finance|logistics|media"], ["employees", "int 3 5000"], ["city", "city"], ["country", "country"], ["founded", "int 1980 2025"]] },
  transactions: { label: "Transactions", table: "transactions", cols: [["id", "uuid"], ["account", "int 10000000 99999999"], ["amount", "float -2500 2500 2"], ["currency", "currency"], ["type", "enum card|transfer|refund|fee|deposit"], ["merchant", "company"], ["ip", "ip"], ["created_at", "datetime"]] },
  posts: { label: "Blog posts", table: "posts", cols: [["id", "id"], ["title", "sentence"], ["slug", "words 4"], ["author", "name"], ["body", "paragraph"], ["published", "bool"], ["views", "int 0 25000"], ["published_on", "date"]] },
};

export type MockFormat = "json" | "ndjson" | "csv" | "sql" | "typescript";

/** A dataset in the chosen output format. */
export function mockDataset(kind: string, count: number, format: MockFormat, seed: number, now = mockNow()): string {
  const ds = MOCK_DATASETS[kind] ?? MOCK_DATASETS.users;
  const rows = mockRows(ds.cols, count, seed, now).map((r) => (r.slug !== undefined ? { ...r, slug: String(r.slug).replace(/ /g, "-") } : r));
  if (format === "ndjson") return rows.map((r) => JSON.stringify(r)).join("\n");
  if (format === "csv") return toCsvText(rows);
  if (format === "sql") {
    const columns = ds.cols.map(([c]) => c);
    return buildInserts(columns, rows.map((r) => columns.map((c) => r[c])), { table: ds.table, dialect: "postgres", batch: 500, create: true }).sql;
  }
  if (format === "typescript") {
    const name = singular(ds.table);
    return `${jsonToTypeScript(rows[0], { root: name })}\n\nexport const ${ds.table}: ${name}[] = ${JSON.stringify(rows, null, 2)};`;
  }
  return JSON.stringify(rows, null, 2);
}

/* ------------------------------------ ASCII table ---------------------------------- */

const CONTROL_NAMES =
  "NUL Null|SOH Start of heading|STX Start of text|ETX End of text|EOT End of transmission|ENQ Enquiry|ACK Acknowledge|BEL Bell|BS Backspace|HT Horizontal tab|LF Line feed (new line)|VT Vertical tab|FF Form feed|CR Carriage return|SO Shift out|SI Shift in|DLE Data link escape|DC1 Device control 1 (XON)|DC2 Device control 2|DC3 Device control 3 (XOFF)|DC4 Device control 4|NAK Negative acknowledge|SYN Synchronous idle|ETB End of transmission block|CAN Cancel|EM End of medium|SUB Substitute|ESC Escape|FS File separator|GS Group separator|RS Record separator|US Unit separator".split("|");
const ESCAPES: Record<number, string> = { 0: "\\0", 7: "\\a", 8: "\\b", 9: "\\t", 10: "\\n", 11: "\\v", 12: "\\f", 13: "\\r", 27: "\\e" };
const HTML_NAMED: Record<number, string> = { 34: "&quot;", 38: "&amp;", 39: "&apos;", 60: "&lt;", 62: "&gt;" };

export interface AsciiRow {
  dec: number;
  hex: string;
  oct: string;
  bin: string;
  char: string;
  name: string;
  html: string;
  escape?: string;
  control: boolean;
}

/** All 128 ASCII characters with their codes and names. */
export const ASCII_TABLE: AsciiRow[] = Array.from({ length: 128 }, (_, d) => {
  const control = d < 32 || d === 127;
  const [abbr, ...rest] = d < 32 ? CONTROL_NAMES[d].split(" ") : d === 127 ? ["DEL", "Delete"] : [];
  const char = d === 32 ? "␠" : control ? abbr : String.fromCharCode(d);
  const name = d === 32 ? "Space" : control ? rest.join(" ") : /[A-Z]/.test(char) ? `Capital ${char}` : /[a-z]/.test(char) ? `Small ${char}` : /\d/.test(char) ? `Digit ${char}` : char;
  return {
    dec: d,
    hex: d.toString(16).toUpperCase().padStart(2, "0"),
    oct: d.toString(8).padStart(3, "0"),
    bin: d.toString(2).padStart(7, "0"),
    char,
    name,
    html: HTML_NAMED[d] ?? `&#${d};`,
    escape: ESCAPES[d],
    control,
  };
});

/* ------------------------------------- Keyboard ------------------------------------ */

export interface KeyInfo {
  key: string;
  code: string;
  location: number;
  ctrlKey: boolean;
  altKey: boolean;
  shiftKey: boolean;
  metaKey: boolean;
}

const MODIFIER_KEYS = new Set(["Control", "Alt", "Shift", "Meta", "AltGraph", "OS"]);
const LOCATIONS = ["Standard", "Left", "Right", "Numpad"];
export const keyLocationName = (n: number) => LOCATIONS[n] ?? "Unknown";

/** "Ctrl + Shift + K" style name for a key press (⌘ ⌥ ⇧ on a Mac). */
export function keyCombo(e: KeyInfo, mac = false): string {
  const parts: string[] = [];
  if (e.ctrlKey) parts.push(mac ? "⌃ Control" : "Ctrl");
  if (e.altKey) parts.push(mac ? "⌥ Option" : "Alt");
  if (e.shiftKey) parts.push(mac ? "⇧ Shift" : "Shift");
  if (e.metaKey) parts.push(mac ? "⌘ Cmd" : "Win");
  if (!MODIFIER_KEYS.has(e.key)) {
    const k = e.key === " " ? "Space" : e.key.length === 1 ? (/^Key[A-Z]$/.test(e.code) ? e.code.slice(3) : /^Digit\d$/.test(e.code) ? e.code.slice(5) : e.key.toUpperCase()) : e.key;
    parts.push(k);
  }
  return parts.join(" + ");
}

const SHORTCUTS: Record<string, string> = {
  C: "Copy", X: "Cut", V: "Paste", Z: "Undo", Y: "Redo", A: "Select all", S: "Save", F: "Find", P: "Print", O: "Open",
  N: "New window", T: "New tab", W: "Close tab", R: "Reload", L: "Go to the address bar", D: "Bookmark this page", H: "History",
  J: "Downloads", K: "Search or command palette in many apps", B: "Bold", I: "Italic", U: "Underline", E: "Search from the address bar",
  "+": "Zoom in", "=": "Zoom in", "-": "Zoom out", "0": "Reset zoom", Tab: "Next tab", Enter: "Send or confirm",
};
const SHIFT_SHORTCUTS: Record<string, string> = { Z: "Redo", T: "Reopen the last closed tab", N: "New private window", R: "Reload without cache", Tab: "Previous tab", P: "Command palette (VS Code)", I: "Developer tools", Delete: "Clear browsing data" };

/** What a combination usually does in browsers and common apps. */
export function shortcutMeaning(e: KeyInfo, mac = false): string | null {
  const primary = mac ? e.metaKey : e.ctrlKey;
  const k = keyCombo({ ...e, ctrlKey: false, altKey: false, shiftKey: false, metaKey: false }, mac);
  if (!k) return null;
  if (!primary && !e.altKey) {
    const plain: Record<string, string> = { F1: "Help", F5: "Reload", F11: "Full screen", F12: "Developer tools", Escape: "Cancel or close", Tab: "Move to the next field", Enter: "Confirm", "PrintScreen": "Screenshot" };
    return e.shiftKey && k === "Tab" ? "Move to the previous field" : plain[k] ?? null;
  }
  if (primary && !e.altKey) return (e.shiftKey ? SHIFT_SHORTCUTS[k] : SHORTCUTS[k]) ?? null;
  if (e.altKey && !primary && (k === "ArrowLeft" || k === "ArrowRight")) return k === "ArrowLeft" ? "Back" : "Forward";
  if (e.altKey && !primary && k === "F4" && !mac) return "Close the window";
  return null;
}

/* ----------------------------------- Playgrounds ----------------------------------- */

/** Console formatting used inside the sandboxes (its source is injected there, so it must stay self-contained). */
export function formatConsoleValue(v: unknown, d = 0, seen: WeakSet<object> = new WeakSet()): string {
  if (typeof v === "string") return d ? JSON.stringify(v) : v;
  if (typeof v === "function") return "ƒ " + ((v as { name?: string }).name || "anonymous") + "()";
  if (typeof v === "bigint") return String(v) + "n";
  if (v === undefined || v === null || typeof v !== "object") return String(v);
  if (v instanceof Error) return (v.name || "Error") + ": " + v.message;
  if (typeof Element !== "undefined" && v instanceof Element) {
    const cls = typeof v.className === "string" && v.className.trim() ? "." + v.className.trim().split(/\s+/).join(".") : "";
    return "<" + v.tagName.toLowerCase() + (v.id ? "#" + v.id : "") + cls + ">";
  }
  if (seen.has(v as object)) return "[Circular]";
  seen.add(v as object);
  if (d > 3) return Array.isArray(v) ? "[…]" : "{…}";
  if (Array.isArray(v)) return "[" + v.slice(0, 100).map((x) => formatConsoleValue(x, d + 1, seen)).join(", ") + (v.length > 100 ? ", …" : "") + "]";
  if (v instanceof Map) return "Map(" + v.size + ") {" + Array.from(v).slice(0, 50).map((e) => formatConsoleValue(e[0], d + 1, seen) + " => " + formatConsoleValue(e[1], d + 1, seen)).join(", ") + "}";
  if (v instanceof Set) return "Set(" + v.size + ") {" + Array.from(v).slice(0, 50).map((x) => formatConsoleValue(x, d + 1, seen)).join(", ") + "}";
  if (v instanceof Date) return isNaN(v.getTime()) ? "Invalid Date" : v.toISOString();
  const keys = Object.keys(v as object);
  return "{" + keys.slice(0, 50).map((k) => k + ": " + formatConsoleValue((v as Record<string, unknown>)[k], d + 1, seen)).join(", ") + (keys.length > 50 ? ", …" : "") + "}";
}

/** Injected first into the preview frame: forwards console output, errors and alert() to the page. */
export const CONSOLE_SHIM =
  "(function(){var fmt=" +
  formatConsoleValue.toString() +
  ';var send=function(t,a){try{parent.postMessage({__pg:1,type:t,args:Array.prototype.map.call(a,function(x){return fmt(x)})},"*")}catch(e){}};' +
  '["log","info","warn","error","debug","table"].forEach(function(t){var o=console[t];console[t]=function(){send(t==="table"?"log":t,arguments);if(o)o.apply(console,arguments)}});' +
  'window.alert=function(m){send("info",["alert: "+m])};window.confirm=function(m){send("info",["confirm: "+m+" (answered OK)"]);return true};window.prompt=function(m){send("info",["prompt: "+m+" (no answer)"]);return null};' +
  'addEventListener("error",function(e){send("error",[e.message+(e.lineno?" (line "+e.lineno+")":"")])});' +
  'addEventListener("unhandledrejection",function(e){send("error",["Unhandled promise rejection: "+fmt(e.reason)])});})();';

/** A complete, locked-down document for the preview frame. `network` allows https images, fonts, styles and scripts (never fetch/XHR). */
export function buildPlaygroundDoc(o: { html: string; css: string; js: string; network?: boolean }): string {
  const csp = o.network
    ? "default-src 'none'; script-src 'unsafe-inline' https:; style-src 'unsafe-inline' https:; img-src https: data: blob:; font-src https: data:; media-src https: data: blob:; connect-src 'none'; form-action 'none'"
    : "default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data: blob:; font-src data:; form-action 'none'";
  const css = o.css.replace(/<\/style/gi, "<\\/style");
  const js = o.js.replace(/<\/script/gi, "<\\/script");
  return `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta http-equiv="Content-Security-Policy" content="${csp}"><script>${CONSOLE_SHIM}</script><style>${css}</style></head><body>${o.html}${js.trim() ? `<script>${js}</script>` : ""}</body></html>`;
}

/** The same page without the sandbox plumbing, for downloading. */
export const exportPlaygroundHtml = (o: { html: string; css: string; js: string }) =>
  `<!doctype html>\n<html lang="en">\n<head>\n<meta charset="utf-8">\n<meta name="viewport" content="width=device-width, initial-scale=1">\n<title>Playground</title>\n<style>\n${o.css}\n</style>\n</head>\n<body>\n${o.html}\n${o.js.trim() ? `<script>\n${o.js}\n</script>\n` : ""}</body>\n</html>\n`;

/** Worker source for the JavaScript playground: console forwarding, network switched off, async wrapper. */
export function buildWorkerSource(code: string): { source: string; offset: number } {
  const pre = [
    "const fmt = " + formatConsoleValue.toString() + ";",
    "const send = (type, args) => postMessage({ __pg: 1, type, args: Array.from(args, (a) => fmt(a)) });",
    '["log", "info", "warn", "error", "debug", "table"].forEach((t) => { console[t] = (...a) => send(t === "table" ? "log" : t, a); });',
    'const offline = () => { throw new Error("Network access is turned off in this playground."); };',
    'self.fetch = () => Promise.reject(new Error("Network access is turned off in this playground."));',
    "self.XMLHttpRequest = undefined; self.WebSocket = undefined; self.EventSource = undefined; self.importScripts = offline;",
    'self.addEventListener("unhandledrejection", (e) => send("error", ["Unhandled promise rejection: " + fmt(e.reason)]));',
    "(async () => {",
  ];
  const post = ['})().then(() => postMessage({ __done: 1 }), (e) => { send("error", [e && e.stack ? String(e.stack) : fmt(e)]); postMessage({ __done: 1, failed: 1 }); });'];
  const head = pre.join("\n");
  return { source: [head, code, ...post].join("\n"), offset: head.split("\n").length };
}

/** Turn blob:…:LINE:COL in a worker error into the user's own line numbers; frames from the wrapper code are dropped. */
export function mapWorkerLines(msg: string, offset: number, codeLines = Infinity): string {
  return msg
    .split("\n")
    .filter((line) => {
      const m = /blob:[^\s)]+:(\d+):\d+/.exec(line);
      if (!m) return true;
      const l = Number(m[1]) - offset;
      return l >= 1 && l <= codeLines;
    })
    .map((line) => line.replace(/\(?blob:[^\s)]+:(\d+):(\d+)\)?/g, (_m, l: string, c: string) => `(line ${Number(l) - offset}:${c})`))
    .join("\n");
}

/* ---------------------------------- Code to image ---------------------------------- */

export interface CodeTheme {
  id: string;
  name: string;
  dark: boolean;
  bg: string;
  fg: string;
  comment: string;
  keyword: string;
  string: string;
  number: string;
  title: string;
  attr: string;
}

/** Syntax colours for code images (our own palettes). */
export const CODE_THEMES: CodeTheme[] = [
  { id: "midnight", name: "Midnight", dark: true, bg: "#14161c", fg: "#e6e6e6", comment: "#7d8590", keyword: "#ff7b72", string: "#a5d6ff", number: "#79c0ff", title: "#d2a8ff", attr: "#ffa657" },
  { id: "forest", name: "Forest", dark: true, bg: "#132019", fg: "#e3efe6", comment: "#6f8f7a", keyword: "#7ee0a1", string: "#f2cc8f", number: "#f4a259", title: "#8ecae6", attr: "#e0b1cb" },
  { id: "paper", name: "Paper", dark: false, bg: "#fbfaf7", fg: "#24292f", comment: "#8a8f98", keyword: "#cf222e", string: "#0a3069", number: "#0550ae", title: "#8250df", attr: "#953800" },
  { id: "sand", name: "Sand", dark: false, bg: "#f6efe3", fg: "#3b3026", comment: "#9b8b77", keyword: "#a63d40", string: "#4c6f3a", number: "#b05f1c", title: "#3d5a80", attr: "#7d4e9e" },
];

export const CODE_BACKGROUNDS: { id: string; name: string; css: string }[] = [
  { id: "sunset", name: "Sunset", css: "linear-gradient(135deg, #f97316 0%, #db2777 100%)" },
  { id: "ocean", name: "Ocean", css: "linear-gradient(135deg, #0ea5e9 0%, #4f46e5 100%)" },
  { id: "mint", name: "Mint", css: "linear-gradient(135deg, #34d399 0%, #0d9488 100%)" },
  { id: "graphite", name: "Graphite", css: "linear-gradient(135deg, #4b5563 0%, #111827 100%)" },
  { id: "cream", name: "Cream", css: "#efe9dd" },
  { id: "none", name: "None (transparent)", css: "transparent" },
];

/** Scoped CSS that colours highlight.js output with a theme. */
export function codeThemeCss(scope: string, t: CodeTheme): string {
  const s = (cls: string, color: string, extra = "") => `${cls.split(",").map((c) => `${scope} ${c}`).join(",")}{color:${color};${extra}}`;
  return [
    `${scope}{color:${t.fg}}`,
    s(".hljs-comment,.hljs-quote", t.comment, "font-style:italic"),
    s(".hljs-keyword,.hljs-selector-tag,.hljs-literal,.hljs-built_in,.hljs-meta .hljs-keyword,.hljs-doctag", t.keyword),
    s(".hljs-string,.hljs-regexp,.hljs-addition,.hljs-template-tag,.hljs-meta .hljs-string", t.string),
    s(".hljs-number,.hljs-symbol,.hljs-bullet,.hljs-variable.constant_", t.number),
    s(".hljs-title,.hljs-title.function_,.hljs-title.class_,.hljs-section,.hljs-name,.hljs-selector-id,.hljs-selector-class", t.title),
    s(".hljs-attr,.hljs-attribute,.hljs-property,.hljs-params,.hljs-type,.hljs-variable,.hljs-meta,.hljs-tag", t.attr),
    s(".hljs-deletion", t.keyword),
  ].join("\n");
}
