import { describe, expect, it } from "vitest";
import { devTools } from "@/data/devTools";
import { textTools } from "@/data/textTools";
import { imageTools } from "@/data/imageTools";
import { utilityTools } from "@/data/utilityTools";
import { PDF_TOOLS } from "@/data/pdfTools";
import { resolveRelated } from "@/data/related";

const tools = [...devTools, ...textTools, ...imageTools, ...utilityTools];
const sources = [...tools, ...PDF_TOOLS];
const known = new Set(sources.map((t) => t.slug));

describe("related tools", () => {
  it("every kit tool shows each related tool it names (up to 4), whichever hub that tool is on", () => {
    const missing: string[] = [];
    for (const t of tools) {
      if (!t.relatedSlugs) continue;
      const want = t.relatedSlugs.filter((s) => known.has(s) && s !== t.slug).slice(0, 4);
      const got = resolveRelated(t, sources).map((r) => r.slug);
      if (got.join() !== want.join()) missing.push(`${t.slug}: ${want.filter((s) => !got.includes(s)).join(", ")}`);
    }
    expect(missing).toEqual([]);
  });

  it("names only tools that exist", () => {
    const unknown = tools.flatMap((t) => (t.relatedSlugs ?? []).filter((s) => !known.has(s)).map((s) => `${t.slug} → ${s}`));
    expect(unknown).toEqual([]);
    const repeated = tools.filter((t) => t.relatedSlugs && new Set(t.relatedSlugs).size !== t.relatedSlugs.length).map((t) => t.slug);
    expect(repeated).toEqual([]);
  });

  it("PDF tools link only to tools that exist", () => {
    const hubs = new Set(["pdf", "image-tools", "developer-tools", "text-tools", "utility-tools"]);
    const broken = PDF_TOOLS.flatMap((t) => t.related.filter((r) => !known.has(r.slug) && !hubs.has(r.slug)).map((r) => `${t.slug} → ${r.slug}`));
    expect(broken).toEqual([]);
  });

  it("leaves hand-built tools' related lists as they are", () => {
    const hand = tools.find((t) => !t.relatedSlugs && t.related.length)!;
    expect(resolveRelated(hand, sources)).toBe(hand.related);
  });
});
