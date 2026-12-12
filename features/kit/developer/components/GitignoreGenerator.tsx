"use client";

import { useMemo, useState } from "react";
import CopyButton from "@/components/tools/CopyButton";
import DownloadButton from "@/components/tools/DownloadButton";
import { GITIGNORE, buildGitignore } from "../engines";

const CARD = "rounded-[18px] bg-surface-container-lowest shadow-sm";
const INPUT =
  "w-full h-11 rounded-xl bg-surface-container-low px-3 text-body-md text-on-surface shadow-[inset_0_0_0_1px_var(--line)] focus:shadow-[inset_0_0_0_2px_var(--c-on-surface)] outline-none";
const BTN =
  "inline-flex items-center gap-1.5 h-9 px-3 rounded-full text-body-sm bg-surface-container hover:bg-surface-container-high text-on-surface transition-colors disabled:opacity-40";

/** Pick templates, add project lines, copy or download the combined .gitignore. */
export default function GitignoreGenerator() {
  const [picked, setPicked] = useState<string[]>(["node", "nextjs", "env", "macos", "windows", "vscode"]);
  const [query, setQuery] = useState("");
  const [custom, setCustom] = useState("");

  const groups = useMemo(() => {
    const q = query.trim().toLowerCase();
    const map = new Map<string, typeof GITIGNORE>();
    for (const t of GITIGNORE) {
      if (q && !`${t.name} ${t.id} ${t.group}`.toLowerCase().includes(q)) continue;
      map.set(t.group, [...(map.get(t.group) ?? []), t]);
    }
    return [...map.entries()];
  }, [query]);

  const { text, lines } = useMemo(() => buildGitignore(picked, custom), [picked, custom]);
  const toggle = (id: string) => setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id]));

  return (
    <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] gap-4 items-start">
      <section className={`${CARD} p-5`} aria-label="Templates">
        <label className="block">
          <span className="sr-only">Search templates</span>
          <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search: python, unity, jetbrains…" className={INPUT} />
        </label>
        <div className="mt-4 space-y-4">
          {groups.map(([group, items]) => (
            <fieldset key={group}>
              <legend className="text-label-md font-medium text-on-surface-variant mb-2">{group}</legend>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-1">
                {items.map((t) => (
                  <label key={t.id} className="flex items-center gap-2.5 min-h-[40px] cursor-pointer text-body-md text-on-surface">
                    <input type="checkbox" checked={picked.includes(t.id)} onChange={() => toggle(t.id)} className="h-4 w-4 accent-[var(--c-primary)]" />
                    {t.name}
                  </label>
                ))}
              </div>
            </fieldset>
          ))}
          {!groups.length && <p className="text-body-md text-tx-faint">No template matches “{query}”.</p>}
        </div>
        <label className="mt-5 block">
          <span className="block text-label-md font-medium text-on-surface mb-1.5">Lines for this project</span>
          <textarea
            value={custom}
            onChange={(e) => setCustom(e.target.value)}
            rows={3}
            spellCheck={false}
            placeholder={"uploads/\n*.sqlite"}
            className="w-full rounded-xl bg-surface-container-low p-3 font-mono text-[13px] text-on-surface shadow-[inset_0_0_0_1px_var(--line)] focus:shadow-[inset_0_0_0_2px_var(--c-on-surface)] outline-none resize-y"
          />
        </label>
      </section>

      <section className={`${CARD} min-w-0`} aria-label=".gitignore" aria-live="polite">
        <div className="flex flex-wrap items-center justify-between gap-2 px-5 py-3 border-b border-line">
          <span className="font-medium text-on-surface">
            .gitignore <span className="text-body-sm text-on-surface-variant font-normal">· {lines} rules</span>
          </span>
          <div className="flex items-center gap-1.5">
            <button type="button" onClick={() => setPicked([])} disabled={!picked.length} className={BTN}>
              Clear
            </button>
            <CopyButton value={text} className={BTN} iconSize={16} label="Copy" />
            <DownloadButton value={text} filename=".gitignore" mime="text/plain" className={BTN} iconSize={16} label="Download" />
          </div>
        </div>
        <pre tabIndex={0} aria-label="Generated .gitignore" className="max-h-[640px] overflow-auto p-5 font-mono text-[13px] leading-relaxed text-on-surface whitespace-pre">
          {text || "Tick the languages, frameworks and tools your project uses."}
        </pre>
      </section>
    </div>
  );
}
