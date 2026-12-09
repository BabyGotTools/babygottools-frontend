import type { ReactNode } from "react";
import type { DevTool } from "@/data/devToolTypes";
import Icon from "@/components/common/Icon";
import Breadcrumbs from "./Breadcrumbs";
import HeroMetricsCluster from "./HeroMetricsCluster";
import { EngineCapabilities, RelatedToolsRow, ToolFaqGrid } from "./ToolSections";
import { devToolSchemas, toolCategoryTrail, JsonLdScript } from "@/lib/jsonld";

export interface ToolPageShellProps {
  tool: DevTool;
  /** Client-rendered control ribbon rendered under the title. */
  ribbon?: ReactNode;
  /** Workspace area rendered between the title and the sections. */
  children?: ReactNode;
}

/** "Image Compressor — WebP & AVIF" → "Image Compressor" */
function shortName(tool: DevTool): string {
  const base = tool.alias ?? tool.title;
  return base
    .replace(/\s*[–—].*$/, "")
    .replace(/\s*[&/].*$/, "")
    .trim();
}

function categoryCrumb(tool: DevTool): { label: string; href: string } {
  const [trail] = toolCategoryTrail(tool);
  return { label: trail.name, href: trail.url ?? "/" };
}

/** Frame shared by every non-PDF tool page. */
export default function ToolPageShell({ tool, ribbon, children }: ToolPageShellProps) {
  const title = tool.alias ?? tool.title;
  const short = shortName(tool);

  return (
    <div className="wrap pt-6">
      {devToolSchemas(tool).map((node, i) => (
        <JsonLdScript key={i} node={node} />
      ))}

      <Breadcrumbs current={title} category={categoryCrumb(tool)} />

      <header className="mt-6 grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_auto] gap-6 lg:items-end" data-enter>
        <div className="max-w-3xl">
          <div className="flex items-center gap-3">
            <span className="tile-ic !w-11 !h-11 !rounded-[14px]">
              <Icon name={tool.icon} size={24} />
            </span>
            <ul className="flex flex-wrap gap-1.5" aria-label="Highlights">
              {tool.heroChips.map((chip) => (
                <li
                  key={chip.label}
                  className="inline-flex items-center h-7 px-2.5 rounded-full bg-surface-container text-label-sm text-on-surface-variant"
                >
                  {chip.label}
                </li>
              ))}
            </ul>
          </div>
          <h1 className="mt-5 font-headline-xl text-headline-xl">{title}</h1>
          <p className="mt-3 text-body-lg text-on-surface-variant max-w-2xl">{tool.heroDesc}</p>
        </div>
        <HeroMetricsCluster metrics={tool.heroMetrics} />
      </header>

      {/* Control ribbon: provided statically or filled through a client portal */}
      <div className="mt-8">{ribbon ?? <div id="tool-ribbon-slot" className="ribbon-slot-anchor mb-4 empty:mb-0" />}</div>

      {children}

      <EngineCapabilities heading={`What ${short} handles`} items={tool.capabilities} />
      <RelatedToolsRow heading={tool.relatedHeading ?? "Tools people use next"} items={tool.related} />
      <ToolFaqGrid heading={tool.faqHeading ?? `Questions about ${short}`} faqs={tool.faqs} />
    </div>
  );
}
