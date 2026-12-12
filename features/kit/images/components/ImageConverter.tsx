"use client";

import { useState } from "react";
import Icon from "@/components/common/Icon";
import { BTN, BTN_PRIMARY, CARD, ColorField, ErrorNote, Hint, Select, Slider, downloadBlob } from "../../design/components/ui";
import { formatBytes } from "../../files/folder";
import { EXPORT_EXT, ImageDrop, encode, type ExportFormat } from "./shared";

interface Item {
  id: number;
  file: File;
  out?: { blob: Blob; name: string; w: number; h: number };
  error?: string;
}

const LABEL: Record<ExportFormat, string> = { png: "PNG", jpeg: "JPG", webp: "WebP", avif: "AVIF" };

export interface ConverterPreset {
  /** What the page converts from, for the drop zone text ("PNG"). */
  from?: string;
  /** The accept attribute for the file picker. */
  accept?: string;
  to?: ExportFormat;
}

let ids = 1;

/** Convert images between formats, one or many, keeping their size. */
export function ImageConverter({ from, accept = "image/*", to }: ConverterPreset) {
  const [items, setItems] = useState<Item[]>([]);
  const [format, setFormat] = useState<ExportFormat>(to ?? "webp");
  const [quality, setQuality] = useState(format === "avif" ? 60 : 85);
  const [bg, setBg] = useState("#ffffff");
  const [progress, setProgress] = useState<[number, number] | null>(null);
  const [note, setNote] = useState<string | null>(null);

  const add = (files: File[]) => {
    const images = files.filter((f) => f.type.startsWith("image/") || /\.(jpe?g|png|webp|gif|bmp|avif|ico|tiff?)$/i.test(f.name));
    setNote(images.length < files.length ? `${files.length - images.length} file${files.length - images.length === 1 ? " wasn't an image and was" : "s weren't images and were"} skipped.` : null);
    setItems((cur) => [...cur.map((i) => ({ ...i, out: undefined, error: undefined })), ...images.map((file) => ({ id: ids++, file }))]);
  };

  const convert = async () => {
    const out: Item[] = items.map((i) => ({ ...i, out: undefined, error: undefined }));
    setItems(out);
    for (let i = 0; i < out.length; i++) {
      setProgress([i, out.length]);
      const it = out[i];
      try {
        let bmp: ImageBitmap;
        try {
          bmp = await createImageBitmap(it.file, { imageOrientation: "from-image" });
        } catch {
          throw new Error(/\.avif$/i.test(it.file.name) ? "This browser can't open AVIF files. Try a recent Chrome, Edge, Firefox or Safari." : "This browser can't open this file. HEIC and RAW photos usually can't be opened.");
        }
        const c = document.createElement("canvas");
        c.width = bmp.width;
        c.height = bmp.height;
        c.getContext("2d")!.drawImage(bmp, 0, 0);
        bmp.close();
        const blob = await encode(c, format, quality / 100, bg);
        const base = it.file.name.replace(/\.[^.]+$/, "") || "image";
        out[i] = { ...it, out: { blob, name: `${base}.${EXPORT_EXT[format]}`, w: c.width, h: c.height } };
      } catch (e) {
        out[i] = { ...it, error: e instanceof Error ? e.message : String(e) };
      }
      setItems([...out]);
    }
    setProgress(null);
  };

  const zipAll = async () => {
    const { zipSync } = await import("fflate");
    const data: Record<string, [Uint8Array, { level: 0 }]> = {};
    const used = new Set<string>();
    for (const it of items) {
      if (!it.out) continue;
      let name = it.out.name;
      for (let n = 2; used.has(name); n++) name = it.out.name.replace(/(\.[^.]+)$/, `-${n}$1`);
      used.add(name);
      data[name] = [new Uint8Array(await it.out.blob.arrayBuffer()), { level: 0 }];
    }
    downloadBlob(new Blob([zipSync(data).slice().buffer], { type: "application/zip" }), `converted-${LABEL[format].toLowerCase()}.zip`);
  };

  const done = items.filter((i) => i.out);
  const before = done.reduce((s, i) => s + i.file.size, 0);
  const after = done.reduce((s, i) => s + (i.out?.blob.size ?? 0), 0);
  const gifs = items.some((i) => /\.gif$/i.test(i.file.name) || i.file.type === "image/gif");

  return (
    <div className="space-y-5">
      <ImageDrop multiple accept={accept} onFiles={add} title={`Drop ${from ? `${from} images` : "images"} or click to choose`} subtitle={`One or many. Converted on this device; nothing is uploaded.${to ? ` Other image types are converted to ${LABEL[to]} too.` : ""}`} />
      {note && <ErrorNote>{note}</ErrorNote>}
      <div className="grid gap-5 lg:grid-cols-[minmax(0,340px)_minmax(0,1fr)] lg:items-start">
        <section className={`${CARD} p-5 space-y-4`} aria-label="Settings">
          {to ? (
            <p className="text-body-md text-on-surface">
              Converting to <strong>{LABEL[to]}</strong>, at the same size.
            </p>
          ) : (
            <Select id="ic-format" label="Convert to" value={format} onChange={(v) => (setFormat(v as ExportFormat), setQuality(v === "avif" ? 60 : 85))} options={(["webp", "jpeg", "png", "avif"] as ExportFormat[]).map((f) => ({ value: f, label: f === "png" ? "PNG (lossless, keeps transparency)" : f === "avif" ? "AVIF (smallest, slower to make)" : LABEL[f] }))} />
          )}
          {format !== "png" && <Slider id="ic-q" label="Quality" value={quality} min={30} max={100} suffix="%" onChange={setQuality} hint={format === "avif" ? "AVIF looks good at lower numbers; 50–65% is typical." : "80–90% is hard to tell from the original."} />}
          {format === "jpeg" && <ColorField id="ic-bg" label="Fill transparent areas with" value={bg} onChange={setBg} />}
          <button type="button" className={`${BTN_PRIMARY} h-11 w-full justify-center`} disabled={!items.length || !!progress} onClick={convert}>
            <Icon name="autorenew" size={18} />
            {progress ? `Converting ${progress[0] + 1} of ${progress[1]}…` : items.length ? `Convert ${items.length} image${items.length === 1 ? "" : "s"}` : "Convert images"}
          </button>
          {gifs && <Hint>Animated GIFs are converted from their first frame.</Hint>}
          <Hint>Photos are turned upright and their metadata (camera, GPS) is left out of the new file.</Hint>
        </section>
        <section className={`${CARD} p-3 sm:p-5 space-y-3 min-w-0`} aria-label="Files">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-body-lg font-medium text-on-surface">{done.length ? `${formatBytes(before)} → ${formatBytes(after)}` : `${items.length} image${items.length === 1 ? "" : "s"}`}</h3>
            <div className="flex flex-wrap gap-2">
              {items.length > 0 && !progress && (
                <button type="button" className={BTN} onClick={() => setItems([])}>
                  <Icon name="delete_sweep" size={16} />
                  Clear
                </button>
              )}
              {done.length > 1 && (
                <button type="button" className={BTN_PRIMARY} disabled={!!progress} onClick={zipAll}>
                  <Icon name="folder_zip" size={16} />
                  Download all (ZIP)
                </button>
              )}
            </div>
          </div>
          {items.length ? (
            <ul className="divide-y divide-[var(--line)] max-h-[560px] overflow-auto">
              {items.map((it) => (
                <li key={it.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 py-2">
                  <span className="min-w-0 flex-1 font-mono text-[13px] text-on-surface break-all">{it.out?.name ?? it.file.name}</span>
                  {it.error ? (
                    <span className="text-label-sm text-error">{it.error}</span>
                  ) : it.out ? (
                    <>
                      <span className="text-label-sm text-on-surface-variant tabular-nums whitespace-nowrap">
                        {it.out.w}×{it.out.h} · {formatBytes(it.file.size)} → {formatBytes(it.out.blob.size)}
                      </span>
                      <button type="button" className={BTN} onClick={() => it.out && downloadBlob(it.out.blob, it.out.name)}>
                        <Icon name="download" size={16} />
                        <span className="sr-only">Download {it.out.name}</span>
                      </button>
                    </>
                  ) : (
                    <span className="text-label-sm text-on-surface-variant tabular-nums">{formatBytes(it.file.size)}</span>
                  )}
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-body-md text-on-surface-variant">Add images, then convert them all at once.</p>
          )}
        </section>
      </div>
    </div>
  );
}

const make = (p: ConverterPreset) => {
  const C = () => <ImageConverter {...p} />;
  return C;
};

export const ImageConvert = make({});
export const PngToJpg = make({ from: "PNG", accept: "image/png,.png", to: "jpeg" });
export const JpgToPng = make({ from: "JPG", accept: "image/jpeg,.jpg,.jpeg", to: "png" });
export const PngToWebp = make({ from: "PNG", accept: "image/png,.png", to: "webp" });
export const JpgToWebp = make({ from: "JPG", accept: "image/jpeg,.jpg,.jpeg", to: "webp" });
export const WebpToJpg = make({ from: "WebP", accept: "image/webp,.webp", to: "jpeg" });
export const WebpToPng = make({ from: "WebP", accept: "image/webp,.webp", to: "png" });
export const AvifToJpg = make({ from: "AVIF", accept: "image/avif,.avif", to: "jpeg" });
export const AvifToPng = make({ from: "AVIF", accept: "image/avif,.avif", to: "png" });
export const GifToPng = make({ from: "GIF", accept: "image/gif,.gif", to: "png" });
export const BmpToPng = make({ from: "BMP", accept: "image/bmp,.bmp", to: "png" });
