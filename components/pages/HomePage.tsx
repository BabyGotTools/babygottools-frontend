import Link from "next/link";
import Icon from "@/components/common/Icon";
import HeroSection from "@/components/home/HeroSection";
import PopularTools from "@/components/home/PopularTools";
import ToolCategorySection from "@/components/home/ToolCategorySection";
import WhySection from "@/components/home/WhySection";
import { CATALOG, GROUPS, POPULAR, TOOL_COUNT, byGroup } from "@/lib/catalog";

export default function HomePage() {
  return (
    <>
      <HeroSection tools={CATALOG} count={TOOL_COUNT} />
      <PopularTools tools={POPULAR} />

      <section id="all-tools" className="wrap pt-24" aria-labelledby="all-tools-h">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-4">
          <h2 id="all-tools-h" className="font-headline-xl text-headline-xl max-w-[16ch]">
            All {TOOL_COUNT} tools, sorted by what you are working on
          </h2>
          <nav className="flex flex-wrap gap-2" aria-label="Jump to a category">
            {GROUPS.map((g) => (
              <a key={g.id} href={`#${g.id}`} className="chip">
                {g.label}
                <span className="ml-1.5 text-tx-faint">{byGroup(g.id).length}</span>
              </a>
            ))}
          </nav>
        </div>
        {GROUPS.map((g) => (
          <ToolCategorySection key={g.id} group={g} tools={byGroup(g.id)} />
        ))}
      </section>

      <WhySection />

      <section className="wrap pt-24" aria-labelledby="close-h">
        <div className="rounded-[28px] bg-inverse-surface text-inverse-on-surface px-6 py-14 sm:px-12 sm:py-16 flex flex-col lg:flex-row lg:items-end justify-between gap-8">
          <h2 id="close-h" className="font-headline-xl text-headline-xl max-w-[18ch]">
            Got a file to fix? Open the tool, drop it in, save the result.
          </h2>
          <div className="flex flex-wrap gap-3">
            <Link href="/tools/merge-pdf" className="btn btn-mint">
              Merge a PDF
              <Icon name="arrow_forward" size={18} />
            </Link>
            <Link
              href="/tools/image-compressor"
              className="btn text-inverse-on-surface shadow-[inset_0_0_0_1px_currentColor] hover:opacity-80"
            >
              Compress an image
            </Link>
          </div>
        </div>
      </section>
    </>
  );
}
