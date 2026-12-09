import Link from "next/link";
import { GROUPS, TOOL_COUNT, byGroup } from "@/lib/catalog";

const COLUMNS = GROUPS.filter((g) => g.href).map((g) => ({
  title: g.title,
  href: g.href as string,
  tools: byGroup(g.id).slice(0, 5),
}));

export default function Footer() {
  return (
    <footer className="site-footer">
      <div className="wrap pt-16 pb-10">
        <div className="grid grid-cols-2 md:grid-cols-6 gap-x-6 gap-y-10">
          <div className="col-span-2">
            <Link href="/" className="inline-flex items-center gap-2.5 min-h-[44px]">
              <span className="logo-mark" aria-hidden="true">
                b
              </span>
              <span translate="no" className="font-display text-[19px] tracking-[-0.02em]">Baby Got Tools</span>
            </Link>
            <p className="mt-3 max-w-xs text-body-md text-on-surface-variant">
              {TOOL_COUNT} free tools that run in your browser. Your files stay on your device, and nobody asks you
              to sign up.
            </p>
          </div>

          {COLUMNS.map((col) => (
            <div key={col.href}>
              <h2 className="text-label-md font-medium text-on-surface mb-3">
                <Link href={col.href} className="link-draw">
                  {col.title}
                </Link>
              </h2>
              <ul className="space-y-0.5">
                {col.tools.map((t) => (
                  <li key={t.slug}>
                    <Link href={`/tools/${t.slug}`} className="ft-link inline-flex min-h-[32px] items-center">
                      {t.title}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>

        <div className="mt-14 pt-6 border-t border-line flex flex-col sm:flex-row gap-4 sm:items-center justify-between text-body-sm text-on-surface-variant">
          <p>© {new Date().getFullYear()} Baby Got Tools</p>
          <nav className="flex flex-wrap gap-x-5" aria-label="Site">
            <Link href="/about" className="ft-link inline-flex min-h-[44px] items-center">
              About
            </Link>
            <Link href="/contact" className="ft-link inline-flex min-h-[44px] items-center">
              Contact
            </Link>
            <Link href="/privacy" className="ft-link inline-flex min-h-[44px] items-center">
              Privacy
            </Link>
            <Link href="/terms" className="ft-link inline-flex min-h-[44px] items-center">
              Terms
            </Link>
          </nav>
        </div>
      </div>
    </footer>
  );
}
