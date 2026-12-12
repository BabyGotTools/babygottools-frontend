/**
 * Social text engines: character counting the way each platform counts, caption tidying,
 * hashtag making and thread splitting. Pure functions, no DOM.
 */
import { HASHTAG_RE } from "../text/engines";

/* ----------------------------------- counting ----------------------------------- */

const segmenter = typeof Intl !== "undefined" && "Segmenter" in Intl ? new Intl.Segmenter(undefined, { granularity: "grapheme" }) : null;

/** User-perceived characters: 👍🏽 and é (e + accent) each count as one. */
export function graphemes(text: string): string[] {
  if (segmenter) return Array.from(segmenter.segment(text), (s) => s.segment);
  return Array.from(text);
}

export const graphemeCount = (text: string) => graphemes(text).length;

/** Links as X and Mastodon detect them: http(s):// or www. up to the next space. */
export const URL_RE = /\b(?:https?:\/\/|www\.)[^\s<>"]+[^\s<>".,;:!?)\]'"]/giu;

const EMOJI_RE = /\p{Extended_Pictographic}|\p{Regional_Indicator}/u;

/** Code points X counts as 1 (Latin, most European scripts, general punctuation); everything else counts 2. */
function xWeight(cp: number): number {
  if (cp <= 0x10ff) return 1;
  if (cp >= 0x2000 && cp <= 0x200d) return 1;
  if (cp >= 0x2010 && cp <= 0x201f) return 1;
  if (cp >= 0x2032 && cp <= 0x2037) return 1;
  return 2;
}

/**
 * Length as X counts it (its published weighting): every link is 23, an emoji is 2 however many code points it
 * has, Latin letters are 1 and CJK and most other scripts are 2. Text is normalised to NFC first, as X does.
 */
export function xLength(text: string): number {
  let total = 0;
  let rest = text.normalize("NFC");
  rest = rest.replace(URL_RE, () => {
    total += 23;
    return "";
  });
  for (const g of graphemes(rest)) {
    if (EMOJI_RE.test(g)) total += 2;
    else for (const ch of g) total += xWeight(ch.codePointAt(0)!);
  }
  return total;
}

/** Mastodon: characters (code points), with every link counted as 23. */
export function mastodonLength(text: string): number {
  let total = 0;
  const rest = text.replace(URL_RE, () => {
    total += 23;
    return "";
  });
  return total + Array.from(rest).length;
}

/* ------------------------------------- SMS -------------------------------------- */

const GSM_BASIC =
  "@£$¥èéùìòÇ\nØø\rÅåΔ_ΦΓΛΩΠΨΣΘΞÆæßÉ !\"#¤%&'()*+,-./0123456789:;<=>?¡ABCDEFGHIJKLMNOPQRSTUVWXYZÄÖÑÜ§¿abcdefghijklmnopqrstuvwxyzäöñüà";
const GSM_EXTENDED = "^{}\\[~]|€\f";

export interface SmsInfo {
  encoding: "GSM-7" | "UCS-2";
  /** Units used: septets for GSM-7 (extended characters take 2), UTF-16 code units for UCS-2. */
  units: number;
  parts: number;
  /** Units per part at this length: 160/70 for one message, 153/67 when it is split. */
  perPart: number;
  /** Units left before the next part starts. */
  remaining: number;
  /** Characters that forced UCS-2 (first few). */
  unicodeChars: string[];
}

export function smsInfo(text: string): SmsInfo {
  let septets = 0;
  const unicode: string[] = [];
  for (const ch of text) {
    if (GSM_BASIC.includes(ch)) septets += 1;
    else if (GSM_EXTENDED.includes(ch)) septets += 2;
    else if (!unicode.includes(ch)) unicode.push(ch);
  }
  const gsm = unicode.length === 0;
  const units = gsm ? septets : text.length;
  const single = gsm ? 160 : 70;
  const multi = gsm ? 153 : 67;
  const parts = units === 0 ? 0 : units <= single ? 1 : Math.ceil(units / multi);
  const perPart = parts > 1 ? multi : single;
  const remaining = parts <= 1 ? single - units : parts * multi - units;
  return { encoding: gsm ? "GSM-7" : "UCS-2", units, parts, perPart, remaining, unicodeChars: unicode.slice(0, 8) };
}

/* ----------------------------------- limits ------------------------------------ */

export type Counter = "x" | "graphemes" | "mastodon" | "utf16";

export interface Limit {
  id: string;
  group: string;
  label: string;
  max: number;
  counter: Counter;
  /** Text shown before "see more" is cut at about this length. */
  fold?: number;
  note?: string;
}

/** Published limits, checked December 2026. Platforms change these, so each is easy to edit. */
export const LIMITS: Limit[] = [
  { id: "x-post", group: "X (Twitter)", label: "Post", max: 280, counter: "x", note: "Links count as 23 and emoji as 2; Premium accounts can post up to 25,000." },
  { id: "x-bio", group: "X (Twitter)", label: "Bio", max: 160, counter: "graphemes" },
  { id: "ig-caption", group: "Instagram", label: "Caption", max: 2200, counter: "graphemes", fold: 125, note: "Up to 30 hashtags." },
  { id: "ig-bio", group: "Instagram", label: "Bio", max: 150, counter: "graphemes" },
  { id: "li-post", group: "LinkedIn", label: "Post", max: 3000, counter: "graphemes", fold: 210 },
  { id: "li-headline", group: "LinkedIn", label: "Headline", max: 220, counter: "graphemes" },
  { id: "li-comment", group: "LinkedIn", label: "Comment", max: 1250, counter: "graphemes" },
  { id: "tt-caption", group: "TikTok", label: "Caption", max: 4000, counter: "graphemes" },
  { id: "tt-bio", group: "TikTok", label: "Bio", max: 80, counter: "graphemes" },
  { id: "yt-title", group: "YouTube", label: "Video title", max: 100, counter: "graphemes", fold: 70 },
  { id: "yt-desc", group: "YouTube", label: "Description", max: 5000, counter: "graphemes", fold: 157 },
  { id: "fb-post", group: "Facebook", label: "Post", max: 63206, counter: "graphemes", fold: 477 },
  { id: "threads", group: "Threads", label: "Post", max: 500, counter: "graphemes" },
  { id: "bluesky", group: "Bluesky", label: "Post", max: 300, counter: "graphemes" },
  { id: "mastodon", group: "Mastodon", label: "Post", max: 500, counter: "mastodon", note: "Default server limit; links count as 23." },
  { id: "pin-title", group: "Pinterest", label: "Pin title", max: 100, counter: "graphemes" },
  { id: "pin-desc", group: "Pinterest", label: "Pin description", max: 500, counter: "graphemes" },
  { id: "seo-title", group: "Search (SEO)", label: "Page title", max: 60, counter: "utf16", note: "Google cuts titles by width (about 580 px), so 50–60 characters is a guide, not a rule." },
  { id: "seo-desc", group: "Search (SEO)", label: "Meta description", max: 160, counter: "utf16", note: "Google often shows about 155–160 characters on desktop, fewer on phones." },
];

export function countFor(text: string, counter: Counter): number {
  switch (counter) {
    case "x":
      return xLength(text);
    case "mastodon":
      return mastodonLength(text);
    case "utf16":
      return text.length;
    default:
      return graphemeCount(text);
  }
}

/* ------------------------------------ hashtags ------------------------------------ */

/** Hashtags in text, in order, as typed (URL fragments and #123 are skipped, as on the Text hub). */
export const findHashtags = (text: string) => text.match(HASHTAG_RE) ?? [];

/** Remove repeats, comparing without case, keeping the first spelling. */
export function uniqueTags(tags: string[]): string[] {
  const seen = new Set<string>();
  return tags.filter((t) => {
    const k = t.toLocaleLowerCase();
    if (seen.has(k)) return false;
    seen.add(k);
    return true;
  });
}

export type TagCase = "camel" | "lower" | "asis";

/** "summer road trip" → "#SummerRoadTrip". Keeps letters, marks, digits and _; a word with inner capitals (iPhone) is kept as typed in camel case. */
export function toHashtag(phrase: string, style: TagCase): string {
  const words = phrase
    .replace(/^#+/, "")
    .normalize("NFC")
    .split(/[^\p{L}\p{M}\p{N}_]+/u)
    .filter(Boolean);
  if (!words.length) return "";
  const body =
    style === "lower"
      ? words.join("").toLocaleLowerCase()
      : style === "asis"
        ? words.join("")
        : words
            .map((w) => (/\p{Lu}/u.test(w.slice(1)) ? w : w.charAt(0).toLocaleUpperCase() + w.slice(1).toLocaleLowerCase()))
            .join("");
  return `#${body}`;
}

export interface HashtagOptions {
  style: TagCase;
  /** "phrases": split on commas and new lines; "words": every word is a tag. */
  split: "phrases" | "words";
  max: number;
}

export interface HashtagResult {
  tags: string[];
  skipped: string[];
  over: string[];
}

export function makeHashtags(input: string, o: HashtagOptions): HashtagResult {
  const pieces = o.split === "words" ? input.split(/[\s,;]+/u) : input.split(/[\n,;]+/u);
  const tags: string[] = [];
  const skipped: string[] = [];
  for (const raw of pieces) {
    const p = raw.trim();
    if (!p) continue;
    const tag = toHashtag(p, o.style);
    // A tag of only digits doesn't become a link on Instagram, X or LinkedIn.
    if (!tag || /^#[\p{N}_]+$/u.test(tag)) skipped.push(p);
    else tags.push(tag);
  }
  const unique = uniqueTags(tags);
  const max = o.max > 0 ? o.max : Infinity;
  return { tags: unique.slice(0, max), skipped, over: unique.slice(max) };
}

/* ------------------------------------- captions ------------------------------------- */

/** Braille Pattern Blank: shows as empty space and isn't removed the way empty lines can be. */
export const BLANK_FILLER = "⠀";

export interface CaptionOptions {
  /** What to put on empty lines so they survive: an invisible character, a dot, or nothing. */
  filler: "invisible" | "dot" | "none";
  /** Squash runs of empty lines into one. */
  collapse: boolean;
  hashtags: "keep" | "end" | "separate" | "remove";
  dedupe: boolean;
}

export interface CaptionResult {
  caption: string;
  /** Hashtags for a first comment, when hashtags is "separate". */
  tags: string[];
  hashtagCount: number;
}

export function formatCaption(input: string, o: CaptionOptions): CaptionResult {
  let lines = input
    .replace(/\r\n?/g, "\n")
    .split("\n")
    .map((l) => l.replace(/[ \t ]+$/u, "").replace(/^⠀+$/u, ""));

  let tags: string[] = [];
  if (o.hashtags !== "keep") {
    const out: string[] = [];
    for (const line of lines) {
      const found = findHashtags(line);
      if (!found.length) {
        out.push(line);
        continue;
      }
      tags.push(...found);
      const stripped = line
        .replace(HASHTAG_RE, "")
        .replace(/[ \t]{2,}/g, " ")
        .replace(/[ \t]+([.,!?;:])/g, "$1")
        .trim();
      // A line that held only hashtags disappears; a sentence that had some keeps its words.
      if (stripped) out.push(stripped);
      else if (!line.trim()) out.push("");
    }
    lines = out;
  } else {
    tags = lines.flatMap(findHashtags);
  }
  if (o.dedupe) tags = uniqueTags(tags);
  const hashtagCount = tags.length;

  // Trim empty lines at the ends; collapse inner runs if asked.
  while (lines.length && !lines[0].trim()) lines.shift();
  while (lines.length && !lines[lines.length - 1].trim()) lines.pop();
  if (o.collapse) lines = lines.filter((l, i) => l.trim() || (i > 0 && lines[i - 1].trim()));

  if (o.hashtags === "end" && tags.length) lines.push("", tags.join(" "));

  const fill = o.filler === "invisible" ? BLANK_FILLER : o.filler === "dot" ? "." : "";
  const caption = lines.map((l) => (l.trim() ? l : fill)).join("\n");
  return { caption, tags: o.hashtags === "separate" ? tags : [], hashtagCount };
}

/* -------------------------------------- threads -------------------------------------- */

export type ThreadPlatform = "x" | "threads" | "bluesky" | "mastodon";

export const THREAD_PLATFORMS: Record<ThreadPlatform, { label: string; max: number; counter: Counter }> = {
  x: { label: "X (280)", max: 280, counter: "x" },
  threads: { label: "Threads (500)", max: 500, counter: "graphemes" },
  bluesky: { label: "Bluesky (300)", max: 300, counter: "graphemes" },
  mastodon: { label: "Mastodon (500)", max: 500, counter: "mastodon" },
};

export type Numbering = "none" | "slash" | "paren" | "thread";

export interface ThreadOptions {
  platform: ThreadPlatform;
  numbering: Numbering;
  /** Each blank-line paragraph starts a new post. */
  paragraphs: boolean;
  /** Use a custom limit instead of the platform's (0 = platform's). */
  limit?: number;
}

const label = (n: Numbering, i: number, total: number) =>
  n === "slash" ? `${i}/${total}` : n === "paren" ? `(${i}/${total})` : n === "thread" ? (i === 1 ? "🧵 1/" : `${i}/`) : "";

/** Sentences, keeping their closing punctuation and trailing space. */
function sentences(text: string): string[] {
  const out = text.match(/[^.!?…]+(?:[.!?…]+["'”’)\]]*|$)\s*/gu) ?? [text];
  return out.filter((s) => s.length);
}

/** Break text into pieces of at most `room`, preferring sentence ends, then spaces; very long words are cut. */
function pack(text: string, room: number, count: (s: string) => number): string[] {
  const posts: string[] = [];
  let cur = "";
  const push = () => {
    if (cur.trim()) posts.push(cur.trim());
    cur = "";
  };
  const addWord = (word: string) => {
    const next = cur + word;
    if (count(next.trim()) <= room) {
      cur = next;
      return;
    }
    push();
    if (count(word.trim()) <= room) {
      cur = word;
      return;
    }
    // A single word longer than a post (a long link): cut it by characters.
    let chunk = "";
    for (const g of graphemes(word.trim())) {
      if (count(chunk + g) > room) {
        posts.push(chunk);
        chunk = "";
      }
      chunk += g;
    }
    cur = chunk;
  };
  for (const s of sentences(text)) {
    const next = cur + s;
    if (count(next.trim()) <= room) {
      cur = next;
      continue;
    }
    if (cur.trim() && count(s.trim()) <= room) {
      push();
      cur = s;
      continue;
    }
    for (const w of s.match(/\S+\s*/gu) ?? []) addWord(w);
  }
  push();
  return posts;
}

export interface ThreadPost {
  text: string;
  length: number;
}

export interface ThreadResult {
  posts: ThreadPost[];
  max: number;
}

export function splitThread(input: string, o: ThreadOptions): ThreadResult {
  const platform = THREAD_PLATFORMS[o.platform];
  const max = o.limit && o.limit > 0 ? o.limit : platform.max;
  const count = (s: string) => countFor(s, platform.counter);
  const text = input.replace(/\r\n?/g, "\n").trim();
  if (!text) return { posts: [], max };

  const blocks = o.paragraphs
    ? text.split(/\n\s*\n/).map((b) => b.trim()).filter(Boolean)
    : [text.replace(/\n\s*\n/g, "\n\n")];

  // The label's length depends on the total, so split, count, and split again until it settles.
  let total = 1;
  let bodies: string[] = [];
  for (let pass = 0; pass < 5; pass++) {
    const reserve = o.numbering === "none" ? 0 : Math.max(count(` ${label(o.numbering, 1, total)}`), count(` ${label(o.numbering, total, total)}`));
    const room = Math.max(10, max - reserve);
    bodies = blocks.flatMap((b) => pack(b, room, count));
    if (bodies.length === total) break;
    total = bodies.length;
  }
  const n = bodies.length;
  const posts = bodies.map((body, i) => {
    const tag = label(o.numbering, i + 1, n);
    const textOut = tag ? `${body} ${tag}` : body;
    return { text: textOut, length: count(textOut) };
  });
  return { posts, max };
}
