"use client";

import { useMemo, useState } from "react";
import Icon from "@/components/common/Icon";
import { BTN, BTN_PRIMARY, CARD, ErrorNote, Hint, INPUT, downloadBlob } from "../../design/components/ui";
import { formatBytes } from "../folder";
import { METHODS, listZip, safePath, saving, unsafePath, type ZipEntry, type ZipListing } from "../zip";
import { FilesDrop, fmtDate, readBytes } from "./pick";

const MAX_ROWS = 1000;

type DirHandle = {
  getDirectoryHandle(name: string, o: { create: boolean }): Promise<DirHandle>;
  getFileHandle(name: string, o: { create: boolean }): Promise<{ createWritable(): Promise<{ write(d: BlobPart): Promise<void>; close(): Promise<void> }> }>;
};

const canExtract = (e: ZipEntry) => !e.dir && !e.encrypted && (e.method === 0 || e.method === 8);

/** Look inside a ZIP and extract one file, a selection or everything. */
export default function ZipExtractor() {
  const [name, setName] = useState("");
  const [bytes, setBytes] = useState<Uint8Array | null>(null);
  const [listing, setListing] = useState<ZipListing | null>(null);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [filter, setFilter] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState("");
  const [done, setDone] = useState("");

  const open = async (file: File) => {
    setError(null);
    setDone("");
    setListing(null);
    setSelected(new Set());
    setName(file.name);
    try {
      const b = await readBytes(file);
      setBytes(b);
      setListing(listZip(b));
    } catch (e) {
      setBytes(null);
      setError(e instanceof Error ? e.message : String(e));
    }
  };

  const files = useMemo(() => listing?.entries.filter((e) => !e.dir) ?? [], [listing]);
  const shown = useMemo(() => {
    const q = filter.trim().toLowerCase();
    return q ? files.filter((e) => e.name.toLowerCase().includes(q)) : files;
  }, [files, filter]);
  const totals = useMemo(() => {
    const size = files.reduce((s, e) => s + e.size, 0);
    const packed = files.reduce((s, e) => s + e.compressedSize, 0);
    const folders = new Set<string>();
    for (const e of listing?.entries ?? []) {
      const parts = e.name.split("/").filter((p) => p && p !== "." && p !== "..");
      for (let i = 1; i < (e.dir ? parts.length + 1 : parts.length); i++) folders.add(parts.slice(0, i).join("/"));
    }
    return { folders: folders.size, size, packed, encrypted: files.filter((e) => e.encrypted).length, unsupported: files.filter((e) => !e.encrypted && e.method !== 0 && e.method !== 8).length, unsafe: files.filter((e) => unsafePath(e.name)).length };
  }, [files]);

  const extract = async (names: string[]): Promise<Record<string, Uint8Array>> => {
    const { unzipSync } = await import("fflate");
    const want = new Set(names);
    return unzipSync(bytes!, { filter: (f) => want.has(f.name) });
  };

  const run = async (label: string, job: () => Promise<void>) => {
    setBusy(label);
    setError(null);
    setDone("");
    try {
      await job();
    } catch (e) {
      setError(`Couldn't extract: ${e instanceof Error ? e.message : String(e)}. The archive may be damaged.`);
    } finally {
      setBusy("");
    }
  };

  const one = (e: ZipEntry) =>
    run(e.name, async () => {
      const out = await extract([e.name]);
      const data = out[e.name];
      downloadBlob(new Blob([data.slice().buffer]), safePath(e.name).split("/").pop() || "file");
    });

  const asZip = () =>
    run("zip", async () => {
      const names = [...selected];
      const out = await extract(names);
      const { zipSync } = await import("fflate");
      const clean: Record<string, Uint8Array> = {};
      for (const [k, v] of Object.entries(out)) clean[safePath(k)] = v;
      const zip = zipSync(clean);
      downloadBlob(new Blob([zip.slice().buffer], { type: "application/zip" }), `${name.replace(/\.zip$/i, "")}-selected.zip`);
    });

  const hasPicker = typeof window !== "undefined" && "showDirectoryPicker" in window;
  const toFolder = () =>
    run("folder", async () => {
      let root: DirHandle;
      try {
        root = await (window as unknown as { showDirectoryPicker(o: { mode: string }): Promise<DirHandle> }).showDirectoryPicker({ mode: "readwrite" });
      } catch {
        return; // The user closed the folder picker.
      }
      const names = (selected.size ? [...selected] : files.filter(canExtract).map((e) => e.name)).filter((n) => canExtract(files.find((e) => e.name === n)!));
      const out = await extract(names);
      let count = 0;
      for (const [k, data] of Object.entries(out)) {
        const parts = safePath(k).split("/");
        const fileName = parts.pop();
        if (!fileName) continue;
        let dir = root;
        for (const p of parts) dir = await dir.getDirectoryHandle(p, { create: true });
        const w = await (await dir.getFileHandle(fileName, { create: true })).createWritable();
        await w.write(data.slice().buffer);
        await w.close();
        count++;
      }
      setDone(`Extracted ${count} file${count === 1 ? "" : "s"} into the folder you chose.`);
    });

  const toggle = (n: string, on: boolean) =>
    setSelected((cur) => {
      const next = new Set(cur);
      if (on) next.add(n);
      else next.delete(n);
      return next;
    });
  const allShownSelected = shown.length > 0 && shown.filter(canExtract).every((e) => selected.has(e.name));

  return (
    <div className="space-y-5">
      <FilesDrop multiple={false} folders={false} accept=".zip,.cbz,.jar,.apk,.docx,.xlsx,.pptx,.epub,.odt,application/zip" onFiles={(f) => open(f[0].file)} icon="folder_zip" title={name || "Drop a ZIP file here"} subtitle="ZIP, and ZIP-based files like DOCX, XLSX, EPUB, JAR and APK. It's opened on this device." />
      {error && <ErrorNote>{error}</ErrorNote>}
      {listing && (
        <>
          <section className={`${CARD} p-5 space-y-3`} aria-label="Summary">
            <dl className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              {[
                ["Files", files.length.toLocaleString("en-US")],
                ["Folders", totals.folders.toLocaleString("en-US")],
                ["Unpacked size", formatBytes(totals.size)],
                ["Packed size", `${formatBytes(totals.packed)} (${saving(totals.size, totals.packed)}% smaller)`],
              ].map(([k, v]) => (
                <div key={k} className="rounded-xl bg-surface-container-low px-3 py-2 min-w-0">
                  <dt className="text-label-sm text-on-surface-variant">{k}</dt>
                  <dd className="text-body-lg text-on-surface tabular-nums break-words">{v}</dd>
                </div>
              ))}
            </dl>
            {totals.encrypted > 0 && <p className="text-body-sm text-on-surface-variant">{totals.encrypted} file{totals.encrypted === 1 ? " is" : "s are"} password-protected and can&apos;t be extracted here.</p>}
            {totals.unsupported > 0 && <p className="text-body-sm text-on-surface-variant">{totals.unsupported} file{totals.unsupported === 1 ? " uses" : "s use"} a compression method this tool can&apos;t unpack (only Stored and Deflate).</p>}
            {totals.unsafe > 0 && <p className="text-body-sm text-error">{totals.unsafe === 1 ? "1 path tries" : `${totals.unsafe} paths try`} to point outside the folder (with .. or an absolute path). They are cleaned when extracted.</p>}
            {listing.comment && <p className="text-body-sm text-on-surface-variant break-words">Archive comment: {listing.comment}</p>}
          </section>

          <div className="flex flex-wrap items-center gap-2">
            <button type="button" className={`${BTN_PRIMARY} h-11`} disabled={!selected.size || !!busy} onClick={asZip}>
              <Icon name="download" size={18} />
              {busy === "zip" ? "Extracting…" : `Download ${selected.size || ""} selected as ZIP`}
            </button>
            {hasPicker && (
              <button type="button" className={`${BTN} h-11`} disabled={!!busy} onClick={toFolder}>
                <Icon name="drive_folder_upload" size={18} />
                {busy === "folder" ? "Extracting…" : selected.size ? "Extract selected to a folder" : "Extract all to a folder"}
              </button>
            )}
          </div>
          {!hasPicker && <Hint>Extracting straight to a folder needs Chrome or Edge on a computer. Download single files or a selection instead.</Hint>}
          {done && <p role="status" className="text-body-md text-on-surface">{done}</p>}

          <section className={`${CARD} p-3 sm:p-5 space-y-3`} aria-label="Files in the archive">
            <div className="flex flex-wrap items-center gap-3">
              <label htmlFor="zx-filter" className="sr-only">Filter files</label>
              <input id="zx-filter" className={`${INPUT} sm:max-w-xs`} placeholder="Filter by name" value={filter} onChange={(e) => setFilter(e.target.value)} />
              <label className="flex items-center gap-2 min-h-[44px] text-body-md text-on-surface cursor-pointer">
                <input
                  type="checkbox"
                  className="h-4 w-4 accent-[var(--c-primary)]"
                  checked={allShownSelected}
                  onChange={(e) =>
                    setSelected((cur) => {
                      const next = new Set(cur);
                      for (const f of shown) if (canExtract(f)) (e.target.checked ? next.add(f.name) : next.delete(f.name));
                      return next;
                    })
                  }
                />
                Select all{filter ? " shown" : ""}
              </label>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-body-sm text-on-surface">
                <thead>
                  <tr className="text-left text-label-sm text-on-surface-variant">
                    <th className="py-2 pr-2 w-8"><span className="sr-only">Select</span></th>
                    <th className="py-2 pr-3 font-medium">Name</th>
                    <th className="py-2 pr-3 font-medium text-right">Size</th>
                    <th className="py-2 pr-3 font-medium text-right hidden sm:table-cell">Packed</th>
                    <th className="py-2 pr-3 font-medium hidden md:table-cell">Modified</th>
                    <th className="py-2"><span className="sr-only">Download</span></th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--line)]">
                  {shown.slice(0, MAX_ROWS).map((e) => {
                    const ok = canExtract(e);
                    return (
                      <tr key={e.name + e.offset}>
                        <td className="py-1.5 pr-2">
                          <input type="checkbox" aria-label={`Select ${e.name}`} className="h-4 w-4 accent-[var(--c-primary)]" disabled={!ok} checked={selected.has(e.name)} onChange={(ev) => toggle(e.name, ev.target.checked)} />
                        </td>
                        <td className="py-1.5 pr-3 font-mono text-[13px] break-all">
                          {e.name}
                          {e.encrypted && <span className="ml-2 text-label-sm text-on-surface-variant">locked</span>}
                          {!e.encrypted && !ok && <span className="ml-2 text-label-sm text-on-surface-variant">{METHODS[e.method] ?? `method ${e.method}`}</span>}
                        </td>
                        <td className="py-1.5 pr-3 text-right tabular-nums whitespace-nowrap">{formatBytes(e.size)}</td>
                        <td className="py-1.5 pr-3 text-right tabular-nums whitespace-nowrap hidden sm:table-cell">{formatBytes(e.compressedSize)}</td>
                        <td className="py-1.5 pr-3 whitespace-nowrap hidden md:table-cell">{fmtDate(e.modified)}</td>
                        <td className="py-1.5 text-right">
                          <button type="button" className={BTN} disabled={!ok || !!busy} onClick={() => one(e)} aria-label={`Download ${e.name}`}>
                            <Icon name="download" size={16} />
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            {shown.length > MAX_ROWS && <Hint>Showing the first {MAX_ROWS.toLocaleString("en-US")} of {shown.length.toLocaleString("en-US")} files. Filter by name to find others.</Hint>}
            {!shown.length && <p className="text-body-md text-on-surface-variant">{files.length ? "No files match the filter." : "This archive is empty."}</p>}
          </section>
        </>
      )}
    </div>
  );
}
