"use client";

import { useEffect, useMemo, useState } from "react";
import Icon from "@/components/common/Icon";
import { BTN, BTN_PRIMARY, CARD, ColorField, FileDrop, Hint, INPUT, Label, Select, Slider, Toggle, downloadBlob } from "../../design/components/ui";
import { formatBytes } from "../../files/folder";
import { FONTS, loadSocialFonts, type FontId } from "../../social/draw";
import { LAYER_DEFAULTS, drawLayer, layoutLayer, type TextLayer } from "../textdraw";
import { CanvasView, EXPORT_EXT, ImageDrop, encode, sampleCanvas, type ExportFormat } from "./shared";

type Place = "tl" | "tc" | "tr" | "ml" | "mc" | "mr" | "bl" | "bc" | "br" | "tile";
const PLACES: { value: Place; label: string }[] = [
  { value: "br", label: "Bottom right" },
  { value: "bl", label: "Bottom left" },
  { value: "bc", label: "Bottom centre" },
  { value: "tr", label: "Top right" },
  { value: "tl", label: "Top left" },
  { value: "tc", label: "Top centre" },
  { value: "mc", label: "Centre" },
  { value: "ml", label: "Middle left" },
  { value: "mr", label: "Middle right" },
  { value: "tile", label: "Repeated across the image" },
];

export interface MarkOptions {
  kind: "text" | "logo";
  text: string;
  font: FontId;
  bold: boolean;
  /** % of image width. */
  size: number;
  color: string;
  shadow: boolean;
  place: Place;
  /** % of image width. */
  margin: number;
  opacity: number;
  /** Rotation for repeated marks. */
  angle: number;
  /** Gap between repeated marks, as a multiple of the mark size. */
  spacing: number;
}

/** Stamp a text or logo watermark onto a canvas (in place). */
export function stamp(src: HTMLCanvasElement, o: MarkOptions, logo: ImageBitmap | null): HTMLCanvasElement {
  const c = document.createElement("canvas");
  c.width = src.width;
  c.height = src.height;
  const g = c.getContext("2d")!;
  g.drawImage(src, 0, 0);
  const W = c.width, H = c.height;
  const m = (o.margin / 100) * W;
  const layer: TextLayer = { ...LAYER_DEFAULTS, text: o.text, font: o.font, bold: o.bold, size: o.size, color: o.color, shadow: o.shadow, strokeWidth: 0, width: 0.95, opacity: o.opacity, rotate: 0 };
  // Size of one mark in pixels.
  let mw = 0, mh = 0;
  if (o.kind === "logo" && logo) {
    mw = (o.size / 100) * W;
    mh = (mw / logo.width) * logo.height;
  } else {
    const t = layoutLayer(g, layer, W);
    mw = t.textW;
    mh = t.textH;
  }
  if (!mw || !mh) return c;

  const drawAt = (cx: number, cy: number, rot: number) => {
    if (o.kind === "logo" && logo) {
      g.save();
      g.globalAlpha = o.opacity / 100;
      g.translate(cx, cy);
      g.rotate((rot * Math.PI) / 180);
      g.drawImage(logo, -mw / 2, -mh / 2, mw, mh);
      g.restore();
    } else drawLayer(g, { ...layer, x: cx / W, y: cy / H, anchor: "middle", align: "center", rotate: rot }, W, H);
  };

  if (o.place === "tile") {
    const stepX = mw * (1 + o.spacing), stepY = mh * (1 + o.spacing) + mh;
    // Cover the rotated area generously, offsetting every other row.
    const diag = Math.hypot(W, H);
    for (let row = -Math.ceil(diag / stepY), r = 0; row <= Math.ceil(diag / stepY); row++, r++) {
      for (let col = -Math.ceil(diag / stepX); col <= Math.ceil(diag / stepX); col++) {
        const x = W / 2 + col * stepX + (r % 2 ? stepX / 2 : 0);
        const y = H / 2 + row * stepY;
        // Rotate the grid around the centre so rows run along the angle.
        const a = (o.angle * Math.PI) / 180;
        const dx = x - W / 2, dy = y - H / 2;
        const rx = W / 2 + dx * Math.cos(a) - dy * Math.sin(a), ry = H / 2 + dx * Math.sin(a) + dy * Math.cos(a);
        if (rx < -mw || ry < -mh || rx > W + mw || ry > H + mh) continue;
        drawAt(rx, ry, o.angle);
      }
    }
    return c;
  }
  const v = o.place[0], h = o.place[1];
  const cx = h === "l" ? m + mw / 2 : h === "r" ? W - m - mw / 2 : W / 2;
  const cy = v === "t" ? m + mh / 2 : v === "b" ? H - m - mh / 2 : H / 2;
  drawAt(cx, cy, 0);
  return c;
}

interface Item {
  id: number;
  file: File;
  out?: { blob: Blob; name: string };
  error?: string;
}
let ids = 1;

/** Stamp text or a logo across one or many images. */
export default function ImageWatermark() {
  const [items, setItems] = useState<Item[]>([]);
  const [o, setO] = useState<MarkOptions>({ kind: "text", text: "© Your Name", font: "arimo", bold: true, size: 3, color: "#ffffff", shadow: true, place: "br", margin: 3, opacity: 70, angle: -30, spacing: 1.2 });
  const set = <K extends keyof MarkOptions>(k: K, v: MarkOptions[K]) => setO((cur) => ({ ...cur, [k]: v }));
  const [logo, setLogo] = useState<ImageBitmap | null>(null);
  const [logoName, setLogoName] = useState("");
  const [format, setFormat] = useState<"keep" | ExportFormat>("keep");
  const [quality, setQuality] = useState(88);
  const [progress, setProgress] = useState<[number, number] | null>(null);
  const [first, setFirst] = useState<HTMLCanvasElement | null>(null);
  const [fonts, setFonts] = useState(false);
  useEffect(() => {
    loadSocialFonts().catch(() => undefined).finally(() => setFonts(true));
  }, []);

  useEffect(() => {
    const f = items[0]?.file;
    if (!f) return setFirst(null);
    let live = true;
    createImageBitmap(f, { imageOrientation: "from-image" })
      .then((b) => {
        const k = Math.min(1, 1100 / Math.max(b.width, b.height));
        const c = document.createElement("canvas");
        c.width = Math.round(b.width * k);
        c.height = Math.round(b.height * k);
        c.getContext("2d")!.drawImage(b, 0, 0, c.width, c.height);
        if (live) setFirst(c);
      })
      .catch(() => live && setFirst(null));
    return () => {
      live = false;
    };
  }, [items]);
  const preview = useMemo(() => (first && fonts ? stamp(first, o, logo) : null), [first, o, logo, fonts]);

  const add = (files: File[]) => setItems((cur) => [...cur.map((i) => ({ ...i, out: undefined, error: undefined })), ...files.filter((f) => f.type.startsWith("image/") || /\.(jpe?g|png|webp|gif|bmp|avif)$/i.test(f.name)).map((file) => ({ id: ids++, file }))]);
  const addSample = () => {
    sampleCanvas().toBlob((b) => b && add([new File([b], "sample.png", { type: "image/png" })]), "image/png");
  };

  const run = async () => {
    const out = items.map((i) => ({ ...i, out: undefined, error: undefined })) as Item[];
    setItems(out);
    for (let i = 0; i < out.length; i++) {
      setProgress([i, out.length]);
      try {
        const b = await createImageBitmap(out[i].file, { imageOrientation: "from-image" }).catch(() => {
          throw new Error("This browser can't open this file.");
        });
        const c = document.createElement("canvas");
        c.width = b.width;
        c.height = b.height;
        c.getContext("2d")!.drawImage(b, 0, 0);
        b.close();
        const f: ExportFormat = format !== "keep" ? format : out[i].file.type === "image/jpeg" ? "jpeg" : out[i].file.type === "image/webp" ? "webp" : "png";
        const blob = await encode(stamp(c, o, logo), f, quality / 100);
        out[i] = { ...out[i], out: { blob, name: `${out[i].file.name.replace(/\.[^.]+$/, "")}-watermarked.${EXPORT_EXT[f]}` } };
      } catch (e) {
        out[i] = { ...out[i], error: e instanceof Error ? e.message : String(e) };
      }
      setItems([...out]);
    }
    setProgress(null);
  };
  const zipAll = async () => {
    const { zipSync } = await import("fflate");
    const data: Record<string, [Uint8Array, { level: 0 }]> = {};
    for (const it of items) if (it.out) data[it.out.name in data ? `${it.id}-${it.out.name}` : it.out.name] = [new Uint8Array(await it.out.blob.arrayBuffer()), { level: 0 }];
    downloadBlob(new Blob([zipSync(data).slice().buffer], { type: "application/zip" }), "watermarked.zip");
  };
  const done = items.filter((i) => i.out);

  return (
    <div className="space-y-5">
      <ImageDrop multiple onFiles={add} onSample={addSample} title="Drop images or click to choose" subtitle="One or many; the same watermark goes on every image." />
      <div className="grid gap-5 lg:grid-cols-[minmax(0,340px)_minmax(0,1fr)] lg:items-start">
        <section className={`${CARD} p-5 space-y-4`} aria-label="Watermark settings">
          <Select id="wm-kind" label="Watermark" value={o.kind} onChange={(v) => setO((cur) => ({ ...cur, kind: v as "text" | "logo", size: v === "logo" ? 15 : 3 }))} options={[{ value: "text", label: "Text" }, { value: "logo", label: "Logo image" }]} />
          {o.kind === "text" ? (
            <>
              <div>
                <Label htmlFor="wm-text">Text</Label>
                <input id="wm-text" className={INPUT} value={o.text} onChange={(e) => set("text", e.target.value)} />
              </div>
              <Select id="wm-font" label="Font" value={o.font} options={(Object.keys(FONTS) as FontId[]).map((f) => ({ value: f, label: FONTS[f].label }))} onChange={(v) => set("font", v as FontId)} />
              <div className="flex flex-wrap gap-x-5 gap-y-2">
                <Toggle id="wm-bold" label="Bold" checked={o.bold} onChange={(v) => set("bold", v)} />
                <Toggle id="wm-shadow" label="Shadow" checked={o.shadow} onChange={(v) => set("shadow", v)} />
              </div>
              <ColorField id="wm-color" label="Colour" value={o.color} onChange={(v) => set("color", v)} />
            </>
          ) : (
            <>
              <FileDrop accept="image/png,image/svg+xml,image/webp,image/*" icon="image" title={logoName || "Choose a logo"} subtitle="A PNG with a transparent background works best." onFile={async (f) => { try { setLogo(await createImageBitmap(f)); setLogoName(f.name); } catch { setLogoName("That logo couldn't be opened"); } }} />
              {!logo && <Hint>Pick a logo to see it on the preview.</Hint>}
            </>
          )}
          <Slider id="wm-size" label={o.kind === "logo" ? "Logo width" : "Text size"} value={o.size} min={0.5} max={o.kind === "logo" ? 60 : 20} step={0.5} suffix="%" onChange={(v) => set("size", v)} hint="Percent of each image's width, so it looks the same on big and small images." />
          <Slider id="wm-op" label="Opacity" value={o.opacity} min={5} max={100} suffix="%" onChange={(v) => set("opacity", v)} />
          <Select id="wm-place" label="Position" value={o.place} onChange={(v) => set("place", v as Place)} options={PLACES} />
          {o.place === "tile" ? (
            <>
              <Slider id="wm-angle" label="Angle" value={o.angle} min={-90} max={90} suffix="°" onChange={(v) => set("angle", v)} />
              <Slider id="wm-gap" label="Spacing" value={o.spacing} min={0.2} max={4} step={0.1} suffix="×" onChange={(v) => set("spacing", v)} />
            </>
          ) : (
            o.place !== "mc" && <Slider id="wm-margin" label="Distance from the edge" value={o.margin} min={0} max={20} step={0.5} suffix="%" onChange={(v) => set("margin", v)} />
          )}
          <Select id="wm-format" label="Save as" value={format} onChange={(v) => setFormat(v as "keep" | ExportFormat)} options={[{ value: "keep", label: "Same format" }, { value: "jpeg", label: "JPG" }, { value: "png", label: "PNG" }, { value: "webp", label: "WebP" }]} />
          {format !== "png" && <Slider id="wm-q" label="Quality" value={quality} min={40} max={100} suffix="%" onChange={setQuality} />}
          <button type="button" className={`${BTN_PRIMARY} h-11 w-full justify-center`} disabled={!items.length || !!progress || (o.kind === "logo" && !logo)} onClick={run}>
            <Icon name="branding_watermark" size={18} />
            {progress ? `Stamping ${progress[0] + 1} of ${progress[1]}…` : items.length ? `Watermark ${items.length} image${items.length === 1 ? "" : "s"}` : "Watermark images"}
          </button>
        </section>
        <section className={`${CARD} p-3 sm:p-5 space-y-4 min-w-0`} aria-label="Preview and files">
          {preview ? <CanvasView canvas={preview} label="Preview of the first image with the watermark" /> : <p className="text-body-md text-on-surface-variant">Add images to see the watermark on the first one.</p>}
          {items.length > 0 && (
            <>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-body-md font-medium text-on-surface">{items.length} image{items.length === 1 ? "" : "s"}</h3>
                <div className="flex flex-wrap gap-2">
                  {!progress && (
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
              <ul className="divide-y divide-[var(--line)] max-h-[320px] overflow-auto">
                {items.map((it) => (
                  <li key={it.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 py-2">
                    <span className="min-w-0 flex-1 font-mono text-[13px] text-on-surface break-all">{it.out?.name ?? it.file.name}</span>
                    {it.error ? (
                      <span className="text-label-sm text-error">{it.error}</span>
                    ) : it.out ? (
                      <button type="button" className={BTN} onClick={() => it.out && downloadBlob(it.out.blob, it.out.name)}>
                        <Icon name="download" size={16} />
                        {formatBytes(it.out.blob.size)}
                        <span className="sr-only">Download {it.out.name}</span>
                      </button>
                    ) : (
                      <span className="text-label-sm text-on-surface-variant tabular-nums">{formatBytes(it.file.size)}</span>
                    )}
                  </li>
                ))}
              </ul>
            </>
          )}
        </section>
      </div>
    </div>
  );
}
