"use client";

import { useState } from "react";
import Icon from "@/components/common/Icon";
import { BTN, CARD } from "../../design/components/ui";

export interface Picked {
  file: File;
  /** Path inside a chosen folder ("photos/2024/a.jpg"), or just the name. */
  path: string;
}

type Entry = { isFile: boolean; isDirectory: boolean; name: string; fullPath: string };
type FileEntry = Entry & { file(ok: (f: File) => void, fail: (e: unknown) => void): void };
type DirEntry = Entry & { createReader(): { readEntries(ok: (e: Entry[]) => void, fail: (e: unknown) => void): void } };

async function walk(entry: Entry, out: Picked[]): Promise<void> {
  if (entry.isFile) {
    const file = await new Promise<File>((ok, fail) => (entry as FileEntry).file(ok, fail));
    out.push({ file, path: entry.fullPath.replace(/^\//, "") });
    return;
  }
  if (entry.isDirectory) {
    const reader = (entry as DirEntry).createReader();
    // readEntries returns at most ~100 entries per call; keep reading until it returns none.
    for (;;) {
      const batch = await new Promise<Entry[]>((ok, fail) => reader.readEntries(ok, fail));
      if (!batch.length) break;
      for (const e of batch) await walk(e, out);
    }
  }
}

/** Files from a drop, walking into dropped folders. */
export async function filesFromDrop(dt: DataTransfer): Promise<Picked[]> {
  const out: Picked[] = [];
  const entries = Array.from(dt.items ?? [])
    .map((i) => (i.kind === "file" && "webkitGetAsEntry" in i ? (i.webkitGetAsEntry() as Entry | null) : null))
    .filter((e): e is Entry => Boolean(e));
  if (entries.length) {
    for (const e of entries) await walk(e, out);
    return out;
  }
  return Array.from(dt.files, (file) => ({ file, path: file.name }));
}

const fromInput = (list: FileList | null): Picked[] =>
  Array.from(list ?? [], (file) => ({ file, path: (file as File & { webkitRelativePath?: string }).webkitRelativePath || file.name }));

/** Drop zone for one or many files, with an optional "Choose a folder" button. */
export function FilesDrop({
  onFiles,
  multiple = true,
  folders = true,
  accept,
  title,
  subtitle,
  icon = "upload_file",
}: {
  onFiles: (files: Picked[]) => void;
  multiple?: boolean;
  folders?: boolean;
  accept?: string;
  title: string;
  subtitle: string;
  icon?: string;
}) {
  const [over, setOver] = useState(false);
  const [reading, setReading] = useState(false);
  return (
    <div
      onDragOver={(e) => {
        e.preventDefault();
        setOver(true);
      }}
      onDragLeave={() => setOver(false)}
      onDrop={async (e) => {
        e.preventDefault();
        setOver(false);
        setReading(true);
        try {
          const got = await filesFromDrop(e.dataTransfer);
          if (got.length) onFiles(multiple ? got : got.slice(0, 1));
        } finally {
          setReading(false);
        }
      }}
      className={`${CARD} flex flex-col sm:flex-row items-center gap-4 p-5 border-2 border-dashed transition-colors ${over ? "border-on-surface" : "border-transparent"}`}
    >
      <span className="h-14 w-14 shrink-0 rounded-xl bg-surface-container-low inline-flex items-center justify-center">
        <Icon name={reading ? "hourglass_top" : icon} size={26} className="text-on-surface-variant" />
      </span>
      <span className="text-center sm:text-left min-w-0 flex-1">
        <span className="block text-body-lg text-on-surface break-words">{reading ? "Reading the folder…" : title}</span>
        <span className="block text-body-sm text-on-surface-variant">{subtitle}</span>
      </span>
      <span className="flex flex-wrap justify-center gap-2 shrink-0">
        <label className={`${BTN} cursor-pointer`}>
          <Icon name="description" size={16} />
          {multiple ? "Choose files" : "Choose a file"}
          <input
            type="file"
            multiple={multiple}
            accept={accept}
            className="sr-only"
            onChange={(e) => {
              const got = fromInput(e.target.files);
              e.target.value = "";
              if (got.length) onFiles(got);
            }}
          />
        </label>
        {folders && (
          <label className={`${BTN} cursor-pointer`}>
            <Icon name="folder_open" size={16} />
            Choose a folder
            <input
              type="file"
              className="sr-only"
              {...({ webkitdirectory: "", directory: "" } as Record<string, string>)}
              onChange={(e) => {
                const got = fromInput(e.target.files);
                e.target.value = "";
                if (got.length) onFiles(got);
              }}
            />
          </label>
        )}
      </span>
    </div>
  );
}

export async function sha256Hex(data: Blob | Uint8Array): Promise<string> {
  const buf = data instanceof Blob ? await data.arrayBuffer() : data.slice().buffer;
  const h = await crypto.subtle.digest("SHA-256", buf);
  return Array.from(new Uint8Array(h), (b) => b.toString(16).padStart(2, "0")).join("");
}

/** Read a whole file, with a clear message when the browser can't hold it in memory. */
export async function readBytes(file: Blob): Promise<Uint8Array> {
  try {
    return new Uint8Array(await file.arrayBuffer());
  } catch {
    throw new Error("This file is too large for your browser to read at once. Try a smaller file, or a desktop browser with more memory.");
  }
}

export const fmtDate = (d: Date | number | null | undefined) =>
  d == null ? "—" : new Date(d).toLocaleString(undefined, { year: "numeric", month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" });
