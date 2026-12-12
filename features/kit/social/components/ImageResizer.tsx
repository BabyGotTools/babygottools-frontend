"use client";

import { useEffect, useRef, useState } from "react";
import Icon from "@/components/common/Icon";
import { BTN, BTN_PRIMARY, CARD, ColorField, ErrorNote, FileDrop, Hint, Select, Slider, Toggle, downloadBlob } from "../../design/components/ui";
import { canvasBlob, drawContain, drawCover, readImage } from "../draw";
import { PRESETS, type Preset } from "../presets";
import { Preview } from "./shared";

type Fit = "crop" | "blur" | "colour";

interface Settings {
  fit: Fit;
  focusX: number;
  focusY: number;
  zoom: number;
  colour: string;
}

function render(canvas: HTMLCanvasElement, img: ImageBitmap, p: Preset, s: Settings) {
  canvas.width = p.w;
  canvas.height = p.h;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  ctx.imageSmoothingQuality = "high";
  if (s.fit === "crop") {
    drawCover(ctx, img, p.w, p.h, s.focusX, s.focusY, s.zoom);
    return;
  }
  if (s.fit === "blur") {
    ctx.save();
    ctx.filter = `blur(${Math.round(Math.max(p.w, p.h) / 40)}px) brightness(0.8)`;
    // Draw a little larger than the canvas so the blurred edges don't fade to transparent.
    const pad = Math.max(p.w, p.h) / 20;
    ctx.translate(-pad, -pad);
    drawCover(ctx, img, p.w + pad * 2, p.h + pad * 2, 50, 50, 1);
    ctx.restore();
  } else {
    ctx.fillStyle = s.colour;
    ctx.fillRect(0, 0, p.w, p.h);
  }
  drawContain(ctx, img, p.w, p.h);
}

function Card({ img, preset, s, guides, format, onError }: { img: ImageBitmap; preset: Preset; s: Settings; guides: boolean; format: "image/png" | "image/jpeg"; onError: (m: string) => void }) {
  const ref = useRef<HTMLCanvasElement | null>(null);
  useEffect(() => {
    if (ref.current) render(ref.current, img, preset, s);
  }, [img, preset, s]);
  const save = async () => {
    try {
      if (ref.current) downloadBlob(await canvasBlob(ref.current, format), fileName(preset, format));
    } catch (e) {
      onError(e instanceof Error ? e.message : String(e));
    }
  };
  return (
    <figure className={`${CARD} p-3 space-y-2 min-w-0`}>
      <Preview preset={preset} canvasRef={ref} guides={guides} label={`${preset.platform} ${preset.label}, ${preset.w} by ${preset.h}`} />
      <figcaption className="flex items-center justify-between gap-2">
        <span className="min-w-0 text-body-sm text-on-surface">
          <span className="block font-medium truncate">{preset.platform} · {preset.label}</span>
          <span className="block text-on-surface-variant">{preset.w} × {preset.h}</span>
        </span>
        <button type="button" className={BTN} onClick={save} aria-label={`Download ${preset.platform} ${preset.label}`}>
          <Icon name="download" size={16} />
          Save
        </button>
      </figcaption>
    </figure>
  );
}

const fileName = (p: Preset, format: string) => `${p.id}-${p.w}x${p.h}.${format === "image/png" ? "png" : "jpg"}`;

const DEFAULT_SIZES = ["instagram-square", "instagram-story", "x-post", "linkedin-post", "og-image"];

/** One photo, cropped or fitted to several platform sizes at once. */
export default function SocialImageResizer() {
  const [img, setImg] = useState<ImageBitmap | null>(null);
  const [name, setName] = useState("");
  const [chosen, setChosen] = useState<string[]>(DEFAULT_SIZES);
  const [s, setS] = useState<Settings>({ fit: "crop", focusX: 50, focusY: 50, zoom: 1, colour: "#ffffff" });
  const [guides, setGuides] = useState(true);
  const [format, setFormat] = useState<"image/png" | "image/jpeg">("image/jpeg");
  const [error, setError] = useState<string | null>(null);
  const [zipping, setZipping] = useState(false);
  const set = (patch: Partial<Settings>) => setS((cur) => ({ ...cur, ...patch }));

  const pick = async (file: File) => {
    setError(null);
    try {
      const b = await readImage(file);
      img?.close();
      setImg(b);
      setName(file.name);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    }
  };

  const toggle = (id: string, on: boolean) => setChosen((cur) => (on ? PRESETS.filter((p) => p.id === id || cur.includes(p.id)).map((p) => p.id) : cur.filter((x) => x !== id)));
  const presets = PRESETS.filter((p) => chosen.includes(p.id));

  const zipAll = async () => {
    if (!img || !presets.length) return;
    setZipping(true);
    setError(null);
    try {
      const { zipSync } = await import("fflate");
      const files: Record<string, Uint8Array> = {};
      const canvas = document.createElement("canvas");
      for (const p of presets) {
        render(canvas, img, p, s);
        files[fileName(p, format)] = new Uint8Array(await (await canvasBlob(canvas, format)).arrayBuffer());
      }
      const zip = zipSync(files, { level: 0 });
      downloadBlob(new Blob([zip.slice().buffer], { type: "application/zip" }), "social-images.zip");
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setZipping(false);
    }
  };

  return (
    <div className="space-y-5">
      <FileDrop accept="image/*" onFile={pick} icon="add_photo_alternate" title={name || "Choose a photo or drop it here"} subtitle="JPG, PNG, WebP or GIF. It's resized on this device and never uploaded." />
      {error && <ErrorNote>{error}</ErrorNote>}

      <div className="grid gap-5 lg:grid-cols-[minmax(0,320px)_minmax(0,1fr)] lg:items-start">
        <div className="min-w-0 space-y-4">
          <section className={`${CARD} p-5 space-y-4`} aria-label="How to fit">
            <Select
              id="sr-fit"
              label="Fit"
              value={s.fit}
              onChange={(v) => set({ fit: v as Fit })}
              options={[
                { value: "crop", label: "Fill and crop" },
                { value: "blur", label: "Whole photo on a blurred copy" },
                { value: "colour", label: "Whole photo on a colour" },
              ]}
            />
            {s.fit === "crop" && (
              <>
                <Slider id="sr-zoom" label="Zoom" value={s.zoom} min={1} max={3} step={0.05} suffix="×" onChange={(v) => set({ zoom: v })} />
                <Slider id="sr-fx" label="Horizontal position" value={s.focusX} min={0} max={100} suffix="%" onChange={(v) => set({ focusX: v })} hint="0 keeps the left edge, 100 the right." />
                <Slider id="sr-fy" label="Vertical position" value={s.focusY} min={0} max={100} suffix="%" onChange={(v) => set({ focusY: v })} hint="0 keeps the top, 100 the bottom." />
              </>
            )}
            {s.fit === "colour" && <ColorField id="sr-colour" label="Background colour" value={s.colour} onChange={(v) => set({ colour: v })} />}
            <Select id="sr-format" label="Format" value={format} onChange={(v) => setFormat(v as typeof format)} options={[{ value: "image/jpeg", label: "JPEG (smaller files)" }, { value: "image/png", label: "PNG (exact, larger)" }]} />
            <Toggle id="sr-guides" label="Show safe-area guides" checked={guides} onChange={setGuides} />
          </section>
          <fieldset className={`${CARD} p-5`}>
            <legend className="sr-only">Sizes</legend>
            <span aria-hidden="true" className="block mb-1 text-label-md font-medium text-on-surface">Sizes</span>
            {PRESETS.map((p) => (
              <Toggle key={p.id} id={`sr-p-${p.id}`} label={`${p.platform} · ${p.label} (${p.w} × ${p.h})`} checked={chosen.includes(p.id)} onChange={(on) => toggle(p.id, on)} />
            ))}
          </fieldset>
        </div>

        <div className="min-w-0 space-y-4">
          <div className="flex flex-wrap items-center gap-3">
            <button type="button" className={`${BTN_PRIMARY} h-11`} onClick={zipAll} disabled={!img || !presets.length || zipping}>
              <Icon name="folder_zip" size={18} />
              {zipping ? "Making ZIP…" : `Download all (${presets.length}) as ZIP`}
            </button>
            {guides && <Hint>Guides show on the previews only.</Hint>}
          </div>
          {!img ? (
            <p className={`${CARD} p-5 text-body-md text-on-surface-variant`}>Choose a photo to see it at every size you&apos;ve ticked.</p>
          ) : !presets.length ? (
            <p className={`${CARD} p-5 text-body-md text-on-surface-variant`}>Tick at least one size.</p>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2 items-start">
              {presets.map((p) => (
                <Card key={p.id} img={img} preset={p} s={s} guides={guides} format={format} onError={setError} />
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
