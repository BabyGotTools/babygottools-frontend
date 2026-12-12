"use client";

import { useMemo, useState } from "react";
import CopyButton from "@/components/tools/CopyButton";
import type { RefEntry } from "../engines";

const CARD = "rounded-[18px] bg-surface-container-lowest shadow-sm";
const INPUT =
  "w-full h-11 rounded-xl bg-surface-container-low px-3 text-body-md text-on-surface shadow-[inset_0_0_0_1px_var(--line)] focus:shadow-[inset_0_0_0_2px_var(--c-on-surface)] outline-none";
const CHIP = "h-9 px-3 rounded-full text-body-sm transition-colors";

interface Props {
  entries: RefEntry[];
  /** "status code", "header"… used in the search placeholder and counts. */
  noun: string;
  /** Show the title under the key (status codes); headers use the key as the title. */
  showTitle?: boolean;
  placeholder?: string;
}

/** Searchable, filterable reference list with a copy button per entry. */
export default function ReferenceList({ entries, noun, showTitle = true, placeholder }: Props) {
  const [query, setQuery] = useState("");
  const [group, setGroup] = useState<string>("All");
  const groups = useMemo(() => ["All", ...new Set(entries.map((e) => e.group))], [entries]);

  const shown = useMemo(() => {
    const q = query.trim().toLowerCase();
    return entries.filter(
      (e) => (group === "All" || e.group === group) && (!q || `${e.key} ${e.title} ${e.desc} ${e.example ?? ""}`.toLowerCase().includes(q))
    );
  }, [entries, query, group]);

  return (
    <div className={`${CARD} p-4 sm:p-5`}>
      <label className="block">
        <span className="sr-only">Search {noun}s</span>
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={placeholder ?? `Search ${entries.length} ${noun}s`}
          className={INPUT}
        />
      </label>
      <div className="mt-3 flex flex-wrap gap-2" role="group" aria-label="Filter">
        {groups.map((g) => (
          <button
            key={g}
            type="button"
            onClick={() => setGroup(g)}
            aria-pressed={group === g}
            className={`${CHIP} ${group === g ? "bg-on-surface text-surface" : "bg-surface-container hover:bg-surface-container-high text-on-surface"}`}
          >
            {g}
          </button>
        ))}
      </div>

      <p className="mt-4 text-label-md text-on-surface-variant" aria-live="polite">
        {shown.length === entries.length ? `${entries.length} ${noun}s` : `${shown.length} of ${entries.length} ${noun}s`}
      </p>

      <ul className="mt-2 divide-y divide-line">
        {shown.map((e) => (
          <li key={e.key} className="py-4 grid grid-cols-1 sm:grid-cols-[minmax(0,15rem)_minmax(0,1fr)] gap-x-6 gap-y-1.5">
            <div className="min-w-0">
              {e.example === e.key ? (
                <p className="text-body-md font-medium text-on-surface">{e.title}</p>
              ) : (
                <>
                  <p className="font-mono text-[15px] font-medium text-on-surface break-words">{e.key}</p>
                  {showTitle && e.title !== e.key && <p className="text-body-md font-medium text-on-surface">{e.title}</p>}
                </>
              )}
              <p className="text-label-sm text-tx-faint">{e.group}</p>
            </div>
            <div className="min-w-0">
              <p className="text-body-md text-on-surface-variant">{e.desc}</p>
              {e.example && (
                <div className="mt-2 flex items-start gap-2">
                  <code className="flex-1 min-w-0 rounded-lg bg-surface-container-low px-3 py-2 font-mono text-[13px] text-on-surface break-all">{e.example}</code>
                  <CopyButton value={e.example} className="icon-btn !w-9 !h-9 shrink-0" iconSize={15} iconOnly title={`Copy ${e.key} example`} />
                </div>
              )}
            </div>
          </li>
        ))}
      </ul>
      {!shown.length && <p className="py-8 text-center text-body-md text-tx-faint">Nothing matches “{query}”.</p>}
    </div>
  );
}
