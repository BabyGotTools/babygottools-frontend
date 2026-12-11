import TurndownService from "turndown";
import { gfm } from "turndown-plugin-gfm";
import { Marked } from "marked";
import { diffLines } from "diff";

/**
 * Pure text engines for the kit Text tools. No DOM access, so every function
 * is unit-tested in tests/kit/text.test.ts.
 */

/** Split on any line ending (\n, \r\n, \r). */
export const toLines = (text: string): string[] => (text === "" ? [] : text.split(/\r\n|\r|\n/));

const isBlank = (line: string, whitespaceCounts: boolean) => (whitespaceCounts ? line.trim() === "" : line === "");

/* ------------------------------ Remove Empty Lines ------------------------------ */

export interface RemoveEmptyLinesOptions {
  /** Treat lines holding only spaces/tabs as empty (default true). */
  whitespaceOnly?: boolean;
  /** Keep one blank line where several were in a row, instead of removing all. */
  collapse?: boolean;
}

export function removeEmptyLines(text: string, o: RemoveEmptyLinesOptions = {}) {
  const ws = o.whitespaceOnly ?? true;
  const lines = toLines(text);
  const out: string[] = [];
  let prevBlank = false;
  for (const line of lines) {
    const blank = isBlank(line, ws);
    if (!blank) out.push(line);
    else if (o.collapse && !prevBlank && out.length > 0) out.push("");
    prevBlank = blank;
  }
  // A collapsed trailing blank line is noise.
  while (o.collapse && out.length && out[out.length - 1] === "") out.pop();
  return { output: out.join("\n"), removed: lines.length - out.length, kept: out.length };
}

/* -------------------------------- Trim Whitespace ------------------------------- */

export type TrimSide = "both" | "start" | "end";

/** Trim spaces, tabs and other Unicode whitespace at the start and/or end of every line. */
export function trimLines(text: string, side: TrimSide = "both") {
  const lines = toLines(text);
  let changed = 0;
  const out = lines.map((line) => {
    const t = side === "start" ? line.trimStart() : side === "end" ? line.trimEnd() : line.trim();
    if (t !== line) changed++;
    return t;
  });
  return { output: out.join("\n"), changed };
}

/* ------------------------------ Remove Extra Spaces ----------------------------- */

export interface ExtraSpacesOptions {
  /** Also collapse tabs (and mixed space/tab runs) into one space. */
  tabs?: boolean;
  /** Trim the start and end of each line too. */
  trim?: boolean;
}

/** Collapse runs of horizontal whitespace into one space. Line breaks are never merged. */
export function removeExtraSpaces(text: string, o: ExtraSpacesOptions = {}) {
  const tabs = o.tabs ?? true;
  const trim = o.trim ?? true;
  // Spaces plus Unicode space separators (NBSP, thin space…); tabs only when asked.
  const run = tabs ? /[ \t  -   　]{2,}|\t/g : /[   -   　]{2,}/g;
  let collapsed = 0;
  const out = toLines(text).map((line) => {
    let l = line.replace(run, (m) => {
      collapsed++;
      return " ";
    });
    if (trim) l = l.trim();
    return l;
  });
  return { output: out.join("\n"), collapsed };
}

/* --------------------------------- Reverse Lines -------------------------------- */

export type ReverseMode = "lines" | "characters" | "words";

/** Reverse line order, or the characters / words inside each line. A trailing newline stays at the end. */
export function reverseText(text: string, mode: ReverseMode = "lines") {
  const trailing = /\r?\n$/.test(text);
  const lines = toLines(trailing ? text.replace(/\r?\n$/, "") : text);
  let out: string[];
  if (mode === "lines") out = [...lines].reverse();
  // Array.from splits by code point, so emoji and accented letters survive.
  else if (mode === "characters") out = lines.map((l) => Array.from(l).reverse().join(""));
  else out = lines.map((l) => l.split(/(\s+)/).reverse().join(""));
  return out.join("\n") + (trailing ? "\n" : "");
}

/* --------------------------------- Shuffle Lines -------------------------------- */

/** Uniform random integer in [0, max) from the Web Crypto API when available. */
export function cryptoRandomInt(max: number): number {
  if (max <= 1) return 0;
  const c = globalThis.crypto;
  if (c?.getRandomValues) {
    // Rejection sampling avoids modulo bias.
    const limit = Math.floor(0x100000000 / max) * max;
    const buf = new Uint32Array(1);
    do c.getRandomValues(buf);
    while (buf[0] >= limit);
    return buf[0] % max;
  }
  return Math.floor(Math.random() * max);
}

/** Fisher–Yates shuffle (unbiased). `rand(n)` returns an integer in [0, n). */
export function shuffleLines(text: string, o: { skipEmpty?: boolean } = {}, rand: (n: number) => number = cryptoRandomInt) {
  let lines = toLines(text);
  if (o.skipEmpty) lines = lines.filter((l) => l.trim() !== "");
  const a = [...lines];
  for (let i = a.length - 1; i > 0; i--) {
    const j = rand(i + 1);
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a.join("\n");
}

/* ---------------------------------- Sort Lines ---------------------------------- */

export type SortBy = "alpha" | "natural" | "length";

export interface SortOptions {
  by?: SortBy;
  descending?: boolean;
  caseSensitive?: boolean;
  unique?: boolean;
  skipEmpty?: boolean;
}

/** Sort lines alphabetically (locale-aware), naturally (item 2 before item 10) or by length. Stable. */
export function sortLines(text: string, o: SortOptions = {}) {
  const by = o.by ?? "alpha";
  let lines = toLines(text);
  if (o.skipEmpty ?? true) lines = lines.filter((l) => l.trim() !== "");
  const collator = new Intl.Collator(undefined, {
    numeric: by === "natural",
    sensitivity: o.caseSensitive ? "variant" : "accent",
    caseFirst: o.caseSensitive ? "upper" : "false",
  });
  const cmp = (a: string, b: string) =>
    by === "length" ? a.length - b.length || collator.compare(a, b) : collator.compare(a, b);
  const dir = o.descending ? -1 : 1;
  // Direction applies to the comparison only; ties keep their input order (stable).
  let out = lines
    .map((l, i) => ({ l, i }))
    .sort((x, y) => dir * cmp(x.l, y.l) || x.i - y.i)
    .map((x) => x.l);
  let removed = 0;
  if (o.unique) {
    const seen = new Set<string>();
    out = out.filter((l) => {
      const k = o.caseSensitive ? l : l.toLowerCase();
      if (seen.has(k)) {
        removed++;
        return false;
      }
      seen.add(k);
      return true;
    });
  }
  return { output: out.join("\n"), count: out.length, removed };
}

/* --------------------------------- Line Numbers --------------------------------- */

export interface AddNumbersOptions {
  start?: number;
  /** Text between the number and the line, e.g. ". " or "\t". */
  separator?: string;
  /** Zero-pad numbers to the same width. */
  pad?: boolean;
  /** Leave blank lines unnumbered (they do not consume a number). */
  skipEmpty?: boolean;
}

export function addLineNumbers(text: string, o: AddNumbersOptions = {}) {
  const lines = toLines(text);
  const start = Number.isFinite(o.start) ? Math.trunc(o.start as number) : 1;
  const sep = o.separator ?? ". ";
  const numbered = o.skipEmpty ? lines.filter((l) => l.trim() !== "").length : lines.length;
  const width = String(start + Math.max(numbered - 1, 0)).length;
  let n = start;
  return lines
    .map((l) => {
      if (o.skipEmpty && l.trim() === "") return l;
      const num = o.pad ? String(n).padStart(width, "0") : String(n);
      n++;
      return num + sep + l;
    })
    .join("\n");
}

/** Matches a leading line number in common formats: "12. ", "12) ", "12: ", "12 | ", "12\t", "  12 - ". */
const LEADING_NUMBER = /^\s*\d+\s*(?:[.):|\-]\s?|\t|\s)/;

/** Remove a leading line number from every line that has one. */
export function removeLineNumbers(text: string) {
  let removed = 0;
  const out = toLines(text).map((l) => {
    const m = l.match(LEADING_NUMBER);
    if (!m) return l;
    removed++;
    return l.slice(m[0].length);
  });
  return { output: out.join("\n"), removed };
}

/* ------------------------- Extractors (shared engine) ---------------------------- */

export interface ExtractOptions {
  unique?: boolean;
  /** Compare case-insensitively when removing duplicates. */
  ignoreCase?: boolean;
  sort?: boolean;
  /** Output separator. */
  separator?: string;
}

/** Find every match of a global regex, optionally de-duplicated and sorted. */
export function extractMatches(text: string, re: RegExp, o: ExtractOptions = {}, clean: (m: string) => string = (m) => m) {
  const all = Array.from(text.matchAll(re), (m) => clean(m[0])).filter(Boolean);
  let items = all;
  if (o.unique ?? true) {
    const seen = new Set<string>();
    items = all.filter((x) => {
      const k = o.ignoreCase ? x.toLowerCase() : x;
      if (seen.has(k)) return false;
      seen.add(k);
      return true;
    });
  }
  if (o.sort) items = [...items].sort((a, b) => a.localeCompare(b, undefined, { numeric: true, sensitivity: "base" }));
  return { items, total: all.length, output: items.join(o.separator ?? "\n") };
}

/** Practical email pattern: local part, @, dotted domain with a 2+ letter TLD. */
export const EMAIL_RE = /[A-Za-z0-9._%+-]+@(?:[A-Za-z0-9-]+\.)+[A-Za-z]{2,}/g;

export const extractEmails = (text: string, o: ExtractOptions = {}) =>
  extractMatches(text, EMAIL_RE, { ignoreCase: true, ...o }, (m) => m.replace(/^[._%+-]+|[._%+-]+$/g, ""));

/* ---------------------------------- Extract URLs -------------------------------- */

export const URL_RE = /\b(?:https?:\/\/|ftp:\/\/|www\.)[^\s<>"'`]+/gi;

/** Strip trailing punctuation, keeping a closing bracket only when it is balanced inside the URL. */
export function trimUrl(raw: string): string {
  let u = raw;
  for (;;) {
    const last = u[u.length - 1];
    if (last && ".,;:!?*'\"".includes(last)) u = u.slice(0, -1);
    else if (last && ")]}".includes(last)) {
      const open = { ")": "(", "]": "[", "}": "{" }[last as ")" | "]" | "}"];
      const opens = u.split(open).length - 1;
      const closes = u.split(last).length - 1;
      if (closes > opens) u = u.slice(0, -1);
      else break;
    } else break;
  }
  return u;
}

/** Host of a URL (www. kept), or "" if it cannot be parsed. */
export function urlHost(u: string): string {
  try {
    return new URL(/^[a-z]+:\/\//i.test(u) ? u : `http://${u}`).host;
  } catch {
    return "";
  }
}

export const extractUrls = (text: string, o: ExtractOptions & { domainsOnly?: boolean } = {}) =>
  extractMatches(text, URL_RE, o, (m) => {
    const u = trimUrl(m);
    return o.domainsOnly ? urlHost(u) : u;
  });

/* -------------------------------- Extract Hashtags ------------------------------- */

/** #tag in any script; not preceded by a word character or slash (so URL fragments are skipped); no leading digit. */
export const HASHTAG_RE = /(?<![\p{L}\p{N}_/&])#(?!\d+\b)[\p{L}\p{M}\p{N}_]+/gu;

export const extractHashtags = (text: string, o: ExtractOptions & { stripSymbol?: boolean } = {}) =>
  extractMatches(text, HASHTAG_RE, o, (m) => (o.stripSymbol ? m.slice(1) : m));

/* -------------------------------- Extract Mentions ------------------------------- */

/** @handle not preceded by a word character (so emails are skipped); letters, digits, _ and inner dots. */
export const MENTION_RE = /(?<![\p{L}\p{N}_.@])@[\p{L}\p{N}_](?:[\p{L}\p{N}_.]*[\p{L}\p{N}_])?/gu;

export const extractMentions = (text: string, o: ExtractOptions & { stripSymbol?: boolean } = {}) =>
  extractMatches(text, MENTION_RE, { ignoreCase: true, ...o }, (m) => (o.stripSymbol ? m.slice(1) : m));

/* -------------------------------- Extract Numbers -------------------------------- */

/**
 * Numbers with optional sign, thousands separators (1,234,567) and decimals.
 * A minus counts only when it is not glued to a preceding word or digit (so 2-3 is two numbers, 2 and 3).
 */
export const NUMBER_RE = /(?<![\p{L}\p{N}_.])(?:(?<![\p{L}\p{N}])-)?(?:\d{1,3}(?:,\d{3})+|\d+)(?:\.\d+)?(?![\p{L}\p{N}_])/gu;

export function extractNumbers(text: string, o: ExtractOptions & { plain?: boolean } = {}) {
  const r = extractMatches(text, NUMBER_RE, { unique: false, ...o }, (m) => (o.plain ? m.replace(/,/g, "") : m));
  const values = r.items.map((x) => Number(x.replace(/,/g, ""))).filter((n) => Number.isFinite(n));
  const sum = values.reduce((a, b) => a + b, 0);
  return {
    ...r,
    values,
    sum,
    min: values.length ? Math.min(...values) : 0,
    max: values.length ? Math.max(...values) : 0,
    average: values.length ? sum / values.length : 0,
  };
}

/** Round to at most `digits` decimals, dropping float noise (0.1 + 0.2 → 0.3). */
export const tidyNumber = (n: number, digits = 10) => Number(n.toFixed(digits)).toString();

/* ----------------------------- Extract Phone Numbers ----------------------------- */

/** Candidate: optional +country code, optional (area), then 2–5 digit groups split by space, dot or dash. */
const PHONE_CANDIDATE_RE =
  /(?<![\p{L}\p{N}+/])(?:\+\d{1,3}[\s.-]?)?(?:\(\d{1,5}\)[\s.-]?)?\d{1,5}(?:[\s.-]\d{1,5}){0,5}(?![\p{L}\p{N}])/gu;

const DATE_LIKE = /^(?:\d{4}[-./]\d{1,2}[-./]\d{1,2}|\d{1,2}[-./]\d{1,2}[-./]\d{2,4})$/;

/** True when a candidate has the shape of a phone number: 7–15 digits (E.164) and not a date. */
export function looksLikePhone(candidate: string): boolean {
  const digits = candidate.replace(/\D/g, "");
  if (digits.length < 7 || digits.length > 15) return false;
  if (DATE_LIKE.test(candidate.trim())) return false;
  // A bare run of digits with no separators and no + is more likely an ID or amount.
  if (/^\d+$/.test(candidate) && digits.length > 11) return false;
  return true;
}

/** Keep a leading + and the digits only. */
export const normalizePhone = (p: string) => (p.trim().startsWith("+") ? "+" : "") + p.replace(/\D/g, "");

export function extractPhones(text: string, o: ExtractOptions & { normalize?: boolean } = {}) {
  const found = Array.from(text.matchAll(PHONE_CANDIDATE_RE), (m) => m[0].trim()).filter(looksLikePhone);
  const cleaned = found.map((p) => (o.normalize ? normalizePhone(p) : p));
  let items = cleaned;
  if (o.unique ?? true) {
    const seen = new Set<string>();
    items = cleaned.filter((p) => {
      const k = normalizePhone(p);
      if (seen.has(k)) return false;
      seen.add(k);
      return true;
    });
  }
  if (o.sort) items = [...items].sort((a, b) => normalizePhone(a).localeCompare(normalizePhone(b)));
  return { items, total: found.length, output: items.join(o.separator ?? "\n") };
}

/* --------------------------------- Slug Generator -------------------------------- */

export interface SlugOptions {
  separator?: "-" | "_";
  lowercase?: boolean;
  /** Max length, cut at a word boundary. 0 = unlimited. */
  maxLength?: number;
  /** Drop short filler words (a, an, the, and, of…). */
  dropStopWords?: boolean;
}

const STOP_WORDS = new Set(["a", "an", "the", "and", "or", "of", "to", "in", "on", "at", "for", "with", "by", "is"]);
const SPECIAL: Record<string, string> = { ß: "ss", æ: "ae", œ: "oe", ø: "o", đ: "d", ł: "l", þ: "th", "&": " and " };

/** Turn a title into a URL slug: accents removed, punctuation dropped, words joined by - or _. */
export function slugify(input: string, o: SlugOptions = {}): string {
  const sep = o.separator ?? "-";
  let s = input.replace(/[ßæœøđłþ&]/gi, (c) => {
    const r = SPECIAL[c.toLowerCase()] ?? c;
    return c === c.toUpperCase() && c !== "&" ? r.toUpperCase() : r;
  });
  // Split letters from their accents, then drop the accents.
  s = s.normalize("NFKD").replace(/[̀-ͯ]/g, "");
  if (o.lowercase ?? true) s = s.toLowerCase();
  let words = s.split(/[^\p{L}\p{N}]+/u).filter(Boolean);
  if (o.dropStopWords && words.length > 1) {
    const kept = words.filter((w) => !STOP_WORDS.has(w.toLowerCase()));
    if (kept.length) words = kept;
  }
  let slug = words.join(sep);
  const max = o.maxLength ?? 0;
  if (max > 0 && slug.length > max) {
    const cut = slug.slice(0, max + 1);
    const at = cut.lastIndexOf(sep);
    slug = at > 0 ? cut.slice(0, at) : slug.slice(0, max);
  }
  return slug;
}

/* ------------------------------------ path/case ---------------------------------- */

/** Split into words at spaces, punctuation and camelCase / acronym boundaries ("HTMLParser2Go" → HTML, Parser2, Go). Digits stay with their word (v2). */
export function splitWords(input: string): string[] {
  return input
    .replace(/([\p{Ll}\p{N}])(\p{Lu})/gu, "$1 $2")
    .replace(/(\p{Lu}+)(\p{Lu}\p{Ll})/gu, "$1 $2")
    .split(/[^\p{L}\p{N}]+/u)
    .filter(Boolean);
}

/** path/case: lowercase words joined by a slash (or another separator). Each line is converted on its own. */
export function toPathCase(text: string, separator = "/"): string {
  return toLines(text)
    .map((line) => splitWords(line).map((w) => w.toLowerCase()).join(separator))
    .join("\n");
}

/* ------------------------------ Duplicate Word Finder ---------------------------- */

const FILLER = new Set(
  "a an the and or but if of to in on at by for with from as is are was were be been it its this that these those i you he she we they me my your our their not no so do does did have has had will would can could just than then there here".split(" ")
);

export interface DoubledWord {
  word: string;
  line: number;
}

/** Words repeated back to back ("the the", "is\nis"), case-insensitive, with the line of the second copy. */
export function findDoubledWords(text: string): DoubledWord[] {
  const out: DoubledWord[] = [];
  const re = /[\p{L}\p{N}']+/gu;
  let prev = "";
  let line = 1;
  let last = 0;
  for (const m of text.matchAll(re)) {
    const between = text.slice(last, m.index);
    line += (between.match(/\n/g) ?? []).length;
    const w = m[0].toLowerCase();
    // Only whitespace between the two words counts as a double (not "word. Word").
    if (w === prev && /^\s+$/.test(between)) out.push({ word: m[0], line });
    prev = w;
    last = (m.index ?? 0) + m[0].length;
  }
  return out;
}

/** Remove the second word of each back-to-back double. */
export const removeDoubledWords = (text: string) =>
  text.replace(/(?<![\p{L}\p{N}'])([\p{L}\p{N}']+)(\s+)\1(?![\p{L}\p{N}'])/giu, "$1");

/** Word frequency, most used first. Filler words are skipped unless included. */
export function wordFrequency(text: string, o: { includeFiller?: boolean; minCount?: number; minLength?: number } = {}) {
  const counts = new Map<string, number>();
  for (const m of text.toLowerCase().matchAll(/[\p{L}\p{N}']+/gu)) {
    const w = m[0].replace(/^'+|'+$/g, "");
    if (!w || w.length < (o.minLength ?? 1)) continue;
    if (!o.includeFiller && FILLER.has(w)) continue;
    counts.set(w, (counts.get(w) ?? 0) + 1);
  }
  return [...counts.entries()]
    .filter(([, n]) => n >= (o.minCount ?? 2))
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
}

/* ----------------------------- Repeated Phrase Finder ---------------------------- */

export interface PhraseCount {
  phrase: string;
  count: number;
  words: number;
}

/**
 * Word sequences (minWords–maxWords long) used at least twice. Phrases made only of filler
 * words are skipped, and a phrase is hidden when a longer repeated phrase contains it with the same count.
 */
export function repeatedPhrases(text: string, o: { minWords?: number; maxWords?: number; minCount?: number } = {}) {
  const minW = Math.max(2, o.minWords ?? 2);
  const maxW = Math.max(minW, o.maxWords ?? 6);
  const minC = Math.max(2, o.minCount ?? 2);
  const words = Array.from(text.toLowerCase().matchAll(/[\p{L}\p{N}']+/gu), (m) => m[0]);
  const counts = new Map<string, number>();
  for (let n = minW; n <= maxW; n++) {
    for (let i = 0; i + n <= words.length; i++) {
      const gram = words.slice(i, i + n);
      if (gram.every((w) => FILLER.has(w))) continue;
      const key = gram.join(" ");
      counts.set(key, (counts.get(key) ?? 0) + 1);
    }
  }
  const repeated: PhraseCount[] = [...counts.entries()]
    .filter(([, c]) => c >= minC)
    .map(([phrase, count]) => ({ phrase, count, words: phrase.split(" ").length }));
  const kept = repeated.filter(
    (p) => !repeated.some((q) => q.words > p.words && q.count === p.count && ` ${q.phrase} `.includes(` ${p.phrase} `))
  );
  return kept.sort((a, b) => b.count - a.count || b.words - a.words || a.phrase.localeCompare(b.phrase));
}

/* --------------------------------- Find & Replace -------------------------------- */

export const escapeRegExp = (s: string) => s.replace(/[.*+?^${}()|[\]\\/-]/g, "\\$&");

export interface FindReplaceOptions {
  find: string;
  replace: string;
  regex?: boolean;
  caseSensitive?: boolean;
  wholeWord?: boolean;
}

/** Replace all matches. Plain mode is fully literal (no $1 expansion); regex mode supports $1, $<name>. */
export function findReplace(text: string, o: FindReplaceOptions): { output: string; count: number; error?: string } {
  if (!o.find) return { output: text, count: 0 };
  let source = o.regex ? o.find : escapeRegExp(o.find);
  if (o.wholeWord) source = `(?<![\\p{L}\\p{N}_])(?:${source})(?![\\p{L}\\p{N}_])`;
  let re: RegExp;
  try {
    re = new RegExp(source, `g${o.caseSensitive ? "" : "i"}u`);
  } catch (e) {
    return { output: text, count: 0, error: `Invalid pattern: ${e instanceof Error ? e.message.replace(/^Invalid regular expression: /, "") : String(e)}` };
  }
  let count = 0;
  const output = o.regex
    ? text.replace(re, (...args) => {
        count++;
        // Re-run the single match through String.replace to expand $1 / $<name> safely.
        const match = args[0] as string;
        return match.replace(new RegExp(re.source, re.flags.replace("g", "")), o.replace);
      })
    : text.replace(re, () => {
        count++;
        return o.replace;
      });
  return { output, count };
}

/* -------------------------------- Strip HTML Tags -------------------------------- */

const NAMED_ENTITIES: Record<string, string> = {
  amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: "\u00a0", copy: "©", reg: "®", trade: "™",
  hellip: "…", mdash: "—", ndash: "–", lsquo: "‘", rsquo: "’", ldquo: "“", rdquo: "”", bull: "•",
  middot: "·", euro: "€", pound: "£", yen: "¥", cent: "¢", deg: "°", times: "×", divide: "÷", laquo: "«", raquo: "»",
};

/** Decode named (common set) and numeric HTML entities. Unknown names are left as written. */
export function decodeEntities(s: string): string {
  return s.replace(/&(#x[0-9a-f]+|#\d+|[a-z][a-z0-9]*);/gi, (m, e: string) => {
    if (e[0] === "#") {
      const n = e[1].toLowerCase() === "x" ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10);
      return Number.isFinite(n) && n > 0 && n <= 0x10ffff ? String.fromCodePoint(n) : m;
    }
    return NAMED_ENTITIES[e.toLowerCase()] ?? m;
  });
}

const BLOCK_TAGS = "address|article|aside|blockquote|dd|div|dl|dt|fieldset|figcaption|figure|footer|form|h[1-6]|header|hr|main|nav|ol|p|pre|section|table|tr|ul";

/** HTML → readable plain text: scripts/styles/comments removed, block tags become line breaks, entities decoded. */
export function stripHtml(html: string, o: { keepLinks?: boolean } = {}): string {
  let s = html
    .replace(/<!--[\s\S]*?-->/g, "")
    .replace(/<(script|style|noscript|template|svg|head)\b[\s\S]*?<\/\1\s*>/gi, "");
  if (o.keepLinks) s = s.replace(/<a\b[^>]*\bhref\s*=\s*["']([^"']+)["'][^>]*>([\s\S]*?)<\/a\s*>/gi, "$2 ($1)");
  s = s
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<li\b[^>]*>/gi, "\n• ")
    .replace(/<\/li\s*>/gi, "")
    .replace(/<\/(td|th)\s*>/gi, "\t")
    .replace(new RegExp(`</?(?:${BLOCK_TAGS})\\b[^>]*>`, "gi"), "\n")
    .replace(/<[^>]+>/g, "");
  s = decodeEntities(s).replace(/\u00a0/g, " ");
  return s
    .split("\n")
    .map((l) => l.replace(/[ \t]+/g, (m) => (m.includes("\t") ? "\t" : " ")).trim())
    .join("\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

/* ---------------------------- Smart Quotes to Straight --------------------------- */

export interface StraightenOptions {
  dashes?: boolean;
  ellipsis?: boolean;
  spaces?: boolean;
  guillemets?: boolean;
}

/** Curly quotes/apostrophes (and primes) → ' and ". Optionally dashes, … and special spaces too. */
export function straightenQuotes(text: string, o: StraightenOptions = {}) {
  let count = 0;
  const sub = (s: string, re: RegExp, to: string) =>
    s.replace(re, () => {
      count++;
      return to;
    });
  let s = sub(text, /[\u2018\u2019\u201a\u201b\u2032\u02bc]/g, "'");
  s = sub(s, /[\u201c\u201d\u201e\u201f\u2033]/g, '"');
  if (o.guillemets) s = sub(s, /[\u00ab\u00bb]/g, '"');
  if (o.dashes ?? true) {
    s = sub(s, /\u2014/g, "--");
    s = sub(s, /[\u2013\u2012\u2212]/g, "-");
  }
  if (o.ellipsis ?? true) s = sub(s, /\u2026/g, "...");
  if (o.spaces ?? true) s = sub(s, /[\u00a0\u2007\u202f\u2009\u200a]/g, " ");
  return { output: s, count };
}

/* ----------------------------- Whitespace Visualizer ----------------------------- */

/** Invisible or look-alike characters, how to show them, and what "clean" turns them into. */
export const INVISIBLES: { ch: string; name: string; show: string; clean: string }[] = [
  { ch: " ", name: "Space", show: "·", clean: " " },
  { ch: "\t", name: "Tab", show: "→", clean: "\t" },
  { ch: "\u00a0", name: "Non-breaking space", show: "⍽", clean: " " },
  { ch: "\u202f", name: "Narrow no-break space", show: "⍽", clean: " " },
  { ch: "\u2009", name: "Thin space", show: "⟨THSP⟩", clean: " " },
  { ch: "\u200b", name: "Zero-width space", show: "⟨ZWSP⟩", clean: "" },
  { ch: "\u200c", name: "Zero-width non-joiner", show: "⟨ZWNJ⟩", clean: "" },
  { ch: "\u200d", name: "Zero-width joiner", show: "⟨ZWJ⟩", clean: "" },
  { ch: "\u2060", name: "Word joiner", show: "⟨WJ⟩", clean: "" },
  { ch: "\ufeff", name: "Byte order mark", show: "⟨BOM⟩", clean: "" },
  { ch: "\u00ad", name: "Soft hyphen", show: "⟨SHY⟩", clean: "" },
  { ch: "\u200e", name: "Left-to-right mark", show: "⟨LRM⟩", clean: "" },
  { ch: "\u200f", name: "Right-to-left mark", show: "⟨RLM⟩", clean: "" },
  { ch: "\r", name: "Carriage return", show: "␍", clean: "" },
];
const BY_CHAR = new Map(INVISIBLES.map((i) => [i.ch, i]));

/** Show every space, tab, line end and invisible character as a visible symbol, with counts per kind. */
export function visualizeWhitespace(text: string, o: { showSpaces?: boolean; showLineEnds?: boolean } = {}) {
  const counts = new Map<string, number>();
  let out = "";
  for (const ch of text) {
    const info = BY_CHAR.get(ch);
    if (ch === "\n") {
      counts.set("Line break", (counts.get("Line break") ?? 0) + 1);
      out += (o.showLineEnds ?? true ? "¶" : "") + "\n";
    } else if (info) {
      counts.set(info.name, (counts.get(info.name) ?? 0) + 1);
      out += info.ch === " " && !(o.showSpaces ?? true) ? " " : info.show;
    } else out += ch;
  }
  return { output: out, counts: [...counts.entries()] };
}

/** Remove zero-width characters and turn special spaces into normal spaces. Tabs and line breaks are kept. */
export function cleanInvisibles(text: string) {
  let removed = 0;
  const out = Array.from(text, (ch) => {
    const info = BY_CHAR.get(ch);
    if (!info || info.clean === ch) return ch;
    removed++;
    return info.clean;
  }).join("");
  return { output: out, removed };
}

/* ---------------------------------- Text Cleaner --------------------------------- */

export interface CleanOptions {
  invisibles?: boolean;
  quotes?: boolean;
  trim?: boolean;
  spaces?: boolean;
  dedupe?: boolean;
  sort?: boolean;
  emptyLines?: boolean;
}

/**
 * Apply the cleanup steps in a safe order: normalize characters first (so look-alike lines
 * dedupe correctly), then whitespace, then duplicates, sorting and empty lines.
 */
export function cleanText(text: string, o: CleanOptions) {
  let s = text;
  if (o.invisibles) s = cleanInvisibles(s).output;
  if (o.quotes) s = straightenQuotes(s, { dashes: false, ellipsis: false }).output;
  if (o.spaces) s = removeExtraSpaces(s, { tabs: true, trim: false }).output;
  if (o.trim) s = trimLines(s).output;
  let lines = toLines(s);
  const before = lines.length;
  if (o.dedupe) {
    const seen = new Set<string>();
    lines = lines.filter((l) => {
      if (l.trim() === "") return true;
      if (seen.has(l)) return false;
      seen.add(l);
      return true;
    });
  }
  s = lines.join("\n");
  if (o.sort) s = sortLines(s, { skipEmpty: Boolean(o.emptyLines) }).output;
  if (o.emptyLines) s = removeEmptyLines(s).output;
  return { output: s, linesBefore: before, linesAfter: toLines(s).length };
}

/* -------------------------------- HTML to Markdown ------------------------------- */


export interface HtmlToMdOptions {
  headingStyle?: "atx" | "setext";
  bullet?: "-" | "*" | "+";
  codeBlockStyle?: "fenced" | "indented";
}

/** HTML → GitHub-flavoured Markdown. Scripts, styles, iframes, forms and media embeds are dropped first. */
export function htmlToMarkdown(html: string, o: HtmlToMdOptions = {}): string {
  if (!html.trim()) return "";
  const td = new TurndownService({
    headingStyle: o.headingStyle ?? "atx",
    bulletListMarker: o.bullet ?? "-",
    codeBlockStyle: o.codeBlockStyle ?? "fenced",
    emDelimiter: "*",
    strongDelimiter: "**",
  });
  td.use(gfm);
  td.remove(["script", "style", "noscript", "iframe", "object", "embed", "form", "input", "button", "select", "textarea", "head", "meta", "link"]);
  return td.turndown(html).trim();
}

/* -------------------------------- Markdown to HTML ------------------------------- */

const escapeHtml = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");

/** Only http(s), mailto, tel, relative and #anchor URLs survive; anything else becomes "#". */
export function safeUrl(href: string): string {
  const h = href.trim();
  if (/^(https?:|mailto:|tel:)/i.test(h) || /^[#/?.]/.test(h) || !/^[a-z][a-z0-9+.-]*:/i.test(h)) return h;
  return "#";
}

/**
 * Markdown (GFM) → HTML that is safe to paste into a page: raw HTML in the source is escaped,
 * and link/image URLs with javascript:, data: or other schemes are neutralised.
 */
export function markdownToHtml(md: string, o: { breaks?: boolean } = {}): string {
  const m = new Marked({ gfm: true, breaks: Boolean(o.breaks) });
  m.use({
    renderer: {
      html({ text }) {
        return escapeHtml(text);
      },
    },
    walkTokens(token) {
      if ((token.type === "link" || token.type === "image") && "href" in token) {
        token.href = safeUrl(String(token.href));
      }
    },
  });
  return String(m.parse(md, { async: false })).trim();
}

/* ------------------------------ Markdown TOC Generator --------------------------- */

export interface MdHeading {
  level: number;
  text: string;
  anchor: string;
}

/** GitHub's anchor rule: lowercase, drop punctuation (keep - and _), spaces → -. */
export function githubAnchor(text: string): string {
  return text
    .trim()
    .toLowerCase()
    .replace(/<[^>]+>/g, "")
    .replace(/[^\p{L}\p{N}\p{M}\s_-]/gu, "")
    .replace(/\s/g, "-");
}

/** Strip inline Markdown so the TOC shows the heading's readable text. */
const plainHeading = (s: string) =>
  s
    .replace(/!\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/[*_~`]/g, "")
    .replace(/\s+#+\s*$/, "")
    .trim();

/** ATX headings outside fenced code blocks, with unique GitHub anchors (duplicates get -1, -2…). */
export function markdownHeadings(md: string): MdHeading[] {
  const out: MdHeading[] = [];
  const used = new Map<string, number>();
  let fence: string | null = null;
  for (const line of toLines(md)) {
    const f = line.match(/^\s{0,3}(`{3,}|~{3,})/);
    if (f) {
      if (!fence) fence = f[1][0];
      else if (f[1][0] === fence) fence = null;
      continue;
    }
    if (fence) continue;
    const m = line.match(/^\s{0,3}(#{1,6})\s+(.+?)\s*$/);
    if (!m) continue;
    const text = plainHeading(m[2]);
    if (!text) continue;
    const base = githubAnchor(text);
    const n = used.get(base) ?? 0;
    used.set(base, n + 1);
    out.push({ level: m[1].length, text, anchor: n === 0 ? base : `${base}-${n}` });
  }
  return out;
}

export function markdownToc(md: string, o: { minLevel?: number; maxLevel?: number; ordered?: boolean; bullet?: string } = {}) {
  const min = o.minLevel ?? 1;
  const max = o.maxLevel ?? 3;
  const hs = markdownHeadings(md).filter((h) => h.level >= min && h.level <= max);
  if (!hs.length) return "";
  const top = Math.min(...hs.map((h) => h.level));
  const counters: number[] = [];
  return hs
    .map((h) => {
      const depth = h.level - top;
      counters.length = depth + 1;
      counters[depth] = (counters[depth] ?? 0) + 1;
      const marker = o.ordered ? `${counters[depth]}.` : (o.bullet ?? "-");
      return `${"  ".repeat(depth)}${marker} [${h.text}](#${h.anchor})`;
    })
    .join("\n");
}

/* ----------------------------- Markdown Link Extractor --------------------------- */

export interface MdLink {
  kind: "link" | "image" | "reference" | "autolink";
  text: string;
  url: string;
  line: number;
}

/** Blank out fenced code blocks and inline code (keeping line count) so their contents are not parsed. */
function maskCode(md: string): string {
  return md
    .replace(/^(\s{0,3})(`{3,}|~{3,})[^\n]*\n[\s\S]*?^\s{0,3}\2[^\n]*$/gm, (m) => m.replace(/[^\n]/g, " "))
    .replace(/(`+)[^`\n]+?\1/g, (m) => " ".repeat(m.length));
}

/** Every inline link, image, reference definition and <autolink> in a Markdown document, in order. */
export function markdownLinks(md: string): MdLink[] {
  const src = maskCode(md);
  const out: (MdLink & { at: number })[] = [];
  const lineAt = (i: number) => src.slice(0, i).split("\n").length;
  const push = (kind: MdLink["kind"], text: string, url: string, at: number) =>
    out.push({ kind, text: text.trim(), url: url.trim(), line: lineAt(at), at });

  for (const m of src.matchAll(/(!?)\[([^\]]*)\]\(\s*<?([^)\s>]+)>?(?:\s+["'(][^)]*["')])?\s*\)/g))
    push(m[1] ? "image" : "link", m[2], m[3], m.index ?? 0);
  for (const m of src.matchAll(/^\s{0,3}\[([^\]]+)\]:\s*<?(\S+?)>?(?:\s+["'(].*["')])?\s*$/gm))
    push("reference", m[1], m[2], m.index ?? 0);
  for (const m of src.matchAll(/<((?:https?|mailto):[^>\s]+)>/gi)) push("autolink", m[1], m[1], m.index ?? 0);
  return out.sort((a, b) => a.at - b.at).map(({ at: _at, ...l }) => l);
}

const csvCell = (s: string) => (/[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s);

export function formatLinks(links: MdLink[], format: "list" | "csv" | "table" | "urls"): string {
  if (format === "urls") return links.map((l) => l.url).join("\n");
  if (format === "csv") return ["kind,text,url,line", ...links.map((l) => [l.kind, l.text, l.url, l.line].map((c) => csvCell(String(c))).join(","))].join("\n");
  if (format === "table")
    return links.length
      ? ["| Kind | Text | URL | Line |", "|---|---|---|---:|", ...links.map((l) => `| ${l.kind} | ${l.text.replace(/\|/g, "\\|")} | ${l.url} | ${l.line} |`)].join("\n")
      : "";
  return links.map((l) => `${l.kind.padEnd(9)} ${l.text ? `${l.text} → ` : ""}${l.url}  (line ${l.line})`).join("\n");
}

/* ------------------------------- Markdown Formatter ------------------------------ */

export interface MdFormatOptions {
  proseWrap?: "preserve" | "always" | "never";
  printWidth?: number;
}

/** Underlined (setext) headings → # headings, outside fenced code. "Text\n---" is always a heading in CommonMark. */
export function setextToAtx(md: string): string {
  const lines = toLines(md);
  const out: string[] = [];
  let fence: string | null = null;
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const f = line.match(/^\s{0,3}(`{3,}|~{3,})/);
    if (f) {
      if (!fence) fence = f[1][0];
      else if (f[1][0] === fence) fence = null;
    }
    const next = lines[i + 1];
    const under = next?.match(/^\s{0,3}(=+|-+)\s*$/);
    const isText = line.trim() !== "" && !/^\s{0,3}([#>*+-]|\d+[.)]|`{3}|~{3}|\|)/.test(line);
    if (!fence && under && isText) {
      out.push(`${under[1][0] === "=" ? "#" : "##"} ${line.trim()}`);
      i++;
      continue;
    }
    out.push(line);
  }
  return out.join("\n");
}

/** Format Markdown with Prettier (loaded on first use). Code blocks are left exactly as written. */
export async function formatMarkdown(md: string, o: MdFormatOptions = {}): Promise<string> {
  if (!md.trim()) return "";
  md = setextToAtx(md);
  const [prettier, markdown] = await Promise.all([import("prettier/standalone"), import("prettier/plugins/markdown")]);
  const out = await prettier.format(md, {
    parser: "markdown",
    plugins: [markdown],
    proseWrap: o.proseWrap ?? "preserve",
    printWidth: Math.min(Math.max(o.printWidth ?? 80, 20), 200),
  });
  return out.trimEnd();
}

/* ---------------------------------- Markdown Diff -------------------------------- */

export interface LineDiffResult {
  output: string;
  added: number;
  removed: number;
  unchanged: number;
}

/** Line-by-line diff of two texts as +/- lines (unchanged lines prefixed with two spaces). */
export function diffTextLines(before: string, after: string, o: { ignoreWhitespace?: boolean; context?: number } = {}): LineDiffResult {
  // Both sides end with a newline, so an unchanged last line is not reported as changed.
  const norm = (t: string) => {
    const s = t.replace(/\r\n?/g, "\n");
    return s === "" || s.endsWith("\n") ? s : s + "\n";
  };
  const parts = diffLines(norm(before), norm(after), {
    ignoreWhitespace: Boolean(o.ignoreWhitespace),
  });
  const rows: { sign: " " | "+" | "-"; text: string }[] = [];
  let added = 0;
  let removed = 0;
  let unchanged = 0;
  for (const p of parts) {
    const lines = p.value.replace(/\n$/, "").split("\n");
    for (const l of lines) {
      if (p.added) added++;
      else if (p.removed) removed++;
      else unchanged++;
      rows.push({ sign: p.added ? "+" : p.removed ? "-" : " ", text: l });
    }
  }
  const ctx = o.context;
  const keep = rows.map((r, i) =>
    ctx === undefined || r.sign !== " " ? true : rows.slice(Math.max(0, i - ctx), i + ctx + 1).some((x) => x.sign !== " ")
  );
  const out: string[] = [];
  rows.forEach((r, i) => {
    if (keep[i]) out.push(`${r.sign} ${r.text}`.trimEnd());
    else if (out[out.length - 1] !== "…") out.push("…");
  });
  return { output: out.join("\n"), added, removed, unchanged };
}
