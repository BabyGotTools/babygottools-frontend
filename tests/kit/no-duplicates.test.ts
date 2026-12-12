import { describe, expect, it } from "vitest";
import { devTools } from "@/data/devTools";
import { textTools } from "@/data/textTools";
import { imageTools } from "@/data/imageTools";
import { utilityTools } from "@/data/utilityTools";
import { PDF_TOOLS } from "@/data/pdfTools";

/** Every tool on the site, from every registry. */
const all = [...devTools, ...textTools, ...imageTools, ...utilityTools, ...PDF_TOOLS] as { slug: string; title: string; alias?: string }[];
const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
const dupes = (keys: string[]) => [...new Set(keys.filter((k, i) => keys.indexOf(k) !== i))];

describe("no tool exists twice", () => {
  it("has unique slugs across every registry", () => {
    expect(dupes(all.map((t) => t.slug))).toEqual([]);
  });
  it("has unique titles across every registry", () => {
    expect(dupes(all.map((t) => norm(t.title)))).toEqual([]);
  });
});
