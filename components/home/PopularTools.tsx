import Link from "next/link";
import Icon from "@/components/common/Icon";
import { groupLabel, type CatalogEntry } from "@/lib/catalogGroups";

/** The eight tools people open most, as one even grid of tiles. */
export default function PopularTools({ tools }: { tools: CatalogEntry[] }) {
  return (
    <section className="wrap pt-8" aria-labelledby="popular-h">
      <h2 id="popular-h" className="font-headline-xl text-headline-xl mb-8">
        Most-used tools
      </h2>
      <ul className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-3">
        {tools.map((t) => (
          <li key={t.slug}>
            <Link href={`/tools/${t.slug}`} className="tile">
              <span className="tile-ic">
                <Icon name={t.icon} size={22} />
              </span>
              <Icon name="arrow_outward" size={20} className="tile-go" />
              <span>
                <span className="block text-headline-sm font-medium">{t.title}</span>
                <span className="mt-1 hidden sm:block text-body-sm text-on-surface-variant line-clamp-2">{t.desc}</span>
              </span>
              <span className="mt-auto text-label-sm text-tx-faint">{groupLabel(t.group)}</span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
