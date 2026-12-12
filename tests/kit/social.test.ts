import { describe, expect, it } from "vitest";
import { devTools } from "@/data/devTools";
import { textTools } from "@/data/textTools";
import { imageTools } from "@/data/imageTools";
import { utilityTools } from "@/data/utilityTools";
import { PDF_TOOLS } from "@/data/pdfTools";
import { kitSocialImageDefs, kitSocialTextDefs } from "@/data/kit/social";
import { SPECS } from "@/features/kit/social/specs";
import { COMPONENTS } from "@/features/kit/social/components";
import type { TextResult, TextToolSpec } from "@/features/kit/types";
import {
  BLANK_FILLER,
  LIMITS,
  formatCaption,
  graphemeCount,
  makeHashtags,
  mastodonLength,
  smsInfo,
  splitThread,
  toHashtag,
  xLength,
  type CaptionOptions,
} from "@/features/kit/social/text";
import { PRESETS, contrast, coverSource, containTarget, textBox, wrapText, type Preset } from "@/features/kit/social/presets";

const all = [...devTools, ...textTools, ...imageTools, ...utilityTools, ...PDF_TOOLS];
const defs = [...kitSocialTextDefs, ...kitSocialImageDefs];

async function runText(slug: string, input?: string, opts: Record<string, unknown> = {}): Promise<TextResult> {
  const spec = SPECS[slug] as TextToolSpec;
  const values = Object.fromEntries((spec.options ?? []).map((o) => [o.id, o.default]));
  const r = await spec.run(input ?? spec.sample, { ...values, ...opts } as never, "");
  return typeof r === "string" ? { output: r } : r;
}

/* ------------------------------------ registry ------------------------------------ */

describe("kit social registry", () => {
  it("every kit social tool has a spec, and every spec a tool", () => {
    expect(new Set(defs.map((d) => d.slug))).toEqual(new Set(Object.keys(SPECS)));
    expect(defs.length).toBe(16);
  });

  it("text tools are on the Text hub and image tools on the Image hub", () => {
    for (const d of kitSocialTextDefs) {
      const t = textTools.find((x) => x.slug === d.slug);
      expect(t?.kit, d.slug).toBe("social");
      expect(t?.category, d.slug).toBe("text");
    }
    for (const d of kitSocialImageDefs) {
      const t = imageTools.find((x) => x.slug === d.slug);
      expect(t?.kit, d.slug).toBe("social");
      expect(t?.category, d.slug).toBe("image");
    }
  });

  it("the folded page is not built twice", () => {
    expect(all.some((t) => t.slug === "line-break-formatter")).toBe(false);
  });

  it("every def has 2–3 sentences of description, at least two FAQs and resolvable related tools", () => {
    const known = new Set(all.map((t) => t.slug));
    for (const d of defs) {
      expect(d.faqs.length, d.slug).toBeGreaterThanOrEqual(2);
      const sentences = d.heroDesc.split(/[.!?](\s|$)/).filter((s) => s && s.trim()).length;
      expect(sentences, d.slug).toBeGreaterThanOrEqual(2);
      expect(sentences, d.slug).toBeLessThanOrEqual(3);
      for (const r of d.related ?? []) expect(known.has(r), `${d.slug} → ${r}`).toBe(true);
    }
  });

  it("every component spec names an existing component", () => {
    for (const spec of Object.values(SPECS)) if (spec.kind === "component") expect(COMPONENTS[spec.component]).toBeTypeOf("function");
  });

  it("every text tool runs its sample without an error", async () => {
    for (const [slug, spec] of Object.entries(SPECS)) {
      if (spec.kind !== "text") continue;
      const r = await runText(slug);
      expect(r.error, `${slug}: ${r.note}`).toBeFalsy();
      expect(r.output.length, slug).toBeGreaterThan(0);
    }
  });
});

/* ------------------------------------ counting ------------------------------------ */

describe("character counting", () => {
  it("counts graphemes, not code units", () => {
    expect(graphemeCount("👍🏽")).toBe(1);
    expect(graphemeCount("é")).toBe(1);
    expect(graphemeCount("👨‍👩‍👧")).toBe(1);
  });

  it("counts like X: links 23, emoji 2, CJK 2, Latin 1", () => {
    expect(xLength("hello")).toBe(5);
    expect(xLength("https://example.com/a/very/long/path?with=query")).toBe(23);
    expect(xLength("see www.example.com now")).toBe(4 + 23 + 4);
    expect(xLength("👍")).toBe(2);
    expect(xLength("👨‍👩‍👧")).toBe(2);
    expect(xLength("日本")).toBe(4);
    expect(xLength("café — “ok”")).toBe(11);
  });

  it("counts like Mastodon: links 23, other code points 1", () => {
    expect(mastodonLength("hi https://example.com/xyz")).toBe(3 + 23);
    expect(mastodonLength("日本")).toBe(2);
  });

  it("SMS: GSM-7 160/153, extended chars count 2, Unicode 70/67", () => {
    expect(smsInfo("a".repeat(160))).toMatchObject({ encoding: "GSM-7", parts: 1, remaining: 0 });
    expect(smsInfo("a".repeat(161))).toMatchObject({ parts: 2, perPart: 153 });
    expect(smsInfo("€").units).toBe(2);
    expect(smsInfo("hi 👋")).toMatchObject({ encoding: "UCS-2", units: 5, parts: 1 });
    expect(smsInfo("a".repeat(70) + "é")).toMatchObject({ encoding: "GSM-7" });
    expect(smsInfo("ł".repeat(71))).toMatchObject({ encoding: "UCS-2", parts: 2, perPart: 67 });
    expect(smsInfo("")).toMatchObject({ parts: 0 });
  });

  it("limits have unique ids and positive maximums", () => {
    expect(new Set(LIMITS.map((l) => l.id)).size).toBe(LIMITS.length);
    for (const l of LIMITS) expect(l.max).toBeGreaterThan(0);
  });
});

/* ------------------------------------ hashtags ------------------------------------ */

describe("hashtags", () => {
  it("makes CamelCase tags, keeping inner capitals", () => {
    expect(toHashtag("summer road trip", "camel")).toBe("#SummerRoadTrip");
    expect(toHashtag("iPhone photography", "camel")).toBe("#iPhonePhotography");
    expect(toHashtag("Rock 'n' roll!", "camel")).toBe("#RockNRoll");
    expect(toHashtag("#Already tagged", "lower")).toBe("#alreadytagged");
    expect(toHashtag("café crème", "camel")).toBe("#CaféCrème");
    expect(toHashtag("  ", "camel")).toBe("");
  });

  it("dedupes without case, skips number-only tags and respects the maximum", () => {
    const r = makeHashtags("travel, Travel, 2026, golden hour, summer 2026, a, b", { style: "camel", split: "phrases", max: 3 });
    expect(r.tags).toEqual(["#Travel", "#GoldenHour", "#Summer2026"]);
    expect(r.skipped).toEqual(["2026"]);
    expect(r.over).toEqual(["#A", "#B"]);
  });

  it("can split on every word", () => {
    expect(makeHashtags("red green\nblue", { style: "lower", split: "words", max: 0 }).tags).toEqual(["#red", "#green", "#blue"]);
  });
});

/* ------------------------------------ captions ------------------------------------ */

const cap = (o: Partial<CaptionOptions> = {}): CaptionOptions => ({ filler: "invisible", collapse: true, hashtags: "keep", dedupe: true, ...o });

describe("caption formatter", () => {
  it("fills empty lines so they survive, trims trailing spaces and collapses runs", () => {
    const r = formatCaption("Line one   \n\n\n\nLine two\n\n", cap());
    expect(r.caption).toBe(`Line one\n${BLANK_FILLER}\nLine two`);
  });

  it("can use a dot or leave lines empty, and keep runs", () => {
    expect(formatCaption("a\n\nb", cap({ filler: "dot" })).caption).toBe("a\n.\nb");
    expect(formatCaption("a\n\n\nb", cap({ filler: "none", collapse: false })).caption).toBe("a\n\n\nb");
  });

  it("doesn't add a second filler to lines already filled", () => {
    expect(formatCaption(`a\n${BLANK_FILLER}\nb`, cap()).caption).toBe(`a\n${BLANK_FILLER}\nb`);
  });

  it("moves hashtags to the end, deduped, keeping sentence words", () => {
    const r = formatCaption("Morning walk #nature, so calm.\n#Nature #sky\n\nSee you", cap({ hashtags: "end" }));
    expect(r.caption).toBe(`Morning walk, so calm.\n${BLANK_FILLER}\nSee you\n${BLANK_FILLER}\n#nature #sky`);
    expect(r.hashtagCount).toBe(2);
  });

  it("separates hashtags for a first comment, or removes them", () => {
    const sep = formatCaption("Hi #a #b", cap({ hashtags: "separate" }));
    expect(sep.caption).toBe("Hi");
    expect(sep.tags).toEqual(["#a", "#b"]);
    expect(formatCaption("Hi #a\n#b", cap({ hashtags: "remove" })).caption).toBe("Hi");
  });

  it("leaves URL fragments and #123 alone", () => {
    expect(formatCaption("See example.com/#top and issue #42", cap({ hashtags: "remove" })).caption).toBe("See example.com/#top and issue #42");
  });

  it("the spec offers caption and first comment separately", async () => {
    const r = await runText("caption-formatter", "Hello #x", { hashtags: "separate" });
    expect(r.items?.map((i) => i.label)).toEqual(["Caption", "First comment"]);
  });
});

/* ------------------------------------- threads ------------------------------------- */

describe("thread splitter", () => {
  const long = Array.from({ length: 30 }, (_, i) => `This is sentence number ${i + 1} of a long post.`).join(" ");

  it("every post fits the limit, including its number", () => {
    for (const platform of ["x", "threads", "bluesky", "mastodon"] as const) {
      for (const numbering of ["slash", "paren", "thread", "none"] as const) {
        const r = splitThread(long, { platform, numbering, paragraphs: true });
        expect(r.posts.length, `${platform}/${numbering}`).toBeGreaterThan(1);
        for (const p of r.posts) expect(p.length, `${platform}/${numbering}: ${p.text}`).toBeLessThanOrEqual(r.max);
      }
    }
  });

  it("splits at sentence ends and numbers posts", () => {
    const r = splitThread(long, { platform: "x", numbering: "slash", paragraphs: true });
    const n = r.posts.length;
    r.posts.forEach((p, i) => {
      expect(p.text.endsWith(` ${i + 1}/${n}`)).toBe(true);
      expect(p.text.replace(/ \d+\/\d+$/, "")).toMatch(/\.$/);
    });
    // Nothing is lost.
    expect(r.posts.map((p) => p.text.replace(/ \d+\/\d+$/, "")).join(" ")).toBe(long);
  });

  it("starts a new post at each paragraph when asked", () => {
    const r = splitThread("One.\n\nTwo.\n\nThree.", { platform: "x", numbering: "none", paragraphs: true });
    expect(r.posts.map((p) => p.text)).toEqual(["One.", "Two.", "Three."]);
    expect(splitThread("One.\n\nTwo.", { platform: "x", numbering: "none", paragraphs: false }).posts.length).toBe(1);
  });

  it("cuts a word longer than a post, and honours a custom limit", () => {
    const r = splitThread("x".repeat(70), { platform: "threads", numbering: "none", paragraphs: true, limit: 30 });
    expect(r.posts.map((p) => p.length)).toEqual([30, 30, 10]);
  });

  it("counts a link as 23 on X", () => {
    const r = splitThread(`Read this https://example.com/${"a".repeat(300)}`, { platform: "x", numbering: "none", paragraphs: true });
    expect(r.posts).toHaveLength(1);
    expect(r.posts[0].length).toBe(10 + 23);
  });

  it("returns nothing for empty text", () => {
    expect(splitThread("   ", { platform: "x", numbering: "slash", paragraphs: true }).posts).toEqual([]);
  });
});

/* ------------------------------------- presets ------------------------------------- */

describe("image presets and geometry", () => {
  it("presets have unique ids and zones inside or touching the image", () => {
    expect(new Set(PRESETS.map((p) => p.id)).size).toBe(PRESETS.length);
    for (const p of PRESETS)
      for (const z of p.zones) {
        if (z.shape === "circle") continue;
        expect(z.x >= 0 && z.y >= 0 && z.x + z.w <= p.w && z.y + z.h <= p.h, `${p.id}: ${z.label}`).toBe(true);
      }
  });

  it("YouTube's safe area is the documented 1546 × 423 centre", () => {
    const yt = PRESETS.find((p) => p.id === "youtube-banner")!;
    const safe = yt.zones.find((z) => z.label.startsWith("Safe"))!;
    expect(safe).toMatchObject({ w: 1546, h: 423 });
    expect(safe.x * 2 + safe.w).toBe(2560);
    expect(Math.abs(safe.y * 2 + safe.h - 1440)).toBeLessThanOrEqual(1);
  });

  it("text stays inside the smallest keep zone and clear of covered bands", () => {
    const story = PRESETS.find((p) => p.id === "instagram-story")!;
    const b = textBox(story);
    expect(b.y).toBeGreaterThanOrEqual(250);
    expect(b.y + b.h).toBeLessThanOrEqual(1580);
    const yt = textBox(PRESETS.find((p) => p.id === "youtube-banner")!);
    expect(yt.x).toBeGreaterThanOrEqual(507);
    expect(yt.x + yt.w).toBeLessThanOrEqual(507 + 1546);
    const plain: Preset = { id: "t", platform: "t", label: "t", w: 1000, h: 500, zones: [] };
    expect(textBox(plain)).toEqual({ x: 35, y: 35, w: 930, h: 430 });
  });

  it("cover crops to the target's shape, honouring focus and zoom", () => {
    expect(coverSource(2000, 1000, 500, 500)).toEqual({ x: 500, y: 0, w: 1000, h: 1000 });
    expect(coverSource(2000, 1000, 500, 500, 0, 50)).toMatchObject({ x: 0 });
    expect(coverSource(2000, 1000, 500, 500, 100, 50)).toMatchObject({ x: 1000 });
    expect(coverSource(1000, 1000, 500, 500, 50, 50, 2)).toEqual({ x: 250, y: 250, w: 500, h: 500 });
  });

  it("contain fits the whole image, centred", () => {
    expect(containTarget(2000, 1000, 1000, 1000)).toEqual({ x: 0, y: 250, w: 1000, h: 500 });
  });

  it("wraps text by measured width and keeps manual line breaks", () => {
    const measure = (s: string) => s.length * 10;
    expect(wrapText("one two three four", 90, measure)).toEqual(["one two", "three", "four"]);
    expect(wrapText("a\n\nb", 100, measure)).toEqual(["a", "", "b"]);
    expect(wrapText("supercalifragilistic", 50, measure)).toEqual(["supercalifragilistic"]);
  });

  it("contrast follows WCAG", () => {
    expect(contrast("#000000", "#ffffff")).toBeCloseTo(21, 0);
    expect(contrast("#777777", "#ffffff")).toBeCloseTo(4.48, 1);
  });
});
