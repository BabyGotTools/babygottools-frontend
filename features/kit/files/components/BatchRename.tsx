"use client";

import { useMemo, useState } from "react";
import Icon from "@/components/common/Icon";
import { BTN, BTN_PRIMARY, CARD, ErrorNote, Hint, INPUT, Label, Select, Toggle, downloadBlob } from "../../design/components/ui";
import { DEFAULT_RULES, RenameError, renameAll, type RenameRules } from "../rename";
import { safePath } from "../zip";
import { FilesDrop, type Picked } from "./pick";

const TOKENS: [string, string][] = [
  ["{name}", "original name"],
  ["{n}", "number"],
  ["{n:3}", "number, 3 digits"],
  ["{date}", "modified date"],
  ["{time}", "modified time"],
  ["{folder}", "folder name"],
];

/** Rename many files with a pattern, preview every name, and download them as a ZIP. */
export default function BatchRename() {
  const [items, setItems] = useState<Picked[]>([]);
  const [r, setR] = useState<RenameRules>({ ...DEFAULT_RULES, template: "{name}" });
  const [order, setOrder] = useState<"added" | "name" | "date" | "size">("name");
  const [keepFolders, setKeepFolders] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const set = (patch: Partial<RenameRules>) => setR((cur) => ({ ...cur, ...patch }));

  const sorted = useMemo(() => {
    const list = [...items];
    if (order === "name") list.sort((a, b) => a.path.localeCompare(b.path, undefined, { numeric: true }));
    if (order === "date") list.sort((a, b) => a.file.lastModified - b.file.lastModified);
    if (order === "size") list.sort((a, b) => a.file.size - b.file.size);
    return list;
  }, [items, order]);

  const { results, ruleError } = useMemo(() => {
    try {
      const files = sorted.map((p) => ({ name: p.file.name, modified: p.file.lastModified, size: p.file.size, folder: keepFolders ? p.path.split("/").slice(0, -1).join("/") : "" }));
      return { results: renameAll(files, r), ruleError: null };
    } catch (e) {
      return { results: [], ruleError: e instanceof RenameError ? e.message : String(e) };
    }
  }, [sorted, r, keepFolders]);
  const problems = results.filter((x) => x.problems.length).length;
  const changed = results.filter((x) => x.from !== x.to).length;

  const download = async () => {
    setBusy(true);
    setError(null);
    try {
      const { zipSync } = await import("fflate");
      const data: Record<string, [Uint8Array, { level: 0; mtime: Date }]> = {};
      for (let i = 0; i < sorted.length; i++) {
        const p = sorted[i];
        const folder = keepFolders ? p.path.split("/").slice(0, -1).join("/") : "";
        const path = safePath(folder ? `${folder}/${results[i].to}` : results[i].to);
        data[path] = [new Uint8Array(await p.file.arrayBuffer()), { level: 0, mtime: new Date(Math.max(p.file.lastModified, 315532800000)) }];
      }
      const zip = zipSync(data);
      downloadBlob(new Blob([zip.slice().buffer], { type: "application/zip" }), "renamed-files.zip");
    } catch (e) {
      setError(`Couldn't make the ZIP: ${e instanceof Error ? e.message : String(e)}`);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-5">
      <FilesDrop onFiles={(got) => setItems((cur) => [...cur, ...got.filter((g) => !cur.some((c) => c.path === g.path))])} icon="drive_file_rename_outline" title="Drop the files to rename" subtitle="Or a whole folder. The originals are untouched; you download renamed copies." />
      {error && <ErrorNote>{error}</ErrorNote>}
      <div className="grid gap-5 lg:grid-cols-[minmax(0,360px)_minmax(0,1fr)] lg:items-start">
        <section className={`${CARD} p-5 space-y-4`} aria-label="Rename rules">
          <div>
            <Label htmlFor="br-template">New name</Label>
            <input id="br-template" className={`${INPUT} font-mono`} value={r.template} onChange={(e) => set({ template: e.target.value })} spellCheck={false} />
            <div className="mt-2 flex flex-wrap gap-1.5">
              {TOKENS.map(([t, label]) => (
                <button key={t} type="button" className="inline-flex items-center min-h-[32px] px-2.5 rounded-full bg-surface-container text-label-md text-on-surface hover:bg-surface-container-high" title={label} onClick={() => set({ template: r.template + t })}>
                  <span className="font-mono">{t}</span>
                  <span className="sr-only"> — insert {label}</span>
                </button>
              ))}
            </div>
            <Hint>The extension is added for you. Example: <span className="font-mono">holiday-{"{n:3}"}</span> gives holiday-001.jpg, holiday-002.jpg…</Hint>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <Label htmlFor="br-find">Find</Label>
              <input id="br-find" className={INPUT} value={r.find} onChange={(e) => set({ find: e.target.value })} spellCheck={false} />
            </div>
            <div>
              <Label htmlFor="br-replace">Replace with</Label>
              <input id="br-replace" className={INPUT} value={r.replace} onChange={(e) => set({ replace: e.target.value })} spellCheck={false} />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-x-4">
            <Toggle id="br-regex" label="Regular expression" checked={r.regex} onChange={(v) => set({ regex: v })} />
            <Toggle id="br-case-m" label="Match case" checked={r.matchCase} onChange={(v) => set({ matchCase: v })} />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <Select
              id="br-case"
              label="Letter case"
              value={r.caseMode}
              onChange={(v) => set({ caseMode: v as RenameRules["caseMode"] })}
              options={[
                { value: "keep", label: "Keep" },
                { value: "lower", label: "lowercase" },
                { value: "upper", label: "UPPERCASE" },
                { value: "title", label: "Title Case" },
                { value: "kebab", label: "kebab-case" },
                { value: "snake", label: "snake_case" },
              ]}
            />
            <Select id="br-spaces" label="Spaces" value={r.spaces} onChange={(v) => set({ spaces: v })} options={[{ value: "", label: "Keep" }, { value: "-", label: "Replace with -" }, { value: "_", label: "Replace with _" }]} />
            <div>
              <Label htmlFor="br-ext">New extension</Label>
              <input id="br-ext" className={INPUT} value={r.ext} placeholder="Keep" onChange={(e) => set({ ext: e.target.value })} spellCheck={false} />
            </div>
            <Select id="br-extcase" label="Extension case" value={r.extCase} onChange={(v) => set({ extCase: v as RenameRules["extCase"] })} options={[{ value: "keep", label: "Keep" }, { value: "lower", label: "lowercase" }, { value: "upper", label: "UPPERCASE" }]} />
            <div>
              <Label htmlFor="br-start">Start numbers at</Label>
              <input id="br-start" type="number" className={INPUT} value={r.start} onChange={(e) => set({ start: Number(e.target.value) || 0 })} />
            </div>
            <Select
              id="br-order"
              label="Number in order of"
              value={order}
              onChange={(v) => setOrder(v as typeof order)}
              options={[
                { value: "name", label: "Name" },
                { value: "date", label: "Date modified" },
                { value: "size", label: "Size" },
                { value: "added", label: "Order added" },
              ]}
            />
          </div>
          <Toggle id="br-folders" label="Keep folder structure in the ZIP" checked={keepFolders} onChange={setKeepFolders} />
        </section>

        <section className={`${CARD} p-3 sm:p-5 space-y-3 min-w-0`} aria-label="Preview">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-body-lg font-medium text-on-surface">
              {items.length ? `${changed} of ${items.length} names change` : "Preview"}
            </h3>
            <div className="flex flex-wrap gap-2">
              {items.length > 0 && (
                <button type="button" className={BTN} onClick={() => setItems([])}>
                  <Icon name="delete_sweep" size={16} />
                  Clear
                </button>
              )}
              <button type="button" className={`${BTN_PRIMARY}`} disabled={!items.length || busy || problems > 0 || !!ruleError} onClick={download}>
                <Icon name="download" size={16} />
                {busy ? "Zipping…" : "Download renamed (ZIP)"}
              </button>
            </div>
          </div>
          {ruleError && <ErrorNote>{ruleError}</ErrorNote>}
          {problems > 0 && <p className="text-body-sm text-error">{problems} name{problems === 1 ? " needs" : "s need"} fixing before you can download.</p>}
          {items.length ? (
            <ol className="divide-y divide-[var(--line)] max-h-[560px] overflow-auto">
              {results.slice(0, 1000).map((x, i) => (
                <li key={sorted[i].path} className="py-2 grid gap-1 sm:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] sm:items-center sm:gap-3">
                  <span className="font-mono text-[13px] text-on-surface-variant break-all">{x.from}</span>
                  <Icon name="arrow_forward" size={16} className="hidden sm:block text-tx-faint" />
                  <span className={`font-mono text-[13px] break-all ${x.problems.length ? "text-error" : x.from === x.to ? "text-on-surface-variant" : "text-on-surface font-medium"}`}>
                    {x.to || "(empty)"}
                    {x.problems.map((p) => (
                      <span key={p} className="block font-sans text-label-sm">{p}</span>
                    ))}
                  </span>
                </li>
              ))}
            </ol>
          ) : (
            <p className="text-body-md text-on-surface-variant">Add files to see their new names here before anything is saved.</p>
          )}
        </section>
      </div>
      <Hint>Browsers can&apos;t rename files on your disk, so you get renamed copies in a ZIP. Files are stored without recompression, so this is quick.</Hint>
    </div>
  );
}
