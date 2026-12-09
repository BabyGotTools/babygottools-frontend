import Link from "next/link";
import Icon from "@/components/common/Icon";

interface BreadcrumbsProps {
  current: string;
  /** Kept for API compatibility: every variant now renders the same trail. */
  variant?: "tool" | "hub" | "pdf";
  /** Middle crumb (label + href of the category page). */
  category?: { label: string; href: string };
}

/** Home / Category / Current */
export default function Breadcrumbs({ current, variant = "tool", category }: BreadcrumbsProps) {
  const middle =
    variant === "pdf"
      ? { label: "PDF tools", href: "/tools/pdf" }
      : variant === "hub"
        ? null
        : (category ?? { label: "Developer tools", href: "/developer-tools" });

  return (
    <nav aria-label="Breadcrumb">
      <ol className="flex items-center flex-wrap gap-1 text-body-sm text-on-surface-variant">
        <li className="inline-flex items-center gap-1">
          <Link href="/" className="link-draw inline-flex items-center min-h-[32px]">
            Home
          </Link>
          <Icon name="chevron_right" size={16} className="text-tx-faint" />
        </li>
        {middle && (
          <li className="inline-flex items-center gap-1">
            <Link href={middle.href} className="link-draw inline-flex items-center min-h-[32px]">
              {middle.label}
            </Link>
            <Icon name="chevron_right" size={16} className="text-tx-faint" />
          </li>
        )}
        <li className="text-on-surface truncate max-w-[60vw]" aria-current="page">
          {current}
        </li>
      </ol>
    </nav>
  );
}
