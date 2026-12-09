import Link from "next/link";
import Icon from "@/components/common/Icon";
import type { CatalogEntry, CatalogGroup } from "@/lib/catalogGroups";

const VISIBLE = 10;

/** One category: its name and purpose on the left, every tool on the right. */
export default function ToolCategorySection({ group, tools }: { group: CatalogGroup; tools: CatalogEntry[] }) {
  const first = tools.slice(0, VISIBLE);
  const rest = tools.slice(VISIBLE);

  const row = (t: CatalogEntry) => (
    <li key={t.slug}>
      <Link href={`/tools/${t.slug}`} className="tool-link">
        <Icon name={t.icon} size={18} className="text-tx-faint translate-y-[3px] shrink-0" />
        <span className="min-w-0">
          <span className="tl-title">{t.title}</span>
          <span className="tl-desc mt-0.5 line-clamp-2">{t.desc}</span>
        </span>
      </Link>
    </li>
  );

  return (
    <div id={group.id} className="grid grid-cols-1 lg:grid-cols-[minmax(0,4fr)_minmax(0,8fr)] gap-x-12 gap-y-5 pt-14 border-b border-line pb-14 last:border-b-0">
      <div className="lg:sticky lg:top-24 self-start">
        <h3 className="font-headline-md text-headline-md">{group.title}</h3>
        <p className="mt-2 max-w-sm text-body-md text-on-surface-variant">
          <span className="text-on-surface tabular-nums">{tools.length} tools.</span> {group.blurb}
        </p>
        {group.href && (
          <Link href={group.href} className="mt-4 inline-flex items-center gap-1 min-h-[44px] font-medium link-draw">
            {group.hubLabel}
            <Icon name="arrow_forward" size={17} />
          </Link>
        )}
      </div>

      <div>
        <ul className="grid sm:grid-cols-2 gap-x-8">{first.map(row)}</ul>
        {rest.length > 0 && (
          <details className="group/more">
            <summary className="list-none [&::-webkit-details-marker]:hidden mt-4 btn btn-line cursor-pointer w-fit">
              <span className="group-open/more:hidden">Show {rest.length} more</span>
              <span className="hidden group-open/more:inline">Show fewer</span>
              <Icon name="expand_more" size={18} className="transition-transform group-open/more:rotate-180" />
            </summary>
            <ul className="grid sm:grid-cols-2 gap-x-8 mt-4">{rest.map(row)}</ul>
          </details>
        )}
      </div>
    </div>
  );
}
