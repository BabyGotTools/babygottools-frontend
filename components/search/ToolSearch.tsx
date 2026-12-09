"use client";

import { useId, useMemo, useState, type KeyboardEvent, type RefObject } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import Icon from "@/components/common/Icon";
import { groupLabel, type CatalogEntry } from "@/lib/catalogGroups";
import { searchCatalog } from "./searchCatalog";

interface ToolSearchProps {
  tools: CatalogEntry[];
  /** "hero": results float under the field. "dialog": results sit in the panel. */
  variant: "hero" | "dialog";
  placeholder?: string;
  inputRef?: RefObject<HTMLInputElement | null>;
  autoFocus?: boolean;
  /** Called after a result is chosen (closes the dialog). */
  onPick?: () => void;
  /** Visible label above the field. */
  label?: string;
  /** Shown in the dialog before anything is typed. */
  suggestions?: CatalogEntry[];
}

/** Search field with a keyboard-driven result list (combobox pattern). */
export default function ToolSearch({
  tools,
  variant,
  placeholder = "Search tools, e.g. merge pdf…",
  inputRef,
  autoFocus,
  onPick,
  suggestions = [],
  label,
}: ToolSearchProps) {
  const router = useRouter();
  const listId = useId();
  const inputId = useId();
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  const [open, setOpen] = useState(false);

  const results = useMemo(() => searchCatalog(tools, query, variant === "hero" ? 6 : 9), [tools, query, variant]);
  const typed = query.trim().length > 0;
  const list = typed ? results : variant === "dialog" ? suggestions : [];
  const showList = variant === "dialog" || (open && typed);

  const go = (tool: CatalogEntry) => {
    onPick?.();
    setOpen(false);
    router.push(`/tools/${tool.slug}`);
  };

  const onKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setOpen(true);
      setActive((i) => Math.min(i + 1, Math.max(list.length - 1, 0)));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActive((i) => Math.max(i - 1, 0));
    } else if (e.key === "Enter" && list[active]) {
      e.preventDefault();
      go(list[active]);
    } else if (e.key === "Escape" && variant === "hero") {
      setOpen(false);
    }
  };

  return (
    <div className="relative">
      {label && (
        <label htmlFor={inputId} className="block mb-2 text-label-md font-medium text-on-surface">
          {label}
        </label>
      )}
      <div className="search-box">
        <Icon name="search" size={22} className="text-tx-faint shrink-0" />
        <input
          ref={inputRef}
          id={inputId}
          type="search"
          role="combobox"
          aria-label="Search tools"
          aria-expanded={showList && list.length > 0}
          aria-controls={listId}
          aria-activedescendant={list[active] ? `${listId}-${list[active].slug}` : undefined}
          aria-autocomplete="list"
          autoComplete="off"
          spellCheck={false}
          autoFocus={autoFocus}
          placeholder={placeholder}
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setActive(0);
            setOpen(true);
          }}
          onFocus={() => setOpen(true)}
          onBlur={() => setTimeout(() => setOpen(false), 120)}
          onKeyDown={onKeyDown}
        />
        {query && (
          <button
            type="button"
            className="icon-btn !w-9 !h-9"
            aria-label="Clear search"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => {
              setQuery("");
              inputRef?.current?.focus();
            }}
          >
            <Icon name="close" size={18} />
          </button>
        )}
      </div>

      {showList && (
        <div
          className={
            variant === "hero"
              ? "absolute left-0 right-0 top-[calc(100%+8px)] z-30 rounded-2xl bg-surface-container-lowest p-2 shadow-2xl"
              : "mt-3"
          }
        >
          {variant === "dialog" && !typed && list.length > 0 && (
            <p className="px-3 pb-1 pt-2 text-label-sm text-tx-faint">Most used</p>
          )}
          <ul id={listId} role="listbox" aria-label="Matching tools">
            {list.map((tool, i) => (
              <li key={tool.slug} role="presentation">
                <Link
                  id={`${listId}-${tool.slug}`}
                  role="option"
                  aria-selected={i === active}
                  href={`/tools/${tool.slug}`}
                  className="result-row"
                  onMouseEnter={() => setActive(i)}
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => {
                    onPick?.();
                    setOpen(false);
                  }}
                >
                  <span className="tile-ic !w-9 !h-9 shrink-0">
                    <Icon name={tool.icon} size={19} />
                  </span>
                  <span className="min-w-0">
                    <span className="block font-medium truncate">{tool.title}</span>
                    <span className="block text-body-sm text-on-surface-variant truncate">{tool.desc}</span>
                  </span>
                  <span className="result-go flex items-center gap-2 text-label-sm text-tx-faint shrink-0">
                    <span className="hidden sm:inline">{groupLabel(tool.group)}</span>
                    <Icon name="arrow_forward" size={16} />
                  </span>
                </Link>
              </li>
            ))}
          </ul>
          {typed && list.length === 0 && (
            <p className="px-3 py-6 text-center text-body-md text-on-surface-variant" role="status">
              Nothing called “{query.trim()}” yet. Try a shorter word, like “pdf”, “image” or “json”.
            </p>
          )}
        </div>
      )}
    </div>
  );
}
