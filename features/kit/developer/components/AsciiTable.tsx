"use client";

import { useMemo, useState } from "react";
import CopyButton from "@/components/tools/CopyButton";
import { ASCII_TABLE } from "../engines";

const CARD = "rounded-[18px] bg-surface-container-lowest shadow-sm";
const INPUT =
  "w-full h-11 rounded-xl bg-surface-container-low px-3 text-body-md text-on-surface shadow-[inset_0_0_0_1px_var(--line)] focus:shadow-[inset_0_0_0_2px_var(--c-on-surface)] outline-none";

/** The 128 ASCII characters, searchable, with copy buttons. */
export default function AsciiTable() {
  const [query, setQuery] = useState("");
  const [controls, setControls] = useState(true);

  const rows = useMemo(() => {
    const q = query.trim();
    const ql = q.toLowerCase();
    return ASCII_TABLE.filter((r) => {
      if (!controls && r.control) return false;
      if (!q) return true;
      if (q.length === 1) return r.char === q || String(r.dec) === q;
      return [String(r.dec), r.hex.toLowerCase(), "0x" + r.hex.toLowerCase(), r.oct, r.bin, r.name.toLowerCase(), r.char.toLowerCase(), r.html, r.escape ?? ""].some((v) => v === ql || (ql.length > 2 && v.includes(ql)));
    });
  }, [query, controls]);

  return (
    <div className={`${CARD} p-4 sm:p-5`}>
      <div className="flex flex-col sm:flex-row sm:items-center gap-3">
        <label className="flex-1">
          <span className="sr-only">Search characters</span>
          <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search: A, 65, 0x41, tab, newline…" className={INPUT} />
        </label>
        <label className="flex items-center gap-2 text-body-md text-on-surface cursor-pointer shrink-0">
          <input type="checkbox" checked={controls} onChange={(e) => setControls(e.target.checked)} className="h-4 w-4 accent-[var(--c-primary)]" />
          Show control characters
        </label>
      </div>
      <p className="mt-3 text-label-md text-on-surface-variant" aria-live="polite">
        {rows.length} of 128 characters
      </p>
      <div className="mt-2 overflow-x-auto" tabIndex={0} role="region" aria-label="ASCII table">
        <table className="w-full text-body-sm tabular-nums">
          <thead>
            <tr className="text-left text-on-surface-variant border-b border-line">
              {["Char", "Dec", "Hex", "Oct", "Binary", "HTML", "Name"].map((h) => (
                <th key={h} scope="col" className="py-2 pr-4 font-medium whitespace-nowrap">
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.dec} className="border-b border-line last:border-b-0 hover:bg-surface-container-low">
                <td className="py-1.5 pr-4">
                  <span className="inline-flex items-center gap-1">
                    <span className={`font-mono text-[15px] ${r.control ? "text-on-surface-variant text-[12px]" : "text-on-surface"}`}>{r.char}</span>
                    {!r.control && r.dec !== 32 && <CopyButton value={r.char} className="icon-btn !w-7 !h-7" iconSize={13} iconOnly title={`Copy ${r.char}`} />}
                  </span>
                </td>
                <td className="py-1.5 pr-4 font-mono">{r.dec}</td>
                <td className="py-1.5 pr-4 font-mono">{r.hex}</td>
                <td className="py-1.5 pr-4 font-mono">{r.oct}</td>
                <td className="py-1.5 pr-4 font-mono">{r.bin}</td>
                <td className="py-1.5 pr-4 font-mono whitespace-nowrap">{r.html}</td>
                <td className="py-1.5 pr-4 text-on-surface-variant">
                  {r.name}
                  {r.escape && <span className="ml-2 font-mono text-on-surface">{r.escape}</span>}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
