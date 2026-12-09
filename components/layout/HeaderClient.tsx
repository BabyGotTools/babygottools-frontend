"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import Icon from "@/components/common/Icon";
import ThemeToggle from "@/components/common/ThemeToggle";
import ToolSearch from "@/components/search/ToolSearch";
import { GROUPS, type CatalogEntry } from "@/lib/catalogGroups";

const NAV = GROUPS.filter((g) => g.href) as { label: string; href: string; id: string }[];

export function Logo() {
  return (
    <Link href="/" className="flex items-center gap-2.5 min-h-[44px] shrink-0" aria-label="Baby Got Tools, home">
      <span className="logo-mark" aria-hidden="true">
        b
      </span>
      <span translate="no" className="font-display text-[19px] tracking-[-0.02em] text-on-surface max-[359px]:sr-only">Baby Got Tools</span>
    </Link>
  );
}

export default function HeaderClient({ tools, popular }: { tools: CatalogEntry[]; popular: CatalogEntry[] }) {
  const pathname = usePathname();
  const dialogRef = useRef<HTMLDialogElement | null>(null);
  const searchInput = useRef<HTMLInputElement | null>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const [searchKey, setSearchKey] = useState(0);
  const [isMac, setIsMac] = useState(true);

  useEffect(() => {
    setIsMac(/Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent));
  }, []);

  const openSearch = useCallback(() => {
    setMenuOpen(false);
    setSearchKey((k) => k + 1); // fresh, empty field each time
    dialogRef.current?.showModal();
    requestAnimationFrame(() => searchInput.current?.focus());
  }, []);
  const closeSearch = useCallback(() => dialogRef.current?.close(), []);

  /* ⌘K / Ctrl+K anywhere, and "/" when not typing, open search */
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const typing = e.target instanceof HTMLElement && e.target.closest("input, textarea, select, [contenteditable]");
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        openSearch();
      } else if (e.key === "/" && !typing) {
        e.preventDefault();
        openSearch();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [openSearch]);

  /* Close the menu on navigation; lock scroll while it is open */
  useEffect(() => setMenuOpen(false), [pathname]);
  useEffect(() => {
    document.body.style.overflow = menuOpen ? "hidden" : "";
    return () => {
      document.body.style.overflow = "";
    };
  }, [menuOpen]);

  const isActive = (href: string) => pathname === href || (href === "/tools/pdf" && pathname.startsWith("/tools/pdf"));

  return (
    <>
      <header className="site-header fixed top-0 left-0 w-full z-50">
        <div className="wrap h-16 flex items-center gap-4">
          <Logo />

          <nav className="hidden lg:flex items-center ml-6" aria-label="Tool categories">
            {NAV.map((g) => (
              <Link
                key={g.href}
                href={g.href}
                className="nav-link"
                aria-current={isActive(g.href) ? "page" : undefined}
              >
                {g.label}
              </Link>
            ))}
          </nav>

          <div className="ml-auto flex items-center gap-1">
            <button type="button" className="search-trigger hidden md:flex" onClick={openSearch}>
              <Icon name="search" size={18} />
              <span>Search {tools.length} tools</span>
              <span className="kbd ml-auto">{isMac ? "⌘K" : "Ctrl K"}</span>
            </button>
            <button type="button" className="icon-btn md:hidden" aria-label="Search tools" onClick={openSearch}>
              <Icon name="search" size={22} />
            </button>
            <ThemeToggle />
            <button
              type="button"
              className="icon-btn lg:hidden"
              aria-label={menuOpen ? "Close menu" : "Open menu"}
              aria-expanded={menuOpen}
              aria-controls="mobile-menu"
              onClick={() => setMenuOpen((o) => !o)}
            >
              <Icon name={menuOpen ? "close" : "menu"} size={22} />
            </button>
          </div>
        </div>
      </header>

      {/* Full-screen menu (phones and tablets) */}
      {menuOpen && (
        <div id="mobile-menu" className="fixed inset-0 top-16 z-40 bg-surface lg:hidden overflow-y-auto overscroll-contain">
          <nav className="wrap py-6 flex flex-col" aria-label="Mobile">
            {NAV.map((g) => (
              <Link
                key={g.href}
                href={g.href}
                className="flex items-center justify-between min-h-[56px] border-b border-line font-display text-[26px] tracking-[-0.02em]"
              >
                {g.label}
                <Icon name="arrow_forward" size={22} className="text-tx-faint" />
              </Link>
            ))}
            <div className="flex flex-wrap gap-x-6 gap-y-2 pt-6 text-on-surface-variant">
              <Link href="/about" className="min-h-[44px] inline-flex items-center">
                About
              </Link>
              <Link href="/contact" className="min-h-[44px] inline-flex items-center">
                Contact
              </Link>
              <Link href="/privacy" className="min-h-[44px] inline-flex items-center">
                Privacy
              </Link>
            </div>
          </nav>
        </div>
      )}

      {/* Search dialog (⌘K) */}
      <dialog
        ref={dialogRef}
        aria-label="Search tools"
        className="search-dialog"
        onClick={(e) => {
          if (e.target === dialogRef.current) closeSearch();
        }}
      >
        <div className="p-3 sm:p-4">
          <ToolSearch
            key={searchKey}
            tools={tools}
            variant="dialog"
            inputRef={searchInput}
            suggestions={popular}
            onPick={closeSearch}
            placeholder={`Search ${tools.length} tools…`}
          />
          <div className="hidden sm:flex items-center gap-4 px-3 pt-3 mt-2 border-t border-line text-label-sm text-tx-faint">
            <span>
              <span className="kbd">↑</span> <span className="kbd">↓</span> to move
            </span>
            <span>
              <span className="kbd">Enter</span> to open
            </span>
            <span>
              <span className="kbd">Esc</span> to close
            </span>
          </div>
        </div>
      </dialog>
    </>
  );
}
