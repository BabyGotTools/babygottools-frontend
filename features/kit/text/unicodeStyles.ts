/**
 * Unicode "fancy text" styles: letters mapped to Mathematical Alphanumeric
 * Symbols and other look-alike characters, so styled text pastes anywhere
 * plain text is accepted. Shared by the bold, italic, cursive, bubble, small
 * caps, strikethrough, upside-down and fancy-text tools.
 */

const cp = (n: number) => String.fromCodePoint(n);

/**
 * Mathematical alphanumeric blocks: start code points for A, a and 0.
 * `holes` are letters that Unicode encoded earlier in the Letterlike Symbols
 * block; the reserved slot in the math block is empty, so they must be mapped explicitly.
 */
interface MathBlock {
  upper: number;
  lower: number;
  digit?: number;
  holes?: Record<string, number>;
}

const MATH: Record<string, MathBlock> = {
  bold: { upper: 0x1d400, lower: 0x1d41a, digit: 0x1d7ce },
  italic: { upper: 0x1d434, lower: 0x1d44e, holes: { h: 0x210e } },
  boldItalic: { upper: 0x1d468, lower: 0x1d482 },
  script: {
    upper: 0x1d49c,
    lower: 0x1d4b6,
    holes: { B: 0x212c, E: 0x2130, F: 0x2131, H: 0x210b, I: 0x2110, L: 0x2112, M: 0x2133, R: 0x211b, e: 0x212f, g: 0x210a, o: 0x2134 },
  },
  boldScript: { upper: 0x1d4d0, lower: 0x1d4ea },
  fraktur: { upper: 0x1d504, lower: 0x1d51e, holes: { C: 0x212d, H: 0x210c, I: 0x2111, R: 0x211c, Z: 0x2128 } },
  doubleStruck: {
    upper: 0x1d538,
    lower: 0x1d552,
    digit: 0x1d7d8,
    holes: { C: 0x2102, H: 0x210d, N: 0x2115, P: 0x2119, Q: 0x211a, R: 0x211d, Z: 0x2124 },
  },
  boldFraktur: { upper: 0x1d56c, lower: 0x1d586 },
  sans: { upper: 0x1d5a0, lower: 0x1d5ba, digit: 0x1d7e2 },
  sansBold: { upper: 0x1d5d4, lower: 0x1d5ee, digit: 0x1d7ec },
  sansItalic: { upper: 0x1d608, lower: 0x1d622 },
  sansBoldItalic: { upper: 0x1d63c, lower: 0x1d656 },
  monospace: { upper: 0x1d670, lower: 0x1d68a, digit: 0x1d7f6 },
};

function mapMath(text: string, b: MathBlock): string {
  return Array.from(text, (ch) => {
    if (b.holes?.[ch]) return cp(b.holes[ch]);
    const c = ch.codePointAt(0)!;
    if (c >= 65 && c <= 90) return cp(b.upper + c - 65);
    if (c >= 97 && c <= 122) return cp(b.lower + c - 97);
    if (b.digit !== undefined && c >= 48 && c <= 57) return cp(b.digit + c - 48);
    return ch;
  }).join("");
}

function mapRanges(text: string, upper?: number, lower?: number, digits?: (d: number) => string): string {
  return Array.from(text, (ch) => {
    const c = ch.codePointAt(0)!;
    if (upper !== undefined && c >= 65 && c <= 90) return cp(upper + c - 65);
    if (c >= 97 && c <= 122) {
      if (lower !== undefined) return cp(lower + c - 97);
      if (upper !== undefined) return cp(upper + c - 97); // uppercase-only sets
    }
    if (digits && c >= 48 && c <= 57) return digits(c - 48);
    return ch;
  }).join("");
}

const SMALL_CAPS: Record<string, string> = Object.fromEntries(
  Array.from("abcdefghijklmnopqrstuvwxyz").map((l, i) => [l, Array.from("ᴀʙᴄᴅᴇꜰɢʜɪᴊᴋʟᴍɴᴏᴘǫʀsᴛᴜᴠᴡxʏᴢ")[i]])
);

const FLIP: Record<string, string> = {
  a: "ɐ", b: "q", c: "ɔ", d: "p", e: "ǝ", f: "ɟ", g: "ƃ", h: "ɥ", i: "ᴉ", j: "ɾ", k: "ʞ", l: "l", m: "ɯ",
  n: "u", o: "o", p: "d", q: "b", r: "ɹ", s: "s", t: "ʇ", u: "n", v: "ʌ", w: "ʍ", x: "x", y: "ʎ", z: "z",
  A: "∀", B: "ꓭ", C: "Ɔ", D: "ꓷ", E: "Ǝ", F: "Ⅎ", G: "⅁", H: "H", I: "I", J: "ſ", K: "ꓘ", L: "˥", M: "W",
  N: "N", O: "O", P: "Ԁ", Q: "Ὁ", R: "ꓤ", S: "S", T: "⊥", U: "∩", V: "Λ", W: "M", X: "X", Y: "⅄", Z: "Z",
  "1": "Ɩ", "2": "ᄅ", "3": "Ɛ", "4": "ㄣ", "5": "ϛ", "6": "9", "7": "ㄥ", "8": "8", "9": "6", "0": "0",
  ".": "˙", ",": "'", "'": ",", '"': "„", "?": "¿", "!": "¡", "(": ")", ")": "(", "[": "]", "]": "[",
  "{": "}", "}": "{", "<": ">", ">": "<", "&": "⅋", _: "‾", ";": "؛",
};
const UNFLIP: Record<string, string> = Object.fromEntries(
  Object.entries(FLIP)
    .filter(([k, v]) => k !== v)
    .map(([k, v]) => [v, k])
);

/** Flip text upside down: map each character and reverse the order. */
export const upsideDown = (text: string) =>
  Array.from(text, (ch) => FLIP[ch] ?? ch)
    .reverse()
    .join("");

/** Append a combining mark after every visible character. */
const combine = (text: string, mark: string) => Array.from(text, (ch) => (/\s/.test(ch) ? ch : ch + mark)).join("");

export interface TextStyle {
  id: string;
  name: string;
  /** Tools this style belongs to (bold, italic, cursive, bubble, smallcaps, strike, flip). */
  groups: string[];
  apply: (text: string) => string;
}

export const STYLES: TextStyle[] = [
  { id: "bold", name: "Bold (serif)", groups: ["bold"], apply: (t) => mapMath(t, MATH.bold) },
  { id: "sansBold", name: "Bold (sans)", groups: ["bold"], apply: (t) => mapMath(t, MATH.sansBold) },
  { id: "boldItalic", name: "Bold italic", groups: ["bold", "italic"], apply: (t) => mapMath(t, MATH.boldItalic) },
  { id: "sansBoldItalic", name: "Bold italic (sans)", groups: ["bold", "italic"], apply: (t) => mapMath(t, MATH.sansBoldItalic) },
  { id: "boldScript", name: "Bold script", groups: ["bold", "cursive"], apply: (t) => mapMath(t, MATH.boldScript) },
  { id: "boldFraktur", name: "Bold gothic", groups: ["bold"], apply: (t) => mapMath(t, MATH.boldFraktur) },
  { id: "italic", name: "Italic (serif)", groups: ["italic"], apply: (t) => mapMath(t, MATH.italic) },
  { id: "sansItalic", name: "Italic (sans)", groups: ["italic"], apply: (t) => mapMath(t, MATH.sansItalic) },
  { id: "script", name: "Script", groups: ["cursive"], apply: (t) => mapMath(t, MATH.script) },
  { id: "fraktur", name: "Gothic (fraktur)", groups: [], apply: (t) => mapMath(t, MATH.fraktur) },
  { id: "doubleStruck", name: "Double-struck", groups: [], apply: (t) => mapMath(t, MATH.doubleStruck) },
  { id: "sans", name: "Sans-serif", groups: [], apply: (t) => mapMath(t, MATH.sans) },
  { id: "monospace", name: "Monospace", groups: [], apply: (t) => mapMath(t, MATH.monospace) },
  {
    id: "circled",
    name: "Bubble",
    groups: ["bubble"],
    apply: (t) => mapRanges(t, 0x24b6, 0x24d0, (d) => (d === 0 ? cp(0x24ea) : cp(0x2460 + d - 1))),
  },
  {
    id: "circledNeg",
    name: "Bubble (filled)",
    groups: ["bubble"],
    apply: (t) => mapRanges(t, 0x1f150, undefined, (d) => (d === 0 ? cp(0x24ff) : cp(0x2776 + d - 1))),
  },
  { id: "squared", name: "Squared", groups: ["bubble"], apply: (t) => mapRanges(t, 0x1f130) },
  { id: "squaredNeg", name: "Squared (filled)", groups: ["bubble"], apply: (t) => mapRanges(t, 0x1f170) },
  {
    id: "parenthesized",
    name: "Parenthesized",
    groups: ["bubble"],
    apply: (t) => mapRanges(t, 0x249c, 0x249c, (d) => (d === 0 ? "(0)" : cp(0x2474 + d - 1))),
  },
  { id: "fullwidth", name: "Wide (fullwidth)", groups: [], apply: (t) => mapRanges(t, 0xff21, 0xff41, (d) => cp(0xff10 + d)) },
  { id: "smallCaps", name: "Small caps", groups: ["smallcaps"], apply: (t) => Array.from(t.toLowerCase(), (c) => SMALL_CAPS[c] ?? c).join("") },
  { id: "strike", name: "Strikethrough", groups: ["strike"], apply: (t) => combine(t, "̶") },
  { id: "shortStrike", name: "Short strikethrough", groups: ["strike"], apply: (t) => combine(t, "̵") },
  { id: "slash", name: "Slashed", groups: ["strike"], apply: (t) => combine(t, "̸") },
  { id: "underline", name: "Underlined", groups: ["strike"], apply: (t) => combine(t, "̲") },
  { id: "doubleUnderline", name: "Double underline", groups: ["strike"], apply: (t) => combine(t, "̳") },
  { id: "overline", name: "Overlined", groups: ["strike"], apply: (t) => combine(t, "̅") },
  { id: "upsideDown", name: "Upside down", groups: ["flip"], apply: upsideDown },
  { id: "mirror", name: "Reversed", groups: ["flip"], apply: (t) => Array.from(t).reverse().join("") },
  { id: "spaced", name: "S p a c e d", groups: [], apply: (t) => Array.from(t).join(" ") },
  { id: "tiny", name: "Superscript", groups: [], apply: (t) => Array.from(t, (c) => SUPER[c] ?? c).join("") },
];

const SUPER: Record<string, string> = Object.fromEntries(
  Array.from("abcdefghijklmnoprstuvwxyzABDEGHIJKLMNOPRTUVW0123456789+-=()").map((c, i) => [
    c,
    Array.from("ᵃᵇᶜᵈᵉᶠᵍʰⁱʲᵏˡᵐⁿᵒᵖʳˢᵗᵘᵛʷˣʸᶻᴬᴮᴰᴱᴳᴴᴵᴶᴷᴸᴹᴺᴼᴾᴿᵀᵁⱽᵂ⁰¹²³⁴⁵⁶⁷⁸⁹⁺⁻⁼⁽⁾")[i],
  ])
);

export const stylesIn = (group: string) => STYLES.filter((s) => s.groups.includes(group));
export const styleById = (id: string) => STYLES.find((s) => s.id === id);

const SMALL_CAPS_BACK: Record<string, string> = {
  ...Object.fromEntries(
    Object.entries(SMALL_CAPS)
      .filter(([k, v]) => k !== v)
      .map(([k, v]) => [v, k])
  ),
  // Small-capital S and X used by other generators (Unicode Latin Extended-D).
  "\ua731": "s",
  "\ua7b3": "x",
};
const SUPER_BACK: Record<string, string> = Object.fromEntries(Object.entries(SUPER).map(([k, v]) => [v, k]));

/**
 * Turn styled Unicode text back into plain letters: compatibility-normalize
 * (math letters, bubbles, fullwidth), drop combining overlay marks, and map
 * small caps, superscripts and (optionally) upside-down letters back.
 */
export function toPlainText(text: string, o: { unflip?: boolean } = {}): string {
  let s = text.replace(/[̵̶̸̲̳̅]/g, "");
  // Negative circled/squared capitals have no compatibility mapping.
  s = s.replace(/[\u{1F150}-\u{1F169}\u{1F170}-\u{1F189}\u{1F130}-\u{1F149}]/gu, (c) => {
    const n = c.codePointAt(0)!;
    const base = n >= 0x1f170 ? 0x1f170 : n >= 0x1f150 ? 0x1f150 : 0x1f130;
    return String.fromCharCode(65 + n - base);
  });
  s = Array.from(s, (c) => SMALL_CAPS_BACK[c] ?? SUPER_BACK[c] ?? c).join("");
  s = s.normalize("NFKC");
  if (o.unflip) s = Array.from(s, (c) => UNFLIP[c] ?? c).reverse().join("");
  return s;
}
