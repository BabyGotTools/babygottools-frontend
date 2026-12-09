"use client";

import Link from "next/link";
import ToolSearch from "@/components/search/ToolSearch";
import type { CatalogEntry } from "@/lib/catalogGroups";
import HeroDemo from "./HeroDemo";

const QUICK = [
  { label: "Merge PDF", slug: "merge-pdf" },
  { label: "Compress an image", slug: "image-compressor" },
  { label: "Count words", slug: "word-counter" },
  { label: "Make a QR code", slug: "qr-code-generator" },
];

export default function HeroSection({ tools, count }: { tools: CatalogEntry[]; count: number }) {
  return (
    <section className="wrap grid grid-cols-1 lg:grid-cols-[1.05fr_1fr] gap-12 lg:gap-16 items-center pt-14 pb-20 lg:min-h-[calc(100svh-64px)] lg:py-16">
      <div data-enter>
        <p className="text-body-md text-on-surface-variant">
          {count} free tools · <span className="text-on-surface">nothing uploaded</span>
        </p>
        <h1 className="mt-5 font-display-hero text-display-hero max-w-[13ch]">
          PDF, image and text tools that keep your files on your device.
        </h1>
        <p className="mt-6 max-w-[34rem] text-body-lg text-on-surface-variant">
          Merge a lease, shrink a photo for email, count the words in an essay. Every tool runs inside this
          browser tab, so there is nothing to install and no account to make.
        </p>
        <div className="mt-8 max-w-[34rem]">
          <ToolSearch tools={tools} variant="hero" label="Find a tool" placeholder={`Search ${count} tools, e.g. split pdf…`} />
        </div>
        <div className="mt-4 flex flex-wrap gap-2" aria-label="Popular tasks">
          {QUICK.map((q) => (
            <Link key={q.slug} href={`/tools/${q.slug}`} className="chip">
              {q.label}
            </Link>
          ))}
        </div>
      </div>

      <div data-enter>
        <HeroDemo />
      </div>
    </section>
  );
}
