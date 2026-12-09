import type { CatalogEntry } from "@/lib/catalogGroups";

/**
 * Rank tools for a query. Every word must appear somewhere; title hits beat
 * description and keyword hits, and a title that starts with the query wins.
 */
export function searchCatalog(tools: CatalogEntry[], query: string, limit = 8): CatalogEntry[] {
  const q = query.toLowerCase().trim();
  if (!q) return [];
  const words = q.split(/\s+/);

  const scored: { t: CatalogEntry; score: number }[] = [];
  for (const t of tools) {
    const title = t.title.toLowerCase();
    const hay = `${title} ${t.desc.toLowerCase()} ${t.keywords.toLowerCase()} ${t.group}`;
    if (!words.every((w) => hay.includes(w))) continue;

    let score = 0;
    if (title === q) score += 100;
    if (title.startsWith(q)) score += 50;
    for (const w of words) {
      if (title.split(/[\s/&-]+/).some((part) => part.startsWith(w))) score += 12;
      else if (title.includes(w)) score += 6;
      else score += 1;
    }
    scored.push({ t, score });
  }

  return scored
    .sort((a, b) => b.score - a.score || a.t.title.length - b.t.title.length)
    .slice(0, limit)
    .map((s) => s.t);
}
