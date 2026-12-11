import { describe, expect, it } from "vitest";
import { setextToAtx, removeEmptyLines, toLines, trimLines, removeExtraSpaces, reverseText, shuffleLines, cryptoRandomInt, sortLines, addLineNumbers, removeLineNumbers, extractEmails, extractMatches, extractUrls, trimUrl, urlHost, extractHashtags, extractMentions, extractNumbers, tidyNumber, extractPhones, looksLikePhone, normalizePhone, slugify, splitWords, toPathCase, findDoubledWords, removeDoubledWords, wordFrequency, repeatedPhrases, findReplace, escapeRegExp, stripHtml, decodeEntities, straightenQuotes, visualizeWhitespace, cleanInvisibles, cleanText, htmlToMarkdown, markdownToHtml, safeUrl, markdownToc, markdownHeadings, githubAnchor, markdownLinks, formatLinks, formatMarkdown, diffTextLines } from "@/features/kit/text/engines";
import { SPECS } from "@/features/kit/text/specs";
import { kitTextDefs } from "@/data/kit/text";
import { textTools } from "@/data/textTools";
import { devTools } from "@/data/devTools";
import { imageTools } from "@/data/imageTools";
import { utilityTools } from "@/data/utilityTools";
import { PDF_TOOLS } from "@/data/pdfTools";
import { asResult } from "@/features/kit/types";
import { STYLES, styleById, stylesIn, toPlainText, upsideDown } from "@/features/kit/text/unicodeStyles";

describe("kit text registry", () => {
  it("every kit text tool has a spec, and every spec a tool", () => {
    expect(new Set(kitTextDefs.map((d) => d.slug))).toEqual(new Set(Object.keys(SPECS)));
  });

  it("slugs are unique across every registry", () => {
    const all = [...devTools, ...textTools, ...imageTools, ...utilityTools, ...PDF_TOOLS].map((t) => t.slug);
    expect(all.length).toBe(new Set(all).size);
  });

  it("kit tools reach the text registry with a kit marker and a privacy answer", () => {
    for (const d of kitTextDefs) {
      const t = textTools.find((x) => x.slug === d.slug);
      expect(t?.kit, d.slug).toBe("text");
      expect(t?.faqs.length, d.slug).toBeGreaterThan(d.faqs.length);
    }
  });

  it("every spec runs on its own sample without throwing and produces output", async () => {
    for (const [slug, spec] of Object.entries(SPECS)) {
      const opts = Object.fromEntries((spec.options ?? []).map((o) => [o.id, o.default]));
      const r = asResult(await spec.run(spec.noInput ? "" : spec.sample, opts, spec.second?.sample ?? ""));
      expect(r.error, slug).toBeFalsy();
      expect(r.output.length, slug).toBeGreaterThan(0);
    }
  });

  it("every spec survives empty input", async () => {
    for (const [slug, spec] of Object.entries(SPECS)) {
      const opts = Object.fromEntries((spec.options ?? []).map((o) => [o.id, o.default]));
      await expect(Promise.resolve().then(() => spec.run("", opts, "")), slug).resolves.not.toThrow();
    }
  });
});

describe("toLines", () => {
  it("splits on \\n, \\r\\n and \\r", () => {
    expect(toLines("a\r\nb\rc\nd")).toEqual(["a", "b", "c", "d"]);
    expect(toLines("")).toEqual([]);
  });
});

describe("remove empty lines", () => {
  it("removes blank and whitespace-only lines by default", () => {
    const r = removeEmptyLines("a\n\n  \nb\n\t\nc");
    expect(r.output).toBe("a\nb\nc");
    expect(r.removed).toBe(3);
    expect(r.kept).toBe(3);
  });

  it("keeps whitespace-only lines when asked", () => {
    expect(removeEmptyLines("a\n  \n\nb", { whitespaceOnly: false }).output).toBe("a\n  \nb");
  });

  it("collapses runs to one blank line and drops leading/trailing blanks", () => {
    expect(removeEmptyLines("\n\na\n\n\n\nb\n\n", { collapse: true }).output).toBe("a\n\nb");
  });

  it("handles Windows line endings", () => {
    expect(removeEmptyLines("a\r\n\r\nb").output).toBe("a\nb");
  });

  it("returns empty output for empty or blank-only input", () => {
    expect(removeEmptyLines("").output).toBe("");
    expect(removeEmptyLines("\n \n\t").output).toBe("");
  });
});

describe("trim whitespace", () => {
  const src = "  a  \n\tb\t\n\u00a0c\u00a0\nd";
  it("trims both ends by default and counts changed lines", () => {
    const r = trimLines(src);
    expect(r.output).toBe("a\nb\nc\nd");
    expect(r.changed).toBe(3);
  });
  it("trims only the start or only the end", () => {
    expect(trimLines("  a  ", "start").output).toBe("a  ");
    expect(trimLines("  a  ", "end").output).toBe("  a");
  });
  it("keeps empty lines as empty lines", () => {
    expect(trimLines("a\n   \nb").output).toBe("a\n\nb");
  });
});

describe("remove extra spaces", () => {
  it("collapses space runs and trims, keeping line breaks", () => {
    const r = removeExtraSpaces("a   b  c \n  d    e");
    expect(r.output).toBe("a b c\nd e");
    expect(r.collapsed).toBe(4);
  });
  it("turns tabs into spaces by default and keeps them when asked", () => {
    expect(removeExtraSpaces("a\t\tb\tc").output).toBe("a b c");
    expect(removeExtraSpaces("a\t\tb  c", { tabs: false }).output).toBe("a\t\tb c");
  });
  it("collapses non-breaking space runs", () => {
    expect(removeExtraSpaces("a   b").output).toBe("a b");
  });
  it("can leave line ends alone", () => {
    expect(removeExtraSpaces("  a  b  ", { trim: false }).output).toBe(" a b ");
  });
  it("leaves single-spaced text unchanged", () => {
    expect(removeExtraSpaces("one two three").output).toBe("one two three");
  });
});

describe("reverse lines", () => {
  it("reverses line order and keeps a trailing newline at the end", () => {
    expect(reverseText("a\nb\nc")).toBe("c\nb\na");
    expect(reverseText("a\nb\n")).toBe("b\na\n");
  });
  it("reverses characters per line by code point", () => {
    expect(reverseText("abc\ndé😀", "characters")).toBe("cba\n😀éd");
  });
  it("reverses words per line, keeping spacing", () => {
    expect(reverseText("one two  three", "words")).toBe("three  two one");
  });
  it("handles empty input", () => {
    expect(reverseText("")).toBe("");
  });
});

describe("shuffle lines", () => {
  it("keeps exactly the same lines", () => {
    const src = "a\nb\nc\nd\ne\nf";
    const out = shuffleLines(src).split("\n");
    expect([...out].sort()).toEqual(src.split("\n"));
  });
  it("is a deterministic Fisher–Yates with an injected source", () => {
    // rand always 0: each i swaps with index 0
    expect(shuffleLines("a\nb\nc", {}, () => 0)).toBe("b\nc\na");
  });
  it("drops empty lines when asked", () => {
    expect(shuffleLines("a\n\nb\n  ", { skipEmpty: true }, () => 0).split("\n").sort()).toEqual(["a", "b"]);
  });
  it("produces every order of three items over many runs", () => {
    const seen = new Set<string>();
    for (let i = 0; i < 400; i++) seen.add(shuffleLines("1\n2\n3"));
    expect(seen.size).toBe(6);
  });
  it("cryptoRandomInt stays in range", () => {
    for (let i = 0; i < 200; i++) {
      const v = cryptoRandomInt(7);
      expect(v).toBeGreaterThanOrEqual(0);
      expect(v).toBeLessThan(7);
    }
  });
});

describe("sort lines", () => {
  it("sorts alphabetically, case-insensitively and accent-aware", () => {
    expect(sortLines("banana\nApple\nécole\ncherry").output).toBe("Apple\nbanana\ncherry\nécole");
  });
  it("sorts naturally", () => {
    expect(sortLines("item 10\nitem 2\nitem 1", { by: "natural" }).output).toBe("item 1\nitem 2\nitem 10");
    expect(sortLines("item 10\nitem 2").output).toBe("item 10\nitem 2");
  });
  it("sorts by length, then alphabetically", () => {
    expect(sortLines("ccc\na\nbb\naa", { by: "length" }).output).toBe("a\naa\nbb\nccc");
  });
  it("reverses and removes duplicates", () => {
    const r = sortLines("b\na\nB\na", { descending: true, unique: true });
    expect(r.output).toBe("b\na");
    expect(r.removed).toBe(2);
  });
  it("keeps case variants apart when case sensitive", () => {
    expect(sortLines("b\na\nB\nA", { caseSensitive: true, unique: true }).output).toBe("A\na\nB\nb");
  });
  it("drops empty lines by default", () => {
    expect(sortLines("b\n\na\n ").output).toBe("a\nb");
  });
});

describe("line numbers", () => {
  it("adds numbers with the chosen start and separator", () => {
    expect(addLineNumbers("a\nb", { start: 5, separator: ") " })).toBe("5) a\n6) b");
  });
  it("pads to equal width", () => {
    const out = addLineNumbers(Array.from({ length: 10 }, (_, i) => `l${i}`).join("\n"), { pad: true });
    expect(out.split("\n")[0]).toBe("01. l0");
    expect(out.split("\n")[9]).toBe("10. l9");
  });
  it("skips blank lines without consuming a number", () => {
    expect(addLineNumbers("a\n\nb", { skipEmpty: true })).toBe("1. a\n\n2. b");
  });
  it("removes common number formats and leaves inline numbers alone", () => {
    const r = removeLineNumbers("1. a\n2) b\n3: c\n 4 | d\n5\te\nno number 7 here");
    expect(r.output).toBe("a\nb\nc\nd\ne\nno number 7 here");
    expect(r.removed).toBe(5);
  });
  it("round-trips", () => {
    const src = "first\nsecond\nthird";
    expect(removeLineNumbers(addLineNumbers(src)).output).toBe(src);
  });
});

describe("extract emails", () => {
  const src = "Mail sales@example.com, Sales@Example.com. Or anna.lee+tag@mail.example.co.uk! Not name@localhost or @handle.";
  it("finds addresses, trims trailing punctuation, dedupes case-insensitively", () => {
    const r = extractEmails(src);
    expect(r.items).toEqual(["sales@example.com", "anna.lee+tag@mail.example.co.uk"]);
    expect(r.total).toBe(3);
  });
  it("keeps duplicates and sorts when asked", () => {
    expect(extractEmails(src, { unique: false, sort: true }).items).toEqual([
      "anna.lee+tag@mail.example.co.uk",
      "sales@example.com",
      "Sales@Example.com",
    ]);
  });
  it("joins with the chosen separator", () => {
    expect(extractEmails("a@b.io b@c.io", { separator: "; " }).output).toBe("a@b.io; b@c.io");
  });
  it("returns nothing for text without emails", () => {
    expect(extractEmails("no addresses here").items).toEqual([]);
  });
  it("extractMatches applies the cleaner and drops empty results", () => {
    expect(extractMatches("x1 y2 z3", /\w\d/g, {}, (m) => (m === "y2" ? "" : m)).items).toEqual(["x1", "z3"]);
  });
});

describe("extract urls", () => {
  it("trims sentence punctuation but keeps balanced brackets", () => {
    expect(trimUrl("https://a.com/x.")).toBe("https://a.com/x");
    expect(trimUrl("https://a.com/x),")).toBe("https://a.com/x");
    expect(trimUrl("https://en.wikipedia.org/wiki/Mercury_(planet)")).toBe("https://en.wikipedia.org/wiki/Mercury_(planet)");
  });
  it("finds http, https and www links and dedupes", () => {
    const r = extractUrls("Go to https://a.com/p?q=1. Or (www.b.org/x) or https://a.com/p?q=1!");
    expect(r.items).toEqual(["https://a.com/p?q=1", "www.b.org/x"]);
    expect(r.total).toBe(3);
  });
  it("reduces to domains", () => {
    expect(extractUrls("https://a.com/x https://a.com/y http://www.b.org", { domainsOnly: true }).items).toEqual([
      "a.com",
      "www.b.org",
    ]);
    expect(urlHost("https://")).toBe("");
    expect(urlHost("www.example.org/path")).toBe("www.example.org");
  });
  it("finds nothing in plain text or file names", () => {
    expect(extractUrls("report.pdf and example.com without scheme").items).toEqual([]);
  });
});

describe("extract hashtags", () => {
  const src = "Hi #travel #Travel #café #日本 #2024goals #42 example.com/page#section a#b";
  it("finds unicode tags, skips digit-only and URL fragments", () => {
    expect(extractHashtags(src, { unique: false }).items).toEqual(["#travel", "#Travel", "#café", "#日本", "#2024goals"]);
  });
  it("merges case variants when asked", () => {
    expect(extractHashtags(src, { ignoreCase: true }).items).toEqual(["#travel", "#café", "#日本", "#2024goals"]);
  });
  it("can drop the # sign", () => {
    expect(extractHashtags("#one #two", { stripSymbol: true, separator: " " }).output).toBe("one two");
  });
  it("finds nothing without hashtags", () => {
    expect(extractHashtags("plain text").total).toBe(0);
  });
});

describe("extract mentions", () => {
  const src = "Thanks @maria_designs and @Studio.North! cc @Maria_Designs @dev.team. Mail hello@example.com";
  it("finds handles, skips emails and trailing dots, merges case", () => {
    expect(extractMentions(src).items).toEqual(["@maria_designs", "@Studio.North", "@dev.team"]);
    expect(extractMentions(src).total).toBe(4);
  });
  it("can drop the @ sign", () => {
    expect(extractMentions("@a @b", { stripSymbol: true, separator: " " }).output).toBe("a b");
  });
  it("ignores a lone @", () => {
    expect(extractMentions("meet @ 5pm").total).toBe(0);
  });
});

describe("extract numbers", () => {
  it("reads decimals, thousands separators and standalone negatives", () => {
    const r = extractNumbers("3 chairs at 1,250.75 each, discount -50, temp -4.5, ratio 2-3, id 2024-117");
    expect(r.items).toEqual(["3", "1,250.75", "-50", "-4.5", "2", "3", "2024", "117"]);
  });
  it("computes sum, min, max and average", () => {
    const r = extractNumbers("1, 2 and 3.5 and -1");
    expect(r.sum).toBe(5.5);
    expect(r.min).toBe(-1);
    expect(r.max).toBe(3.5);
    expect(r.average).toBe(1.375);
  });
  it("skips digits glued to letters", () => {
    expect(extractNumbers("room 12B, v2 and x9 but 7 apples").items).toEqual(["7"]);
  });
  it("can strip separators", () => {
    expect(extractNumbers("1,000,000", { plain: true }).items).toEqual(["1000000"]);
  });
  it("tidies float noise", () => {
    expect(tidyNumber(0.1 + 0.2)).toBe("0.3");
  });
  it("handles text with no numbers", () => {
    const r = extractNumbers("none here");
    expect(r.values).toEqual([]);
    expect(r.sum).toBe(0);
  });
});

describe("extract phone numbers", () => {
  const src =
    "Call +1 (555) 123-4567 or 555.123.4567, UK +44 20 7946 0958, IN +91 98765 43210. Order 20240115, on 2024-01-15, room 12, +1-555-123-4567";
  it("finds national and international formats, skips dates, IDs and short numbers", () => {
    expect(extractPhones(src).items).toEqual([
      "+1 (555) 123-4567",
      "555.123.4567",
      "+44 20 7946 0958",
      "+91 98765 43210",
    ]);
  });
  it("merges numbers with the same digits", () => {
    expect(extractPhones(src).total).toBe(5);
  });
  it("normalizes to + and digits", () => {
    expect(normalizePhone("+1 (555) 123-4567")).toBe("+15551234567");
    expect(extractPhones("call 020 7946 0958", { normalize: true }).items).toEqual(["02079460958"]);
  });
  it("rejects dates and out-of-range digit counts", () => {
    expect(looksLikePhone("2024-01-15")).toBe(false);
    expect(looksLikePhone("15/01/2024")).toBe(false);
    expect(looksLikePhone("123 456")).toBe(false);
    expect(looksLikePhone("1234567890123456")).toBe(false);
  });
});

describe("slug generator", () => {
  it("lowercases, strips accents and punctuation", () => {
    expect(slugify("10 Tips for Better Café Photos & Videos!")).toBe("10-tips-for-better-cafe-photos-and-videos");
    expect(slugify("What’s New in Straße 2.0?")).toBe("what-s-new-in-strasse-2-0");
  });
  it("handles special letters and other scripts", () => {
    expect(slugify("Ørsted Æble")).toBe("orsted-aeble");
    expect(slugify("Привет мир")).toBe("привет-мир");
  });
  it("supports underscores, keeping case, and stop-word removal", () => {
    expect(slugify("The Art of War", { separator: "_", lowercase: false, dropStopWords: true })).toBe("Art_War");
  });
  it("cuts at a word boundary", () => {
    expect(slugify("one two three four", { maxLength: 10 })).toBe("one-two");
    expect(slugify("supercalifragilistic", { maxLength: 5 })).toBe("super");
  });
  it("returns empty for punctuation-only input", () => {
    expect(slugify("!!! ???")).toBe("");
  });
});

describe("path/case", () => {
  it("splits camelCase, acronyms, digits and punctuation", () => {
    expect(splitWords("HTMLParser2Go")).toEqual(["HTML", "Parser2", "Go"]);
    expect(splitWords("userProfile_image-url")).toEqual(["user", "Profile", "image", "url"]);
  });
  it("converts each line to path/case", () => {
    expect(toPathCase("User Profile Image\nuserProfileImage\nAPI v2 Response-Codes")).toBe(
      "user/profile/image\nuser/profile/image\napi/v2/response/codes"
    );
  });
  it("supports a backslash separator and empty input", () => {
    expect(toPathCase("a b", "\\")).toBe("a\\b");
    expect(toPathCase("")).toBe("");
  });
});

describe("unicode text styles", () => {
  const ALPHA = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz";
  const MATH_IDS = ["bold", "sansBold", "boldItalic", "sansBoldItalic", "boldScript", "boldFraktur", "italic", "sansItalic", "script", "fraktur", "doubleStruck", "sans", "monospace"];

  it("every math style maps all 52 letters to assigned characters that round-trip to plain", () => {
    for (const id of MATH_IDS) {
      const out = styleById(id)!.apply(ALPHA);
      const chars = Array.from(out);
      expect(chars, id).toHaveLength(52);
      expect(new Set(chars).size, id).toBe(52);
      // Every output character must be outside ASCII (styled) …
      expect(chars.every((c) => c.codePointAt(0)! > 0x2000), id).toBe(true);
      // … and normalize back to the original letters (proves no empty "hole" code points).
      expect(out.normalize("NFKC"), id).toBe(ALPHA);
    }
  });

  it("maps the letterlike holes explicitly", () => {
    expect(styleById("script")!.apply("B")).toBe("ℬ");
    expect(styleById("italic")!.apply("h")).toBe("ℎ");
    expect(styleById("doubleStruck")!.apply("CR")).toBe("ℂℝ");
    expect(styleById("fraktur")!.apply("Z")).toBe("ℨ");
  });

  it("bold keeps spaces, punctuation and styles digits", () => {
    expect(styleById("bold")!.apply("Hi, 2!")).toBe("𝐇𝐢, 𝟐!");
  });

  it("small caps, bubbles, strike and upside down", () => {
    expect(styleById("smallCaps")!.apply("Hello")).toBe("ʜᴇʟʟᴏ");
    expect(styleById("circled")!.apply("Ab1")).toBe("Ⓐⓑ①");
    expect(styleById("strike")!.apply("ab c")).toBe("a̶b̶ c̶");
    expect(upsideDown("Hello!")).toBe("¡ollǝH");
  });

  it("turns styled text back into plain text", () => {
    for (const s of STYLES.filter((x) => !["upsideDown", "mirror", "spaced", "parenthesized", "smallCaps", "tiny"].includes(x.id))) {
      // Filled bubbles and squared letters exist only as capitals in Unicode.
      const capsOnly = ["circledNeg", "squared", "squaredNeg"].includes(s.id);
      expect(toPlainText(s.apply("Hello World")), s.id).toBe(capsOnly ? "HELLO WORLD" : "Hello World");
    }
    expect(toPlainText(styleById("smallCaps")!.apply("hello"))).toBe("hello");
    expect(toPlainText(upsideDown("Hello World"), { unflip: true })).toBe("Hello World");
  });

  it("groups have the expected members", () => {
    expect(stylesIn("bold").length).toBeGreaterThanOrEqual(5);
    expect(stylesIn("cursive").map((s) => s.id)).toEqual(["boldScript", "script"]);
    expect(STYLES.length).toBe(30);
  });
});

describe("italic text generator", () => {
  it("defaults to serif italic and maps h correctly", () => {
    const spec = SPECS["italic-text-generator"];
    expect(spec.run("hi", { style: "italic" }, "")).toBe("ℎ𝑖");
    expect(stylesIn("italic").map((s) => s.id)).toEqual(["boldItalic", "sansBoldItalic", "italic", "sansItalic"]);
  });
});

describe("cursive text generator", () => {
  it("uses script letters including the letterlike holes", () => {
    expect(SPECS["cursive-text-generator"].run("Hello", { style: "script" }, "")).toBe("ℋℯ𝓁𝓁ℴ");
    expect(SPECS["cursive-text-generator"].run("Hi", { style: "boldScript" }, "")).toBe("𝓗𝓲");
  });
});

describe("bubble text", () => {
  it("renders outline, filled and squared variants", () => {
    const run = (style: string, t: string) => SPECS["bubble-text"].run(t, { style }, "");
    expect(run("circled", "ab 10")).toBe("ⓐⓑ ①⓪");
    expect(run("circledNeg", "ab")).toBe("🅐🅑");
    expect(run("squared", "Ab")).toBe("🄰🄱");
  });
});

describe("small caps text", () => {
  it("lowercases then maps to small capitals, keeping s and x", () => {
    expect(SPECS["small-caps-text"].run("Sexy Box", {}, "")).toBe("sᴇxʏ ʙᴏx");
    expect(SPECS["small-caps-text"].options).toEqual([]);
  });
});

describe("strikethrough text", () => {
  it("adds the chosen combining mark to non-space characters", () => {
    const run = (style: string) => SPECS["strikethrough-text"].run("ab c", { style }, "");
    expect(run("strike")).toBe("a\u0336b\u0336 c\u0336");
    expect(run("underline")).toBe("a\u0332b\u0332 c\u0332");
  });
});

describe("upside down text", () => {
  it("flips and reverses, and the plain-text tool reverses it", () => {
    const flipped = SPECS["upside-down-text"].run("Hello, world!", { style: "upsideDown" }, "");
    expect(flipped).toBe("¡pןɹoʍ 'ollǝH".replace("ן", "l"));
    expect(toPlainText(String(flipped), { unflip: true })).toBe("Hello, world!");
  });
});

describe("fancy text generator", () => {
  it("returns every style as a copyable item", async () => {
    const r = asResult(await SPECS["fancy-text-generator"].run("Ab", {}, ""));
    expect(r.items).toHaveLength(30);
    expect(r.items?.find((i) => i.label === "Bold (serif)")?.value).toBe("𝐀𝐛");
    expect(r.output.split("\n")).toHaveLength(30);
  });
});

describe("fancy text to plain text", () => {
  it("restores many styles in one pass", async () => {
    const r = asResult(await SPECS["fancy-to-plain-text"].run("𝐁𝐨𝐥𝐝 𝘪𝘵 𝒮𝒸 Ⓑⓤ ꜱᴍᴀʟʟ S̶t̶ Ｗｉ", { unflip: false }, ""));
    expect(r.output).toBe("Bold it Sc Bu small St Wi");
  });
});

describe("duplicate word finder", () => {
  const src = "The the report was really really good.\nWe saw the\nthe end. Growth is growth.";
  it("finds back-to-back doubles across lines with line numbers", () => {
    expect(findDoubledWords(src)).toEqual([
      { word: "the", line: 1 },
      { word: "really", line: 1 },
      { word: "the", line: 3 },
    ]);
  });
  it("does not flag repeats separated by punctuation or other words", () => {
    expect(findDoubledWords("Stop. Stop! growth is growth")).toEqual([]);
  });
  it("removes doubles and keeps the first spelling", () => {
    expect(removeDoubledWords("The the cat sat sat down")).toBe("The cat sat down");
    expect(removeDoubledWords("bye byebye")).toBe("bye byebye");
  });
  it("ranks repeated words, skipping filler by default", () => {
    expect(wordFrequency("cat dog cat the the the dog cat")).toEqual([["cat", 3], ["dog", 2]]);
    expect(wordFrequency("the the cat", { includeFiller: true })[0]).toEqual(["the", 2]);
  });
});

describe("repeated phrase finder", () => {
  const src = "At the end of the day we win. At the end of the day we learn. We need to move the needle and move the needle.";
  it("finds the longest repeated phrases and hides covered parts", () => {
    const r = repeatedPhrases(src);
    expect(r.map((p) => p.phrase)).toContain("at the end of the day");
    expect(r.map((p) => p.phrase)).toContain("move the needle");
    expect(r.map((p) => p.phrase)).not.toContain("the end of the");
  });
  it("skips filler-only phrases", () => {
    expect(repeatedPhrases("of the of the in a in a").length).toBe(0);
  });
  it("respects the minimum count and word range", () => {
    expect(repeatedPhrases(src, { minCount: 3 }).length).toBe(0);
    expect(repeatedPhrases(src, { minWords: 3, maxWords: 3 }).every((p) => p.words === 3)).toBe(true);
  });
});

describe("find and replace", () => {
  it("replaces case-insensitively by default and counts", () => {
    const r = findReplace("Order one, order two", { find: "order", replace: "item" });
    expect(r.output).toBe("item one, item two");
    expect(r.count).toBe(2);
  });
  it("is literal in plain mode, including $ in the replacement", () => {
    expect(findReplace("cost $5.00 or 5x00", { find: "$5.00", replace: "$1" }).output).toBe("cost $1 or 5x00");
  });
  it("supports whole words and match case", () => {
    expect(findReplace("cat catalog Cat", { find: "cat", replace: "dog", wholeWord: true }).output).toBe("dog catalog dog");
    expect(findReplace("cat Cat", { find: "cat", replace: "dog", caseSensitive: true }).output).toBe("dog Cat");
  });
  it("expands groups in regex mode", () => {
    expect(findReplace("anna@example", { find: "(\\w+)@(\\w+)", replace: "$2 at $1", regex: true }).output).toBe("example at anna");
  });
  it("reports invalid patterns and ignores an empty search", () => {
    expect(findReplace("abc", { find: "(", replace: "", regex: true }).error).toMatch(/Invalid pattern/);
    expect(findReplace("abc", { find: "", replace: "x" })).toEqual({ output: "abc", count: 0 });
  });
  it("escapes regex metacharacters", () => {
    expect(new RegExp(escapeRegExp("a.b*c")).test("a.b*c")).toBe(true);
  });
});

describe("strip html tags", () => {
  const html =
    '<h1>Sale&nbsp;now</h1><p>Save <b>20%</b> on <a href="https://x.com/s">shoes</a> &amp; bags.</p><ul><li>One</li><li>Two</li></ul><script>evil()</script><!-- c -->';
  it("keeps structure as line breaks, decodes entities, drops scripts and comments", () => {
    expect(stripHtml(html)).toBe("Sale now\n\nSave 20% on shoes & bags.\n\n• One\n• Two");
  });
  it("can keep link addresses", () => {
    expect(stripHtml('<a href="https://x.com">X</a>', { keepLinks: true })).toBe("X (https://x.com)");
  });
  it("decodes numeric and named entities", () => {
    expect(decodeEntities("&#169; &#x1F600; &mdash; &unknown;")).toBe("© 😀 — &unknown;");
  });
  it("handles plain text and empty input", () => {
    expect(stripHtml("just text")).toBe("just text");
    expect(stripHtml("")).toBe("");
  });
});

describe("smart quotes to straight", () => {
  it("straightens quotes, apostrophes and primes", () => {
    expect(straightenQuotes("“It’s ‘done’,” he’s 6′2″ „x‟").output).toBe(`"It's 'done'," he's 6'2" "x"`);
  });
  it("converts dashes, ellipsis and special spaces by default, and counts", () => {
    const r = straightenQuotes("a — b – c… 5\u00a0€");
    expect(r.output).toBe("a -- b - c... 5 €");
    expect(r.count).toBe(4);
  });
  it("can leave dashes and ellipsis alone; guillemets optional", () => {
    expect(straightenQuotes("a — b…", { dashes: false, ellipsis: false }).output).toBe("a — b…");
    expect(straightenQuotes("«x»", { guillemets: true }).output).toBe('"x"');
    expect(straightenQuotes("«x»").output).toBe("«x»");
  });
});

describe("whitespace visualizer", () => {
  it("marks spaces, tabs, line ends and invisible characters, and counts them", () => {
    const r = visualizeWhitespace("a b\tc\u00a0d\u200be\nf");
    expect(r.output).toBe("a·b→c⍽d⟨ZWSP⟩e¶\nf");
    expect(Object.fromEntries(r.counts)).toEqual({ Space: 1, Tab: 1, "Non-breaking space": 1, "Zero-width space": 1, "Line break": 1 });
  });
  it("can hide normal-space and line-end markers", () => {
    expect(visualizeWhitespace("a b\nc", { showSpaces: false, showLineEnds: false }).output).toBe("a b\nc");
  });
  it("cleans hidden characters but keeps tabs and line breaks", () => {
    const r = cleanInvisibles("\ufeffa\u00a0b\u200bc\td\r\ne");
    expect(r.output).toBe("a bc\td\ne");
    expect(r.removed).toBe(4);
  });
});

describe("text cleaner", () => {
  const src = "  apples   and  pears  \n\n“Bananas”\u200b\napples and pears\n\n\n  cherries  \n\"Bananas\"";
  it("normalizes before deduping so look-alike lines merge", () => {
    const r = cleanText(src, { trim: true, spaces: true, emptyLines: true, dedupe: true, invisibles: true, quotes: true });
    expect(r.output).toBe('apples and pears\n"Bananas"\ncherries');
    expect(r.linesBefore).toBe(8);
    expect(r.linesAfter).toBe(3);
  });
  it("sorts when asked", () => {
    expect(cleanText("b\na\nc", { sort: true }).output).toBe("a\nb\nc");
  });
  it("does nothing with every option off", () => {
    expect(cleanText("  x  \n\nx", {}).output).toBe("  x  \n\nx");
  });
});

describe("html to markdown", () => {
  it("converts headings, emphasis, links, lists, code and tables; drops scripts", () => {
    const md = htmlToMarkdown(
      '<h2>Notes</h2><p>Hi <strong>bold</strong> <em>it</em> <a href="https://x.com">link</a></p><ul><li>One</li><li><del>Two</del></li></ul><pre><code>npm i</code></pre><table><tr><th>A</th><th>B</th></tr><tr><td>1</td><td>2</td></tr></table><script>bad()</script>'
    );
    expect(md).toContain("## Notes");
    expect(md).toContain("Hi **bold** *it* [link](https://x.com)");
    expect(md).toMatch(/^-\s+One$/m);
    expect(md).toContain("~Two~");
    expect(md).toContain("```\nnpm i\n```");
    expect(md).toContain("| A | B |");
    expect(md).not.toContain("bad()");
  });
  it("honours heading and bullet styles", () => {
    expect(htmlToMarkdown("<h1>T</h1>", { headingStyle: "setext" })).toBe("T\n=");
    expect(htmlToMarkdown("<ul><li>x</li></ul>", { bullet: "*" })).toMatch(/^\*\s+x$/);
  });
  it("returns empty for empty input", () => {
    expect(htmlToMarkdown("  ")).toBe("");
  });
});

describe("markdown to html", () => {
  it("renders GFM: headings, emphasis, links, task lists, tables, code", () => {
    const html = markdownToHtml("# T\n\n**b** *i* [l](https://x.com)\n\n- [x] done\n\n| a | b |\n|---|---|\n| 1 | 2 |\n\n```\ncode\n```");
    expect(html).toContain("<h1>T</h1>");
    expect(html).toContain('<strong>b</strong> <em>i</em> <a href="https://x.com">l</a>');
    expect(html).toContain('type="checkbox"');
    expect(html).toContain("<table>");
    expect(html).toContain("<pre><code>code");
  });
  it("escapes raw HTML and neutralises dangerous URLs", () => {
    const html = markdownToHtml("<script>alert(1)</script>\n\n[x](javascript:alert(1)) ![i](data:text/html,x)\n\n<img src=x onerror=alert(1)>");
    expect(html).not.toMatch(/<script|<img src=x|javascript:|data:text/);
    expect(html).toContain("&lt;script&gt;");
    expect(html).toContain('href="#"');
  });
  it("keeps safe URL kinds", () => {
    expect(safeUrl("https://a.b")).toBe("https://a.b");
    expect(safeUrl("mailto:a@b.c")).toBe("mailto:a@b.c");
    expect(safeUrl("/docs#x")).toBe("/docs#x");
    expect(safeUrl("JavaScript:alert(1)")).toBe("#");
  });
  it("supports line breaks option", () => {
    expect(markdownToHtml("a\nb", { breaks: true })).toContain("<br>");
  });
});

describe("markdown toc", () => {
  const md = "# Title\n## Getting started\n```\n# not a heading\n```\n### Configure `app.json`\n## FAQ\n## Getting started\n### What's new in v2.0?";
  it("follows GitHub anchor rules", () => {
    expect(githubAnchor("What's new in v2.0?")).toBe("whats-new-in-v20");
    expect(githubAnchor("Configure app.json")).toBe("configure-appjson");
    expect(githubAnchor("Snake_case and dash-case")).toBe("snake_case-and-dash-case");
  });
  it("skips fenced code, strips inline markup and de-duplicates anchors", () => {
    const hs = markdownHeadings(md);
    expect(hs.map((h) => h.text)).toEqual(["Title", "Getting started", "Configure app.json", "FAQ", "Getting started", "What's new in v2.0?"]);
    expect(hs[4].anchor).toBe("getting-started-1");
  });
  it("builds a nested bulleted or numbered TOC within the level range", () => {
    expect(markdownToc(md, { minLevel: 2, maxLevel: 3 })).toBe(
      "- [Getting started](#getting-started)\n  - [Configure app.json](#configure-appjson)\n- [FAQ](#faq)\n- [Getting started](#getting-started-1)\n  - [What's new in v2.0?](#whats-new-in-v20)"
    );
    expect(markdownToc("## A\n### B\n## C", { minLevel: 2, ordered: true })).toBe("1. [A](#a)\n  1. [B](#b)\n2. [C](#c)");
  });
  it("returns empty when there are no headings", () => {
    expect(markdownToc("just text")).toBe("");
  });
});

describe("markdown link extractor", () => {
  const md = 'See [guide](https://x.com/g "T") and [api][a].\n![Alt](img/a.png)\n<https://auto.io>\n```\n[no](https://code.io)\n```\n`[no](https://inline.io)`\n[a]: https://x.com/api';
  it("finds links, images, references and autolinks in order, skipping code", () => {
    expect(markdownLinks(md)).toEqual([
      { kind: "link", text: "guide", url: "https://x.com/g", line: 1 },
      { kind: "image", text: "Alt", url: "img/a.png", line: 2 },
      { kind: "autolink", text: "https://auto.io", url: "https://auto.io", line: 3 },
      { kind: "reference", text: "a", url: "https://x.com/api", line: 8 },
    ]);
  });
  it("formats as CSV and Markdown table with escaping", () => {
    const links = [{ kind: "link" as const, text: 'a, "b"', url: "https://x", line: 1 }];
    expect(formatLinks(links, "csv")).toBe('kind,text,url,line\nlink,"a, ""b""",https://x,1');
    expect(formatLinks(links, "table")).toContain("| link | a, \"b\" | https://x | 1 |");
    expect(formatLinks(links, "urls")).toBe("https://x");
  });
});

describe("markdown formatter", () => {
  it("normalizes headings, bullets, numbering, emphasis and tables; keeps code", async () => {
    const out = await formatMarkdown(
      "Title\n===\n\n*  a\n+ b\n\n3. x\n7. y\n\n__b__ text\n|N|R|\n|-|-|\n|Ana|Design|\n\n```js\nconst   keep =  1;\n```"
    );
    expect(out).toContain("# Title");
    // "* a" and "+ b" are two separate lists; Prettier keeps them distinct with alternating markers.
    expect(out).toMatch(/^- a$/m);
    expect(out).toMatch(/^\* b$/m);
    expect(out).toMatch(/^3\. x\n4\. y$/m);
    expect(out).toContain("**b** text");
    expect(out).toContain("| N   | R      |");
    expect(out).toContain("const   keep =  1;");
  });
  it("wraps or unwraps prose", async () => {
    const para = "one two three four five six seven eight nine ten";
    expect((await formatMarkdown(para, { proseWrap: "always", printWidth: 20 })).split("\n").length).toBeGreaterThan(1);
    expect(await formatMarkdown("one\ntwo", { proseWrap: "never" })).toBe("one two");
  });
  it("returns empty for empty input", async () => {
    expect(await formatMarkdown("   ")).toBe("");
  });
});

describe("setext to atx", () => {
  it("converts underlined headings outside code only", () => {
    expect(setextToAtx("Title\n===\nSub\n---\ntext")).toBe("# Title\n## Sub\ntext");
    expect(setextToAtx("```\nx\n---\n```")).toBe("```\nx\n---\n```");
    expect(setextToAtx("- item\n---")).toBe("- item\n---");
  });
});

describe("markdown diff", () => {
  it("lists added, removed and unchanged lines with counts", () => {
    const r = diffTextLines("a\nb\nc", "a\nB\nc\nd");
    expect(r.output).toBe("  a\n- b\n+ B\n  c\n+ d");
    expect([r.added, r.removed, r.unchanged]).toEqual([2, 1, 2]);
  });
  it("can show only changes with context", () => {
    const before = ["1", "2", "3", "4", "5", "6", "7"].join("\n");
    const after = ["1", "2", "3", "X", "5", "6", "7"].join("\n");
    expect(diffTextLines(before, after, { context: 1 }).output).toBe("…\n  3\n- 4\n+ X\n  5\n…");
  });
  it("ignores style-only changes after formatting", async () => {
    const r = asResult(await SPECS["markdown-diff"].run("* a\n* b", { normalize: true }, "- a\n- b"));
    expect(r.note).toBe("The two documents are the same.");
  });
});
