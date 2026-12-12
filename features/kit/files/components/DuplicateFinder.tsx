"use client";

import { useState } from "react";
import Icon from "@/components/common/Icon";
import { BTN, BTN_PRIMARY, CARD, ErrorNote, Hint, downloadBlob } from "../../design/components/ui";
import { findDuplicates, formatBytes, toCsv, type DupGroup } from "../folder";
import { FilesDrop, fmtDate, sha256Hex, type Picked } from "./pick";

type Item = { path: string; size: number; file: File };

/** Find files with identical contents, whatever their names. */
export default function DuplicateFinder() {
  const [items, setItems] = useState<Item[]>([]);
  const [groups, setGroups] = useState<DupGroup<Item>[] | null>(null);
  const [progress, setProgress] = useState<[number, number] | null>(null);
  const [error, setError] = useState<string | null>(null);

  const add = (got: Picked[]) => {
    setGroups(null);
    setItems((cur) => {
      const have = new Set(cur.map((c) => c.path));
      return [...cur, ...got.filter((g) => !have.has(g.path)).map((g) => ({ path: g.path, size: g.file.size, file: g.file }))];
    });
  };

  const scan = async () => {
    setError(null);
    setGroups(null);
    setProgress([0, 0]);
    try {
      const r = await findDuplicates(items, (f) => sha256Hex(f.file), (done, total) => setProgress([done, total]));
      setGroups(r.groups);
    } catch (e) {
      setError(`Couldn't read every file: ${e instanceof Error ? e.message : String(e)}`);
    } finally {
      setProgress(null);
    }
  };

  const wasted = groups?.reduce((s, g) => s + g.wasted, 0) ?? 0;
  const csv = () => {
    const rows: (string | number)[][] = [["group", "size_bytes", "sha256", "path"]];
    groups?.forEach((g, i) => g.files.forEach((f) => rows.push([i + 1, g.size, g.hash, f.path])));
    downloadBlob(new Blob([toCsv(rows)], { type: "text/csv" }), "duplicate-files.csv");
  };

  return (
    <div className="space-y-5">
      <FilesDrop onFiles={add} icon="content_copy" title="Drop a folder, or several files" subtitle="Files are compared on this device; only same-size files are read." />
      {error && <ErrorNote>{error}</ErrorNote>}
      <div className="flex flex-wrap items-center gap-3">
        <button type="button" className={`${BTN_PRIMARY} h-11`} disabled={items.length < 2 || !!progress} onClick={scan}>
          <Icon name="search" size={18} />
          {progress ? `Comparing… ${progress[0]} of ${progress[1]}` : `Find duplicates in ${items.length.toLocaleString("en-US")} file${items.length === 1 ? "" : "s"}`}
        </button>
        {items.length > 0 && (
          <button type="button" className={`${BTN} h-11`} disabled={!!progress} onClick={() => (setItems([]), setGroups(null))}>
            <Icon name="delete_sweep" size={18} />
            Start over
          </button>
        )}
        {items.length > 0 && <span className="text-body-sm text-on-surface-variant">{formatBytes(items.reduce((s, i) => s + i.size, 0))} in total. You can drop more folders.</span>}
      </div>

      {groups && (
        <section className={`${CARD} p-5 space-y-4`} aria-label="Results">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-body-lg text-on-surface">
              {groups.length
                ? `${groups.length} set${groups.length === 1 ? "" : "s"} of identical files · ${formatBytes(wasted)} could be freed`
                : "No duplicates: every file with content is unique."}
            </p>
            {groups.length > 0 && (
              <button type="button" className={BTN} onClick={csv}>
                <Icon name="download" size={16} />
                Download list (CSV)
              </button>
            )}
          </div>
          {groups.slice(0, 300).map((g, i) => (
            <div key={g.hash} className="rounded-xl bg-surface-container-low p-3">
              <p className="text-body-sm text-on-surface-variant">
                Set {i + 1} · {g.files.length} copies of {formatBytes(g.size)} · <span className="font-mono">{g.hash.slice(0, 12)}…</span>
              </p>
              <ul className="mt-1.5 space-y-1">
                {g.files.map((f) => (
                  <li key={f.path} className="flex flex-wrap items-baseline justify-between gap-x-3">
                    <span className="font-mono text-[13px] text-on-surface break-all">{f.path}</span>
                    <span className="text-label-sm text-on-surface-variant whitespace-nowrap">{fmtDate(f.file.lastModified)}</span>
                  </li>
                ))}
              </ul>
            </div>
          ))}
          {groups.length > 300 && <Hint>Showing the 300 sets that waste the most space; the CSV lists all {groups.length}.</Hint>}
          <Hint>Browsers can&apos;t delete files, so use this list to remove the extra copies in your file manager. Empty files are not counted.</Hint>
        </section>
      )}
    </div>
  );
}
