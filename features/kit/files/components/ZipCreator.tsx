"use client";

import { useMemo, useState } from "react";
import Icon from "@/components/common/Icon";
import { BTN, BTN_PRIMARY, CARD, ErrorNote, Hint, INPUT, Label, Select, Toggle, downloadBlob } from "../../design/components/ui";
import { extensionOf } from "../detect";
import { formatBytes } from "../folder";
import { safePath } from "../zip";
import { FilesDrop, type Picked } from "./pick";

/** Formats that are already compressed: deflating them again wastes time for almost no gain. */
const PACKED = new Set("jpg jpeg png gif webp avif heic mp3 m4a aac ogg opus flac mp4 m4v mov mkv webm zip rar 7z gz bz2 xz zst docx xlsx pptx epub jar apk woff woff2 pdf".split(" "));

/** Bundle files and folders into a ZIP. */
export default function ZipCreator() {
  const [items, setItems] = useState<Picked[]>([]);
  const [zipName, setZipName] = useState("archive");
  const [level, setLevel] = useState("6");
  const [skipPacked, setSkipPacked] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<{ size: number; files: number } | null>(null);

  const add = (got: Picked[]) => {
    setResult(null);
    setItems((cur) => {
      const have = new Set(cur.map((p) => p.path));
      return [...cur, ...got.filter((p) => !have.has(p.path))];
    });
  };
  const total = useMemo(() => items.reduce((s, p) => s + p.file.size, 0), [items]);

  const make = async () => {
    setBusy(true);
    setError(null);
    setResult(null);
    try {
      const { zip } = await import("fflate");
      const data: Record<string, [Uint8Array, { level: 0 | 1 | 6 | 9; mtime: Date }]> = {};
      for (const p of items) {
        const lvl = skipPacked && PACKED.has(extensionOf(p.path)) ? 0 : (Number(level) as 0 | 1 | 6 | 9);
        data[safePath(p.path) || p.file.name] = [new Uint8Array(await p.file.arrayBuffer()), { level: lvl, mtime: new Date(Math.max(p.file.lastModified, 315532800000)) }];
      }
      const out = await new Promise<Uint8Array>((ok, fail) => zip(data, (err, res) => (err ? fail(err) : ok(res))));
      const fname = `${(zipName.trim() || "archive").replace(/[<>:"/\\|?*]/g, "_").replace(/\.zip$/i, "")}.zip`;
      downloadBlob(new Blob([out.slice().buffer], { type: "application/zip" }), fname);
      setResult({ size: out.length, files: items.length });
    } catch (e) {
      setError(e instanceof Error && /memory|allocation/i.test(e.message) ? "These files are too large to zip in your browser at once. Try fewer files." : `Couldn't make the ZIP: ${e instanceof Error ? e.message : String(e)}`);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-5">
      <FilesDrop onFiles={add} icon="folder_zip" title="Drop files or folders here" subtitle="Folders keep their structure inside the ZIP. Nothing is uploaded." />
      {error && <ErrorNote>{error}</ErrorNote>}
      <div className="grid gap-5 lg:grid-cols-[minmax(0,320px)_minmax(0,1fr)] lg:items-start">
        <section className={`${CARD} p-5 space-y-4`} aria-label="Settings">
          <div>
            <Label htmlFor="zc-name">ZIP file name</Label>
            <div className="relative">
              <input id="zc-name" className={`${INPUT} pr-12`} value={zipName} onChange={(e) => setZipName(e.target.value)} />
              <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-body-sm text-tx-faint">.zip</span>
            </div>
          </div>
          <Select
            id="zc-level"
            label="Compression"
            value={level}
            onChange={setLevel}
            options={[
              { value: "0", label: "None (fastest, store only)" },
              { value: "1", label: "Fast" },
              { value: "6", label: "Normal" },
              { value: "9", label: "Smallest (slowest)" },
            ]}
          />
          <Toggle id="zc-skip" label="Don't recompress photos, videos and other packed files" checked={skipPacked} onChange={setSkipPacked} />
          <button type="button" className={`${BTN_PRIMARY} h-11 w-full justify-center`} disabled={!items.length || busy} onClick={make}>
            <Icon name="folder_zip" size={18} />
            {busy ? "Making the ZIP…" : `Download ZIP (${items.length} file${items.length === 1 ? "" : "s"})`}
          </button>
          {result && (
            <p role="status" className="text-body-sm text-on-surface">
              Made a {formatBytes(result.size)} ZIP from {result.files} file{result.files === 1 ? "" : "s"} ({formatBytes(total)} before).
            </p>
          )}
          <Hint>Your browser holds every file in memory while zipping, so keep the total under about 1 GB.</Hint>
        </section>

        <section className={`${CARD} p-3 sm:p-5 space-y-3 min-w-0`} aria-label="Files to zip">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-body-lg font-medium text-on-surface">
              {items.length} file{items.length === 1 ? "" : "s"} · {formatBytes(total)}
            </h3>
            {items.length > 0 && (
              <button type="button" className={BTN} onClick={() => (setItems([]), setResult(null))}>
                <Icon name="delete_sweep" size={16} />
                Remove all
              </button>
            )}
          </div>
          {items.length ? (
            <ul className="divide-y divide-[var(--line)] max-h-[480px] overflow-auto">
              {items.slice(0, 1000).map((p) => (
                <li key={p.path} className="flex items-center gap-3 py-1.5">
                  <span className="min-w-0 flex-1 font-mono text-[13px] text-on-surface break-all">{p.path}</span>
                  <span className="shrink-0 text-body-sm text-on-surface-variant tabular-nums">{formatBytes(p.file.size)}</span>
                  <button type="button" className={BTN} aria-label={`Remove ${p.path}`} onClick={() => setItems((cur) => cur.filter((x) => x.path !== p.path))}>
                    <Icon name="close" size={16} />
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-body-md text-on-surface-variant">Add files or a folder to start. You can add more at any time.</p>
          )}
          {items.length > 1000 && <Hint>Showing the first 1,000 files; all {items.length.toLocaleString("en-US")} are included in the ZIP.</Hint>}
        </section>
      </div>
    </div>
  );
}
