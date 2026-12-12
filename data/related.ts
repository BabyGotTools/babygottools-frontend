/** Resolve a kit tool's related slugs against every registry, so links across hubs aren't lost. */
import type { DevTool, RelatedTool } from "./devToolTypes";
import type { RelatedSource } from "./kit/defineKitTool";

export function resolveRelated(tool: DevTool, sources: RelatedSource[]): RelatedTool[] {
  if (!tool.relatedSlugs?.length) return tool.related;
  const index = new Map(sources.map((s) => [s.slug, s]));
  return tool.relatedSlugs
    .filter((slug) => slug !== tool.slug)
    .map((slug) => index.get(slug))
    .filter((t): t is RelatedSource => Boolean(t))
    .slice(0, 4)
    .map((t) => ({ slug: t.slug, title: t.title, subtitle: t.desc, icon: t.icon, iconTone: "primary" }));
}
