/**
 * One catalogue of every live tool, merged from the five registries.
 *
 * Import this from server components only: the registries carry FAQs and
 * long copy. Client components receive the slim `CatalogEntry` projection
 * (about 8 KB for the whole site) as props.
 */
import { devTools } from "@/data/devTools";
import { textTools } from "@/data/textTools";
import { imageTools } from "@/data/imageTools";
import { utilityTools } from "@/data/utilityTools";
import { PDF_TOOLS } from "@/data/pdfTools";

import { GROUPS, type CatalogEntry, type GroupId } from "./catalogGroups";

export { GROUPS };
export type { CatalogEntry, GroupId };

const clean = (s: string) => s.replace(/\s+/g, " ").trim();

function entries(): CatalogEntry[] {
  const out: CatalogEntry[] = [];
  const seen = new Set<string>();
  const push = (e: CatalogEntry) => {
    if (seen.has(e.slug)) return;
    seen.add(e.slug);
    out.push(e);
  };

  for (const t of PDF_TOOLS)
    push({ slug: t.slug, title: t.title, desc: clean(t.desc), icon: t.icon, group: "pdf", keywords: t.tags.join(" ") });
  for (const t of imageTools)
    push({ slug: t.slug, title: t.title, desc: clean(t.desc), icon: t.icon, group: "image", keywords: t.tags.join(" ") });
  for (const t of textTools)
    push({ slug: t.slug, title: t.title, desc: clean(t.desc), icon: t.icon, group: "text", keywords: t.tags.join(" ") });
  for (const t of devTools)
    push({ slug: t.slug, title: t.title, desc: clean(t.desc), icon: t.icon, group: "dev", keywords: t.tags.join(" ") });
  for (const t of utilityTools)
    push({ slug: t.slug, title: t.title, desc: clean(t.desc), icon: t.icon, group: "everyday", keywords: t.tags.join(" ") });

  return out;
}

export const CATALOG: CatalogEntry[] = entries();
export const TOOL_COUNT = CATALOG.length;

/** The tools people open most, in the order the homepage shows them. */
const POPULAR_SLUGS = [
  "merge-pdf",
  "image-compressor",
  "compress-pdf",
  "word-counter",
  "json-formatter",
  "qr-code-generator",
  "password-generator",
  "online-clipboard",
];

export const POPULAR: CatalogEntry[] = POPULAR_SLUGS.map((s) => CATALOG.find((t) => t.slug === s)).filter(
  (t): t is CatalogEntry => Boolean(t)
);

export function byGroup(id: GroupId): CatalogEntry[] {
  return CATALOG.filter((t) => t.group === id);
}
