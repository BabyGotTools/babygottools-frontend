/**
 * Compact definitions for tools built on the shared kit layer, expanded into
 * the full DevTool shape the shared ToolPageShell renders.
 *
 * A kit tool page shows: title, description, the workspace, related tools and
 * questions. It carries no filler "capabilities" cards or fake metrics.
 */
import type { DevTool, KitCategory, RelatedTool, ToolCategory, ToolFaq } from "../devToolTypes";

export interface KitToolDef {
  slug: string;
  title: string;
  /** One line for cards and search results. */
  desc: string;
  /** Two or three plain sentences under the page title. */
  heroDesc: string;
  /** Material Symbols name. */
  icon: string;
  tags: string[];
  /** Questions people actually ask about this tool. A privacy answer is added automatically. */
  faqs: ToolFaq[];
  /** Slugs of related tools (any registry). Unknown slugs are dropped. */
  related?: string[];
  popularity?: number;
  /** What the privacy answer calls the user's input ("Your text", "Your file"). */
  subject?: string;
  /** Overrides the registry-wide category (the developer hub filters by it). */
  category?: ToolCategory;
  /** Replaces the automatic "nothing is uploaded" answer, for tools that do send data (an HTTP client). */
  privacy?: string;
}

/** Anything that can be shown as a related tool. */
export interface RelatedSource {
  slug: string;
  title: string;
  desc: string;
  icon: string;
}

const privacyFaq = (subject: string): ToolFaq => ({
  q: "Is my input sent anywhere?",
  a: `No. ${subject} is processed by this page in your browser. Nothing is uploaded, stored or logged.`,
});

export function expandKitTools(
  defs: KitToolDef[],
  kit: KitCategory,
  category: ToolCategory,
  others: RelatedSource[] = []
): DevTool[] {
  const index = new Map<string, RelatedSource>();
  for (const t of others) index.set(t.slug, t);
  for (const d of defs) index.set(d.slug, d);

  return defs.map((d) => {
    const related: RelatedTool[] = (d.related ?? [])
      .map((slug) => index.get(slug))
      .filter((t): t is RelatedSource => Boolean(t))
      .slice(0, 4)
      .map((t) => ({ slug: t.slug, title: t.title, subtitle: t.desc, icon: t.icon, iconTone: "primary" }));

    return {
      slug: d.slug,
      title: d.title,
      desc: d.desc,
      heroDesc: d.heroDesc,
      icon: d.icon,
      accent: "primary",
      category: d.category ?? category,
      popularity: d.popularity ?? 50,
      tags: d.tags,
      badges: [],
      heroChips: [],
      heroMetrics: [],
      capabilities: [],
      related,
      relatedSlugs: d.related,
      relatedHeading: "Related tools",
      faqs: [...d.faqs, d.privacy ? { q: "Is my input sent anywhere?", a: d.privacy } : privacyFaq(d.subject ?? "Your text")],
      faqHeading: `Questions about ${d.title}`,
      kit,
    };
  });
}
