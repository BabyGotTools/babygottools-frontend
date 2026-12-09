import Link from "next/link";
import Icon from "@/components/common/Icon";
import type { ToolCapability, ToolFaq } from "@/data/devToolTypes";

export interface EngineCapabilitiesData {
  /** Kept for API compatibility; no longer rendered. */
  eyebrow?: string;
  heading: string;
  items: ToolCapability[];
}

export interface RelatedToolsData {
  heading: string;
  items: { slug: string; title: string; subtitle: string; icon: string; iconTone: string }[];
}

export interface ToolFaqGridData {
  heading: string;
  faqs: ToolFaq[];
}

/** What the tool handles: an even grid of plain cards. */
export function EngineCapabilities({ heading, items }: EngineCapabilitiesData) {
  if (items.length === 0) return null;
  return (
    <section className="pt-20" aria-label={heading}>
      <h2 className="font-headline-lg text-headline-lg mb-6">{heading}</h2>
      <ul className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        {items.map((cap) => (
          <li key={cap.title} className="rounded-[18px] bg-surface-container-lowest p-5 shadow-sm flex flex-col">
            <span className="tile-ic">
              <Icon name={cap.icon} size={21} />
            </span>
            <h3 className="mt-4 text-headline-sm font-medium">{cap.title}</h3>
            <p className="mt-1.5 text-body-sm text-on-surface-variant">{cap.desc}</p>
            <p className="mt-auto pt-4 flex items-center justify-between gap-2 text-label-sm text-tx-faint">
              <span>{cap.metaLabel}</span>
              <span className="text-on-surface font-mono">{cap.metaValue}</span>
            </p>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** Related tools: the same tile used on the homepage. */
export function RelatedToolsRow({ heading, items }: RelatedToolsData) {
  if (items.length === 0) return null;
  return (
    <section className="pt-20" aria-label={heading}>
      <div className="flex items-end justify-between gap-4 mb-6">
        <h2 className="font-headline-lg text-headline-lg">{heading}</h2>
        <Link href="/#all-tools" className="link-draw hidden sm:inline-flex items-center gap-1 min-h-[44px] font-medium">
          All tools
          <Icon name="arrow_forward" size={17} />
        </Link>
      </div>
      <ul className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        {items.map((item) => (
          <li key={item.slug}>
            <Link href={`/tools/${item.slug}`} className="tile !flex-row !items-center !gap-3 !p-4">
              <span className="tile-ic shrink-0">
                <Icon name={item.icon} size={21} />
              </span>
              <span className="min-w-0">
                <span className="block font-medium truncate">{item.title}</span>
                <span className="block text-body-sm text-on-surface-variant truncate">{item.subtitle}</span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** Questions and answers, as native disclosure rows (keyboard friendly, indexable). */
export function ToolFaqGrid({ heading, faqs }: ToolFaqGridData) {
  if (faqs.length === 0) return null;
  return (
    <section className="pt-20 grid grid-cols-1 lg:grid-cols-[minmax(0,4fr)_minmax(0,8fr)] gap-x-12 gap-y-6" aria-label={heading}>
      <h2 className="font-headline-lg text-headline-lg max-w-[14ch]">{heading}</h2>
      <div className="border-t border-line">
        {faqs.map((item) => (
          <details key={item.q} className="group border-b border-line">
            <summary className="list-none [&::-webkit-details-marker]:hidden flex items-start justify-between gap-6 py-5 cursor-pointer min-h-[44px]">
              <h3 className="text-headline-sm font-medium">{item.q}</h3>
              <Icon
                name="add"
                size={20}
                className="mt-0.5 shrink-0 text-tx-faint transition-transform duration-200 group-open:rotate-45"
              />
            </summary>
            <p className="pb-6 -mt-1 pr-10 text-body-md text-on-surface-variant max-w-prose">{item.a}</p>
          </details>
        ))}
      </div>
    </section>
  );
}
