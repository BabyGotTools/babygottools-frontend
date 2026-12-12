"use client";

import { useMemo, useState } from "react";
import Icon from "@/components/common/Icon";
import { BTN, CARD, Hint, downloadBlob } from "../../design/components/ui";
import { buildTree, formatBytes, largest, toCsv, totalsByExtension, totalsByKind, type FileItem, type TreeNode } from "../folder";
import { FilesDrop, fmtDate, type Picked } from "./pick";

function Bar({ value, max }: { value: number; max: number }) {
  return (
    <div className="h-1.5 rounded-full bg-surface-container-high overflow-hidden" aria-hidden="true">
      <div className="h-full rounded-full bg-primary" style={{ width: `${max > 0 ? Math.max(0.5, (value / max) * 100) : 0}%` }} />
    </div>
  );
}

const countFolders = (n: TreeNode): number => n.children.filter((c) => !c.leaf).reduce((s, c) => s + 1 + countFolders(c), 0);

/** What takes up space in a folder: a size tree, totals by kind and extension, and the largest files. */
export default function FolderAnalyzer() {
  const [items, setItems] = useState<(FileItem & { modified: number })[]>([]);
  const [path, setPath] = useState<string[]>([]);

  const load = (got: Picked[]) => {
    setPath([]);
    setItems(got.map((g) => ({ path: g.path, size: g.file.size, modified: g.file.lastModified })));
  };

  const tree = useMemo(() => buildTree(items), [items]);
  // With one top folder (the one chosen), start inside it.
  const base = useMemo(() => (tree.children.length === 1 && !tree.children[0].leaf ? tree.children[0] : tree), [tree]);
  const node = useMemo(() => path.reduce<TreeNode>((n, p) => n.children.find((c) => c.name === p && !c.leaf) ?? n, base), [base, path]);
  const kinds = useMemo(() => totalsByKind(items), [items]);
  const exts = useMemo(() => totalsByExtension(items).slice(0, 15), [items]);
  const big = useMemo(() => largest(items, 20), [items]);
  const dates = useMemo(() => (items.length ? [Math.min(...items.map((i) => i.modified)), Math.max(...items.map((i) => i.modified))] : null), [items]);

  const csv = () => {
    const rows: (string | number)[][] = [["path", "size_bytes", "modified"]];
    for (const i of items) rows.push([i.path, i.size, new Date(i.modified).toISOString()]);
    downloadBlob(new Blob([toCsv(rows)], { type: "text/csv" }), "folder-contents.csv");
  };

  return (
    <div className="space-y-5">
      <FilesDrop onFiles={load} icon="folder_open" title="Drop a folder to analyse" subtitle="Only names, sizes and dates are read; file contents are never opened." />
      {items.length > 0 && (
        <>
          <section className={`${CARD} p-5`} aria-label="Totals">
            <dl className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              {[
                ["Total size", formatBytes(tree.size)],
                ["Files", items.length.toLocaleString("en-US")],
                ["Folders", countFolders(base).toLocaleString("en-US")],
                ["Modified", dates ? `${fmtDate(dates[0]).split(",")[0]} – ${fmtDate(dates[1]).split(",")[0]}` : "—"],
              ].map(([k, v]) => (
                <div key={k} className="rounded-xl bg-surface-container-low px-3 py-2 min-w-0">
                  <dt className="text-label-sm text-on-surface-variant">{k}</dt>
                  <dd className="text-body-lg text-on-surface tabular-nums break-words">{v}</dd>
                </div>
              ))}
            </dl>
          </section>

          <div className="grid gap-5 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)] lg:items-start">
            <section className={`${CARD} p-5 space-y-3 min-w-0`} aria-label="Folder sizes">
              <nav aria-label="Folder path" className="flex flex-wrap items-center gap-1 text-body-sm">
                <button type="button" className="min-h-[24px] underline underline-offset-2 text-on-surface" onClick={() => setPath([])}>
                  {base.name || "All files"}
                </button>
                {path.map((p, i) => (
                  <span key={i} className="inline-flex items-center gap-1">
                    <Icon name="chevron_right" size={16} className="text-tx-faint" />
                    <button type="button" className="min-h-[24px] underline underline-offset-2 text-on-surface break-all" onClick={() => setPath(path.slice(0, i + 1))}>
                      {p}
                    </button>
                  </span>
                ))}
              </nav>
              <ul className="space-y-2.5">
                {node.children.slice(0, 200).map((c) => (
                  <li key={(c.leaf ? "f:" : "d:") + c.name}>
                    <div className="flex items-baseline justify-between gap-3">
                      {c.leaf ? (
                        <span className="min-w-0 text-body-md text-on-surface break-all">{c.name}</span>
                      ) : (
                        <button type="button" className="min-w-0 text-left text-body-md font-medium text-on-surface break-all inline-flex items-center gap-1.5 min-h-[24px] hover:underline" onClick={() => setPath([...path, c.name])}>
                          <Icon name="folder" size={18} className="text-on-surface-variant shrink-0" />
                          {c.name}
                          <span className="font-normal text-label-sm text-on-surface-variant">{c.files.toLocaleString("en-US")} files</span>
                        </button>
                      )}
                      <span className="shrink-0 text-body-sm tabular-nums text-on-surface">
                        {formatBytes(c.size)} <span className="text-on-surface-variant">{node.size ? Math.round((c.size / node.size) * 100) : 0}%</span>
                      </span>
                    </div>
                    <Bar value={c.size} max={node.children[0]?.size ?? 0} />
                  </li>
                ))}
              </ul>
              {node.children.length > 200 && <Hint>Showing the 200 largest of {node.children.length.toLocaleString("en-US")} items here.</Hint>}
            </section>

            <div className="space-y-5 min-w-0">
              <section className={`${CARD} p-5 space-y-2.5`} aria-label="By kind">
                <h3 className="text-body-lg font-medium text-on-surface">By kind</h3>
                {kinds.map((k) => (
                  <div key={k.kind}>
                    <div className="flex items-baseline justify-between gap-3 text-body-sm">
                      <span className="text-on-surface">
                        {k.kind} <span className="text-on-surface-variant">· {k.files.toLocaleString("en-US")}</span>
                      </span>
                      <span className="tabular-nums text-on-surface">{formatBytes(k.size)}</span>
                    </div>
                    <Bar value={k.size} max={kinds[0].size} />
                  </div>
                ))}
              </section>
              <section className={`${CARD} p-5`} aria-label="By extension">
                <h3 className="text-body-lg font-medium text-on-surface mb-2">Most common extensions</h3>
                <table className="w-full text-body-sm text-on-surface">
                  <thead>
                    <tr className="text-left text-label-sm text-on-surface-variant">
                      <th className="py-1 font-medium">Extension</th>
                      <th className="py-1 font-medium text-right">Files</th>
                      <th className="py-1 font-medium text-right">Size</th>
                    </tr>
                  </thead>
                  <tbody>
                    {exts.map((e) => (
                      <tr key={e.ext}>
                        <td className="py-0.5 font-mono">{e.ext === "(none)" ? "(none)" : `.${e.ext}`}</td>
                        <td className="py-0.5 text-right tabular-nums">{e.files.toLocaleString("en-US")}</td>
                        <td className="py-0.5 text-right tabular-nums">{formatBytes(e.size)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </section>
            </div>
          </div>

          <section className={`${CARD} p-5 space-y-2`} aria-label="Largest files">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-body-lg font-medium text-on-surface">Largest files</h3>
              <button type="button" className={BTN} onClick={csv}>
                <Icon name="download" size={16} />
                Download full list (CSV)
              </button>
            </div>
            <ol className="divide-y divide-[var(--line)]">
              {big.map((f) => (
                <li key={f.path} className="flex items-baseline justify-between gap-3 py-1.5">
                  <span className="min-w-0 font-mono text-[13px] text-on-surface break-all">{f.path}</span>
                  <span className="shrink-0 text-body-sm tabular-nums text-on-surface">{formatBytes(f.size)}</span>
                </li>
              ))}
            </ol>
          </section>
        </>
      )}
      {!items.length && <Hint>Choosing a folder asks your browser for permission to list it; nothing is uploaded. Hidden system files may be skipped by the browser.</Hint>}
    </div>
  );
}
