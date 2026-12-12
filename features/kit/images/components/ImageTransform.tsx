"use client";

import { useEffect, useState } from "react";
import Icon from "@/components/common/Icon";
import { BTN, BTN_PRIMARY, CARD, ColorField, Hint, Select, Slider, Toggle, downloadBlob } from "../../design/components/ui";
import { formatBytes } from "../../files/folder";
import { RATIOS } from "../geometry";
import { rotateCanvas, toRatio, type RatioMode } from "../transform";
import { CanvasView, EXPORT_EXT, ImageDrop, encode, type ExportFormat } from "./shared";

interface Item {
  id: number;
  file: File;
  out?: { blob: Blob; name: string; w: number; h: number };
  error?: string;
}

const FOCUS: Record<string, [number, number]> = { center: [0.5, 0.5], top: [0.5, 0], bottom: [0.5, 1], left: [0, 0.5], right: [1, 0.5] };
let ids = 1;

/** Rotate, flip and crop (or pad) one image or hundreds to the same ratio, then download a ZIP. */
export default function ImageTransform() {
  const [items, setItems] = useState<Item[]>([]);
  const [angle, setAngle] = useState(0);
  const [flipH, setFlipH] = useState(false);
  const [flipV, setFlipV] = useState(false);
  const [mode, setMode] = useState<RatioMode>("none");
  const [ratioId, setRatioId] = useState("1:1");
  const [focus, setFocus] = useState("center");
  const [bg, setBg] = useState("#ffffff");
  const [format, setFormat] = useState<"keep" | ExportFormat>("keep");
  const [quality, setQuality] = useState(88);
  const [progress, setProgress] = useState<[number, number] | null>(null);
  const [sample, setSample] = useState<HTMLCanvasElement | null>(null);
  const [preview, setPreview] = useState<HTMLCanvasElement | null>(null);

  const ratio = RATIOS.find((r) => r.id === ratioId)?.r ?? 1;
  const apply = (src: HTMLCanvasElement) => toRatio(rotateCanvas(src, { angle, flipH, flipV, fill: "expand", background: "" }), ratio, mode, bg, ...FOCUS[focus]);

  // A small copy of the first image shows what the settings do.
  useEffect(() => {
    const first = items[0]?.file;
    if (!first) return setSample(null);
    let live = true;
    createImageBitmap(first, { imageOrientation: "from-image" })
      .then((b) => {
        const k = Math.min(1, 520 / Math.max(b.width, b.height));
        const c = document.createElement("canvas");
        c.width = Math.max(1, Math.round(b.width * k));
        c.height = Math.max(1, Math.round(b.height * k));
        c.getContext("2d")!.drawImage(b, 0, 0, c.width, c.height);
        b.close();
        if (live) setSample(c);
      })
      .catch(() => live && setSample(null));
    return () => {
      live = false;
    };
  }, [items]);
  useEffect(() => {
    setPreview(sample ? apply(sample) : null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sample, angle, flipH, flipV, mode, ratioId, focus, bg]);

  const add = (files: File[]) => setItems((cur) => [...cur.map((i) => ({ ...i, out: undefined, error: undefined })), ...files.filter((f) => f.type.startsWith("image/") || /\.(jpe?g|png|webp|gif|bmp|avif)$/i.test(f.name)).map((file) => ({ id: ids++, file }))]);

  const run = async () => {
    const out: Item[] = items.map((i) => ({ ...i, out: undefined, error: undefined }));
    setItems(out);
    for (let i = 0; i < out.length; i++) {
      setProgress([i, out.length]);
      const it = out[i];
      try {
        const b = await createImageBitmap(it.file, { imageOrientation: "from-image" }).catch(() => {
          throw new Error("This browser can't open this file.");
        });
        const c = document.createElement("canvas");
        c.width = b.width;
        c.height = b.height;
        c.getContext("2d")!.drawImage(b, 0, 0);
        b.close();
        const res = apply(c);
        const f: ExportFormat = format !== "keep" ? format : it.file.type === "image/jpeg" ? "jpeg" : it.file.type === "image/webp" ? "webp" : "png";
        const blob = await encode(res, f, quality / 100, bg);
        out[i] = { ...it, out: { blob, name: `${it.file.name.replace(/\.[^.]+$/, "")}.${EXPORT_EXT[f]}`, w: res.width, h: res.height } };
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
    for (const it of items) {
      if (!it.out) continue;
      let name = it.out.name;
      for (let n = 2; data[name]; n++) name = it.out.name.replace(/(\.[^.]+)$/, `-${n}$1`);
      data[name] = [new Uint8Array(await it.out.blob.arrayBuffer()), { level: 0 }];
    }
    downloadBlob(new Blob([zipSync(data).slice().buffer], { type: "application/zip" }), "transformed-images.zip");
  };

  const done = items.filter((i) => i.out);

  return (
    <div className="space-y-5">
      <ImageDrop multiple onFiles={add} title="Drop images or click to choose" subtitle="One image or hundreds. Processed on this device; nothing is uploaded." />
      <div className="grid gap-5 lg:grid-cols-[minmax(0,340px)_minmax(0,1fr)] lg:items-start">
        <section className={`${CARD} p-5 space-y-4`} aria-label="Settings">
          <Select id="tr-rot" label="Rotate" value={String(angle)} onChange={(v) => setAngle(Number(v))} options={[{ value: "0", label: "Don't rotate" }, { value: "90", label: "90° clockwise" }, { value: "180", label: "180°" }, { value: "270", label: "90° anticlockwise" }]} />
          <div className="flex flex-wrap gap-x-5 gap-y-2">
            <Toggle id="tr-fh" label="Flip horizontally" checked={flipH} onChange={setFlipH} />
            <Toggle id="tr-fv" label="Flip vertically" checked={flipV} onChange={setFlipV} />
          </div>
          <Select id="tr-mode" label="Aspect ratio" value={mode} onChange={(v) => setMode(v as RatioMode)} options={[{ value: "none", label: "Keep the shape" }, { value: "crop", label: "Crop to a ratio" }, { value: "pad", label: "Add borders to reach a ratio" }]} />
          {mode !== "none" && (
            <>
              <Select id="tr-ratio" label="Ratio" value={ratioId} onChange={setRatioId} options={RATIOS.filter((r) => r.r).map((r) => ({ value: r.id, label: r.label }))} />
              {mode === "crop" ? (
                <Select id="tr-focus" label="Keep" value={focus} onChange={setFocus} options={[{ value: "center", label: "The centre" }, { value: "top", label: "The top" }, { value: "bottom", label: "The bottom" }, { value: "left", label: "The left side" }, { value: "right", label: "The right side" }]} />
              ) : (
                <ColorField id="tr-bg" label="Border colour" value={bg} onChange={setBg} />
              )}
            </>
          )}
          <Select id="tr-format" label="Save as" value={format} onChange={(v) => setFormat(v as "keep" | ExportFormat)} options={[{ value: "keep", label: "Same format (PNG for GIF, BMP…)" }, { value: "jpeg", label: "JPG" }, { value: "png", label: "PNG" }, { value: "webp", label: "WebP" }]} />
          {format !== "png" && <Slider id="tr-q" label="Quality" value={quality} min={40} max={100} suffix="%" onChange={setQuality} />}
          <button type="button" className={`${BTN_PRIMARY} h-11 w-full justify-center`} disabled={!items.length || !!progress} onClick={run}>
            <Icon name="play_arrow" size={18} />
            {progress ? `Processing ${progress[0] + 1} of ${progress[1]}…` : items.length ? `Process ${items.length} image${items.length === 1 ? "" : "s"}` : "Process images"}
          </button>
          <Hint>Photos are turned upright from their camera orientation first, so every image starts the right way up.</Hint>
        </section>
        <section className={`${CARD} p-3 sm:p-5 space-y-4 min-w-0`} aria-label="Images">
          {preview && (
            <div>
              <p className="mb-2 text-label-md text-on-surface-variant">Preview of the first image</p>
              <CanvasView canvas={preview} label="Preview of the first image with these settings" className="max-h-72" />
            </div>
          )}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-body-lg font-medium text-on-surface">{items.length ? `${items.length} image${items.length === 1 ? "" : "s"}` : "No images yet"}</h3>
            <div className="flex flex-wrap gap-2">
              {items.length > 0 && !progress && (
                <button type="button" className={BTN} onClick={() => setItems([])}>
                  <Icon name="delete_sweep" size={16} />
                  Clear
                </button>
              )}
              <button type="button" className={BTN_PRIMARY} disabled={!done.length || !!progress} onClick={zipAll}>
                <Icon name="folder_zip" size={16} />
                Download all (ZIP)
              </button>
            </div>
          </div>
          {items.length ? (
            <ul className="divide-y divide-[var(--line)] max-h-[460px] overflow-auto">
              {items.map((it) => (
                <li key={it.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 py-2">
                  <span className="min-w-0 flex-1 font-mono text-[13px] text-on-surface break-all">{it.out?.name ?? it.file.name}</span>
                  {it.error ? (
                    <span className="text-label-sm text-error">{it.error}</span>
                  ) : it.out ? (
                    <>
                      <span className="text-label-sm text-on-surface-variant tabular-nums whitespace-nowrap">
                        {it.out.w}×{it.out.h} · {formatBytes(it.out.blob.size)}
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
            <p className="text-body-md text-on-surface-variant">Add images; the same settings are applied to every one.</p>
          )}
        </section>
      </div>
    </div>
  );
}
