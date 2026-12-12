"use client";

import { useState } from "react";
import Icon from "@/components/common/Icon";
import { BTN, BTN_PRIMARY, CARD, ColorField, ErrorNote, Hint, INPUT, Label, Select, Slider, Toggle, downloadBlob } from "../../design/components/ui";
import { formatBytes } from "../folder";
import { fitSize, outputName, type ResizeMode } from "../images";
import { FilesDrop, type Picked } from "./pick";

type Format = "keep" | "image/jpeg" | "image/png" | "image/webp";

interface Done {
  path: string;
  name: string;
  before: number;
  after: number;
  from: [number, number];
  to: [number, number];
  blob: Blob | null;
  error?: string;
}

const IMAGE_RE = /\.(jpe?g|png|webp|gif|bmp|avif|ico)$/i;

/** Resize, convert and compress many images at once, then download them as a ZIP. */
export default function BatchImages() {
  const [items, setItems] = useState<Picked[]>([]);
  const [mode, setMode] = useState<ResizeMode>("fit");
  const [w, setW] = useState(1600);
  const [h, setH] = useState(1600);
  const [percent, setPercent] = useState(50);
  const [enlarge, setEnlarge] = useState(false);
  const [format, setFormat] = useState<Format>("image/jpeg");
  const [quality, setQuality] = useState(82);
  const [bg, setBg] = useState("#ffffff");
  const [suffix, setSuffix] = useState("");
  const [done, setDone] = useState<Done[]>([]);
  const [progress, setProgress] = useState<[number, number] | null>(null);
  const [error, setError] = useState<string | null>(null);

  const add = (got: Picked[]) => {
    const images = got.filter((g) => g.file.type.startsWith("image/") || IMAGE_RE.test(g.path));
    if (images.length < got.length) setError(`${got.length - images.length} file${got.length - images.length === 1 ? " wasn't an image and was" : "s weren't images and were"} skipped.`);
    else setError(null);
    setDone([]);
    setItems((cur) => [...cur, ...images.filter((g) => !cur.some((c) => c.path === g.path))]);
  };

  const process = async () => {
    setDone([]);
    setError(null);
    const out: Done[] = [];
    const canvas = document.createElement("canvas");
    const ctx = canvas.getContext("2d");
    if (!ctx) return setError("Your browser couldn't create a drawing surface.");
    for (let i = 0; i < items.length; i++) {
      setProgress([i, items.length]);
      const p = items[i];
      const type = format === "keep" ? (["image/jpeg", "image/png", "image/webp"].includes(p.file.type) ? p.file.type : "image/png") : format;
      try {
        const img = await createImageBitmap(p.file, { imageOrientation: "from-image" });
        const [tw, th] = fitSize(img.width, img.height, { mode, w, h, percent, enlarge });
        canvas.width = tw;
        canvas.height = th;
        ctx.clearRect(0, 0, tw, th);
        if (type === "image/jpeg") {
          ctx.fillStyle = bg;
          ctx.fillRect(0, 0, tw, th);
        }
        ctx.imageSmoothingQuality = "high";
        ctx.drawImage(img, 0, 0, tw, th);
        const blob = await new Promise<Blob | null>((ok) => canvas.toBlob(ok, type, quality / 100));
        if (!blob) throw new Error("the browser couldn't encode it");
        out.push({ path: p.path, name: outputName(p.path, type, suffix), before: p.file.size, after: blob.size, from: [img.width, img.height], to: [tw, th], blob });
        img.close();
      } catch (e) {
        out.push({ path: p.path, name: p.path, before: p.file.size, after: 0, from: [0, 0], to: [0, 0], blob: null, error: /decode|source|state/i.test(String(e)) ? "This browser can't open this image (HEIC and RAW often can't be)." : String(e instanceof Error ? e.message : e) });
      }
      setDone([...out]);
    }
    setProgress(null);
  };

  const zip = async () => {
    const { zipSync } = await import("fflate");
    const data: Record<string, [Uint8Array, { level: 0 }]> = {};
    for (const d of done) if (d.blob) data[d.name] = [new Uint8Array(await d.blob.arrayBuffer()), { level: 0 }];
    const z = zipSync(data);
    downloadBlob(new Blob([z.slice().buffer], { type: "application/zip" }), "images.zip");
  };

  const ok = done.filter((d) => d.blob);
  const before = ok.reduce((s, d) => s + d.before, 0);
  const after = ok.reduce((s, d) => s + d.after, 0);

  return (
    <div className="space-y-5">
      <FilesDrop accept="image/*" onFiles={add} icon="photo_library" title="Drop images or a folder of images" subtitle="JPG, PNG, WebP, GIF, BMP and AVIF. Processed on this device; nothing is uploaded." />
      {error && <ErrorNote>{error}</ErrorNote>}
      <div className="grid gap-5 lg:grid-cols-[minmax(0,340px)_minmax(0,1fr)] lg:items-start">
        <section className={`${CARD} p-5 space-y-4`} aria-label="Settings">
          <Select
            id="bi-mode"
            label="Resize"
            value={mode}
            onChange={(v) => setMode(v as ResizeMode)}
            options={[
              { value: "none", label: "Keep the size" },
              { value: "fit", label: "Fit inside a box" },
              { value: "width", label: "Set the width" },
              { value: "height", label: "Set the height" },
              { value: "percent", label: "Scale by a percentage" },
            ]}
          />
          {(mode === "fit" || mode === "width" || mode === "height") && (
            <div className="grid grid-cols-2 gap-4">
              {mode !== "height" && (
                <div>
                  <Label htmlFor="bi-w">Width (px)</Label>
                  <input id="bi-w" type="number" min={1} className={INPUT} value={w} onChange={(e) => setW(Math.max(1, Number(e.target.value) || 1))} />
                </div>
              )}
              {mode !== "width" && (
                <div>
                  <Label htmlFor="bi-h">Height (px)</Label>
                  <input id="bi-h" type="number" min={1} className={INPUT} value={h} onChange={(e) => setH(Math.max(1, Number(e.target.value) || 1))} />
                </div>
              )}
            </div>
          )}
          {mode === "percent" && <Slider id="bi-pct" label="Scale" value={percent} min={5} max={200} step={5} suffix="%" onChange={setPercent} />}
          {mode !== "none" && mode !== "percent" && <Toggle id="bi-up" label="Enlarge images smaller than this" checked={enlarge} onChange={setEnlarge} />}
          <Select
            id="bi-format"
            label="Save as"
            value={format}
            onChange={(v) => setFormat(v as Format)}
            options={[
              { value: "image/jpeg", label: "JPEG" },
              { value: "image/webp", label: "WebP" },
              { value: "image/png", label: "PNG" },
              { value: "keep", label: "Same format (PNG for GIF, BMP…)" },
            ]}
          />
          {format !== "image/png" && <Slider id="bi-q" label="Quality" value={quality} min={30} max={100} suffix="%" onChange={setQuality} hint="80–85% is hard to tell from the original and much smaller." />}
          {format === "image/jpeg" && <ColorField id="bi-bg" label="Fill transparent areas with" value={bg} onChange={setBg} />}
          <div>
            <Label htmlFor="bi-suffix">Add to file names</Label>
            <input id="bi-suffix" className={INPUT} placeholder="e.g. -small" value={suffix} onChange={(e) => setSuffix(e.target.value)} />
          </div>
          <button type="button" className={`${BTN_PRIMARY} h-11 w-full justify-center`} disabled={!items.length || !!progress} onClick={process}>
            <Icon name="play_arrow" size={18} />
            {progress ? `Processing ${progress[0] + 1} of ${progress[1]}…` : `Process ${items.length} image${items.length === 1 ? "" : "s"}`}
          </button>
          <Hint>Photos are turned upright and their metadata (including GPS location) is removed, because each image is redrawn.</Hint>
        </section>

        <section className={`${CARD} p-3 sm:p-5 space-y-3 min-w-0`} aria-label="Images">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-body-lg font-medium text-on-surface">
              {ok.length ? `${formatBytes(before)} → ${formatBytes(after)} (${before ? Math.round((1 - after / before) * 100) : 0}% smaller)` : `${items.length} image${items.length === 1 ? "" : "s"}`}
            </h3>
            <div className="flex flex-wrap gap-2">
              {items.length > 0 && !progress && (
                <button type="button" className={BTN} onClick={() => (setItems([]), setDone([]))}>
                  <Icon name="delete_sweep" size={16} />
                  Clear
                </button>
              )}
              <button type="button" className={BTN_PRIMARY} disabled={!ok.length || !!progress} onClick={zip}>
                <Icon name="folder_zip" size={16} />
                Download all (ZIP)
              </button>
            </div>
          </div>
          {items.length ? (
            <ul className="divide-y divide-[var(--line)] max-h-[560px] overflow-auto">
              {items.slice(0, 500).map((p) => {
                const d = done.find((x) => x.path === p.path);
                return (
                  <li key={p.path} className="flex flex-wrap items-center gap-x-3 gap-y-1 py-2">
                    <span className="min-w-0 flex-1 font-mono text-[13px] text-on-surface break-all">{d?.name ?? p.path}</span>
                    {d?.error ? (
                      <span className="text-label-sm text-error">{d.error}</span>
                    ) : d ? (
                      <>
                        <span className="text-label-sm text-on-surface-variant tabular-nums whitespace-nowrap">
                          {d.from.join("×")} → {d.to.join("×")} · {formatBytes(d.before)} → {formatBytes(d.after)}
                        </span>
                        <button type="button" className={BTN} aria-label={`Download ${d.name}`} onClick={() => d.blob && downloadBlob(d.blob, d.name.split("/").pop()!)}>
                          <Icon name="download" size={16} />
                        </button>
                      </>
                    ) : (
                      <span className="text-label-sm text-on-surface-variant tabular-nums">{formatBytes(p.file.size)}</span>
                    )}
                  </li>
                );
              })}
            </ul>
          ) : (
            <p className="text-body-md text-on-surface-variant">Add images to start. Settings apply to every image.</p>
          )}
        </section>
      </div>
    </div>
  );
}
