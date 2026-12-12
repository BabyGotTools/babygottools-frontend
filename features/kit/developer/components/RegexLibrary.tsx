"use client";

import { useMemo, useState } from "react";
import Icon from "@/components/common/Icon";
import CopyButton from "@/components/tools/CopyButton";
import { REGEX_LIBRARY, type RegexEntry } from "../engines";

const CARD = "rounded-[18px] bg-surface-container-lowest shadow-sm";
const INPUT =
  "w-full h-11 rounded-xl bg-surface-container-low px-3 text-body-md text-on-surface shadow-[inset_0_0_0_1px_var(--line)] focus:shadow-[inset_0_0_0_2px_var(--c-on-surface)] outline-none";
const BTN =
  "inline-flex items-center gap-1.5 h-9 px-3 rounded-full text-body-sm bg-surface-container hover:bg-surface-container-high text-on-surface transition-colors";

const examplesOf = (e: RegexEntry) => [...e.matches, ...e.fails].join("\n");

/** Searchable pattern library with a live tester for the selected pattern. */
export default function RegexLibrary() {
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState<RegexEntry>(REGEX_LIBRARY[0]);
  const [sample, setSample] = useState(() => examplesOf(REGEX_LIBRARY[0]));

  const groups = useMemo(() => {
    const q = query.trim().toLowerCase();
    const hits = REGEX_LIBRARY.filter((e) => !q || `${e.name} ${e.group} ${e.desc} ${e.id}`.toLowerCase().includes(q));
    const map = new Map<string, RegexEntry[]>();
    for (const e of hits) map.set(e.group, [...(map.get(e.group) ?? []), e]);
    return [...map.entries()];
  }, [query]);

  const results = useMemo(() => {
    const re = new RegExp(selected.pattern, selected.flags.replace("g", ""));
    return sample.split("\n").map((line) => ({ line, ok: line !== "" && re.test(line) }));
  }, [selected, sample]);

  const literal = `/${selected.pattern.replace(/(^|[^\\])\//g, "$1\\/")}/${selected.flags}`;
  const pick = (e: RegexEntry) => {
    setSelected(e);
    setSample(examplesOf(e));
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,4fr)_minmax(0,8fr)] gap-4 items-start">
      <section className={`${CARD} p-4`} aria-label="Patterns">
        <label className="block">
          <span className="sr-only">Search patterns</span>
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={`Search ${REGEX_LIBRARY.length} patterns: email, date, IP…`}
            className={INPUT}
          />
        </label>
        <div className="mt-3 max-h-[560px] overflow-y-auto pr-1">
          {groups.length === 0 && <p className="px-2 py-6 text-body-sm text-tx-faint">No pattern matches “{query}”.</p>}
          {groups.map(([group, entries]) => (
            <div key={group} className="mt-3 first:mt-0">
              <p className="px-2 pb-1 text-label-sm font-medium text-on-surface-variant">{group}</p>
              <ul>
                {entries.map((e) => (
                  <li key={e.id}>
                    <button
                      type="button"
                      onClick={() => pick(e)}
                      aria-pressed={e.id === selected.id}
                      className={`w-full text-left rounded-xl px-3 py-2 text-body-md transition-colors ${
                        e.id === selected.id ? "bg-surface-container-high text-on-surface font-medium" : "hover:bg-surface-container text-on-surface"
                      }`}
                    >
                      {e.name}
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </section>

      <section className={`${CARD} p-5 min-w-0`} aria-label={selected.name} aria-live="polite">
        <h2 className="font-headline-sm text-headline-sm text-on-surface">{selected.name}</h2>
        <p className="mt-1 text-body-md text-on-surface-variant">{selected.desc}</p>

        <pre
          tabIndex={0}
          aria-label="Pattern"
          className="mt-4 overflow-x-auto rounded-xl bg-surface-container-low p-4 font-mono text-[13px] leading-relaxed text-on-surface whitespace-pre-wrap break-all"
        >
          {literal}
        </pre>
        <div className="mt-3 flex flex-wrap gap-2">
          <CopyButton value={selected.pattern} className={BTN} iconSize={16} label="Copy pattern" />
          <CopyButton value={literal} className={BTN} iconSize={16} label="Copy as /literal/" />
          {selected.flags && (
            <span className="inline-flex items-center h-9 px-3 rounded-full text-body-sm text-on-surface-variant bg-surface-container-low">
              Flags: {selected.flags}
            </span>
          )}
        </div>

        <div className="mt-6 grid grid-cols-1 md:grid-cols-2 gap-4">
          <label className="block">
            <span className="block text-label-md font-medium text-on-surface mb-1.5">Try it: one example per line</span>
            <textarea
              value={sample}
              onChange={(e) => setSample(e.target.value)}
              rows={8}
              spellCheck={false}
              className="w-full rounded-xl bg-surface-container-low p-3 font-mono text-[13px] text-on-surface shadow-[inset_0_0_0_1px_var(--line)] focus:shadow-[inset_0_0_0_2px_var(--c-on-surface)] outline-none resize-y"
            />
          </label>
          <div>
            <span className="block text-label-md font-medium text-on-surface mb-1.5">Result</span>
            <ul className="rounded-xl bg-surface-container-low p-2 min-h-[120px]">
              {results.map((r, i) =>
                r.line === "" ? null : (
                  <li key={i} className="flex items-start gap-2 px-2 py-1 font-mono text-[13px] break-all">
                    <Icon
                      name={r.ok ? "check_circle" : "cancel"}
                      size={16}
                      className={`translate-y-[2px] shrink-0 ${r.ok ? "text-primary" : "text-error"}`}
                    />
                    <span className="sr-only">{r.ok ? "Matches:" : "No match:"}</span>
                    <span className="text-on-surface">{r.line}</span>
                  </li>
                )
              )}
            </ul>
          </div>
        </div>
      </section>
    </div>
  );
}
