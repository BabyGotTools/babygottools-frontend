"use client";

/** Shared pieces for the Image tools: load one image (full size + a small preview copy), show pixels, export. */
import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import Icon from "@/components/common/Icon";
import { BTN, BTN_PRIMARY, CARD, ColorField, Select, Slider, downloadBlob } from "../../design/components/ui";
import type { Px } from "../effects";

/** Larger images are scaled down on load so the browser doesn't run out of memory. */
export const MAX_PIXELS = 36_000_000;
/** Long side of the live preview copy. */
export const PREVIEW_SIDE = 1100;

export interface Loaded {
  name: string;
  /** Original size (before any memory cap). */
  natural: [number, number];
  full: Px;
  preview: Px;
  /** preview width / full width. */
  scale: number;
  bitmap: ImageBitmap | HTMLCanvasElement;
  capped: boolean;
}

export function pxFromCanvas(c: HTMLCanvasElement): Px {
  const ctx = c.getContext("2d", { willReadFrequently: true })!;
  const d = ctx.getImageData(0, 0, c.width, c.height);
  return { data: d.data, width: d.width, height: d.height };
}

export function canvasFromPx(p: Px, target?: HTMLCanvasElement): HTMLCanvasElement {
  const c = target ?? document.createElement("canvas");
  c.width = p.width;
  c.height = p.height;
  const ctx = c.getContext("2d")!;
  ctx.putImageData(new ImageData(new Uint8ClampedArray(p.data), p.width, p.height), 0, 0);
  return c;
}

/** Draw any image source into a new canvas at the given size. */
export function drawToCanvas(src: CanvasImageSource, w: number, h: number): HTMLCanvasElement {
  const c = document.createElement("canvas");
  c.width = Math.max(1, Math.round(w));
  c.height = Math.max(1, Math.round(h));
  const ctx = c.getContext("2d", { willReadFrequently: true })!;
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(src, 0, 0, c.width, c.height);
  return c;
}

/** A made-up landscape (sky, sun, hills, a few shapes) so every tool can be tried without a photo. */
export function sampleCanvas(w = 1200, h = 800): HTMLCanvasElement {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const g = c.getContext("2d")!;
  const sky = g.createLinearGradient(0, 0, 0, h * 0.7);
  sky.addColorStop(0, "#1d4ed8");
  sky.addColorStop(0.55, "#f472b6");
  sky.addColorStop(1, "#fde68a");
  g.fillStyle = sky;
  g.fillRect(0, 0, w, h);
  g.fillStyle = "#fff7d6";
  g.beginPath();
  g.arc(w * 0.68, h * 0.42, h * 0.13, 0, Math.PI * 2);
  g.fill();
  const hill = (y: number, amp: number, color: string, phase: number) => {
    g.fillStyle = color;
    g.beginPath();
    g.moveTo(0, h);
    for (let x = 0; x <= w; x += 8) g.lineTo(x, y + Math.sin(x / (w / 5) + phase) * amp + Math.sin(x / (w / 13) + phase * 2) * amp * 0.3);
    g.lineTo(w, h);
    g.fill();
  };
  hill(h * 0.62, h * 0.05, "#7c3aed", 0.5);
  hill(h * 0.72, h * 0.04, "#047857", 2.1);
  hill(h * 0.84, h * 0.03, "#064e3b", 4);
  g.fillStyle = "#0f172a";
  for (let i = 0; i < 7; i++) {
    const x = w * (0.08 + i * 0.045), y = h * (0.82 - (i % 3) * 0.015);
    g.beginPath();
    g.moveTo(x, y - h * 0.12);
    g.lineTo(x - h * 0.035, y);
    g.lineTo(x + h * 0.035, y);
    g.fill();
  }
  g.fillStyle = "rgba(255,255,255,0.85)";
  g.font = `600 ${Math.round(h * 0.06)}px Arial, sans-serif`;
  g.fillText("Sample", w * 0.06, h * 0.14);
  return c;
}

export async function loadImage(file: File | Blob, name = "image"): Promise<Loaded> {
  let bitmap: ImageBitmap | HTMLCanvasElement;
  try {
    bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
  } catch {
    throw new Error("This browser can't open this image. HEIC and camera RAW files usually can't be opened; convert them to JPG first.");
  }
  return fromSource(bitmap, name);
}

export function fromSource(bitmap: ImageBitmap | HTMLCanvasElement, name: string): Loaded {
  const natural: [number, number] = [bitmap.width, bitmap.height];
  let [w, h] = natural;
  const capped = w * h > MAX_PIXELS;
  if (capped) {
    const k = Math.sqrt(MAX_PIXELS / (w * h));
    w = Math.floor(w * k);
    h = Math.floor(h * k);
  }
  const full = pxFromCanvas(drawToCanvas(bitmap, w, h));
  const scale = Math.min(1, PREVIEW_SIDE / Math.max(w, h));
  const preview = scale < 1 ? pxFromCanvas(drawToCanvas(bitmap, Math.max(1, Math.round(w * scale)), Math.max(1, Math.round(h * scale)))) : full;
  return { name, natural, full, preview, scale: preview.width / full.width, bitmap, capped };
}

export const baseName = (name: string) => name.replace(/\.[^./\\]+$/, "") || "image";

/** One image picked by the user (or the sample). */
export function useSingleImage() {
  const [img, setImg] = useState<Loaded | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const load = useCallback(async (f: File) => {
    setBusy(true);
    setError(null);
    try {
      setImg(await loadImage(f, f.name));
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  }, []);
  const sample = useCallback(() => {
    setError(null);
    setImg(fromSource(sampleCanvas(), "sample.png"));
  }, []);
  return { img, setImg, error, setError, busy, load, sample, clear: () => setImg(null) };
}

/** Drop zone for one image, with a "use a sample" button. */
export function ImageDrop({ onFile, onSample, title = "Drop an image or click to choose", subtitle = "JPG, PNG, WebP, GIF, BMP or AVIF. It stays on this device.", multiple = false, onFiles, accept = "image/*" }: { onFile?: (f: File) => void; onFiles?: (f: File[]) => void; onSample?: () => void; title?: string; subtitle?: string; multiple?: boolean; accept?: string }) {
  const [over, setOver] = useState(false);
  const give = (list: FileList | null | undefined) => {
    if (!list?.length) return;
    const files = [...list];
    if (onFiles) onFiles(files);
    else if (onFile) onFile(files[0]);
  };
  return (
    <div
      onDragOver={(e) => {
        e.preventDefault();
        setOver(true);
      }}
      onDragLeave={() => setOver(false)}
      onDrop={(e) => {
        e.preventDefault();
        setOver(false);
        give(e.dataTransfer.files);
      }}
      className={`${CARD} flex flex-col sm:flex-row items-center gap-4 p-5 border-2 border-dashed transition-colors ${over ? "border-on-surface" : "border-transparent"}`}
    >
      <label className="flex flex-1 min-w-0 flex-col sm:flex-row items-center gap-4 cursor-pointer">
        <span className="h-14 w-14 shrink-0 rounded-xl bg-surface-container-low inline-flex items-center justify-center">
          <Icon name="add_photo_alternate" size={26} className="text-on-surface-variant" />
        </span>
        <span className="text-center sm:text-left min-w-0">
          <span className="block text-body-lg text-on-surface break-words">{title}</span>
          <span className="block text-body-sm text-on-surface-variant">{subtitle}</span>
        </span>
        <input
          type="file"
          accept={accept}
          multiple={multiple}
          className="sr-only"
          onChange={(e) => {
            give(e.target.files);
            e.target.value = "";
          }}
        />
      </label>
      {onSample && (
        <button type="button" className={BTN} onClick={onSample}>
          <Icon name="image" size={16} />
          Use a sample image
        </button>
      )}
    </div>
  );
}

/** Checkerboard behind transparent pixels (same as the SVG tools). */
export const CHECKER_STYLE = { background: "repeating-conic-gradient(var(--c-sc-high) 0 25%, var(--c-sc-lowest) 0 50%) 0 0 / 16px 16px" };

/** Shows pixels on a canvas that fits its box; transparent areas show a checkerboard. */
export function PxView({ px, label, className = "" }: { px: Px | null; label: string; className?: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    if (ref.current && px) canvasFromPx(px, ref.current);
  }, [px]);
  if (!px) return null;
  return <canvas ref={ref} role="img" aria-label={label} style={CHECKER_STYLE} className={`block max-w-full h-auto max-h-[70vh] mx-auto rounded-lg ${className}`} />;
}

/** Shows an existing canvas element (for tools that draw directly). */
export function CanvasView({ canvas, label, className = "" }: { canvas: HTMLCanvasElement | null; label: string; className?: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const t = ref.current;
    if (!t || !canvas) return;
    t.width = canvas.width;
    t.height = canvas.height;
    t.getContext("2d")!.drawImage(canvas, 0, 0);
  }, [canvas]);
  if (!canvas) return null;
  return <canvas ref={ref} role="img" aria-label={label} style={CHECKER_STYLE} className={`block max-w-full h-auto max-h-[70vh] mx-auto rounded-lg ${className}`} />;
}

export type ExportFormat = "png" | "jpeg" | "webp" | "avif";
export const EXPORT_EXT: Record<ExportFormat, string> = { png: "png", jpeg: "jpg", webp: "webp", avif: "avif" };

/** Encode a canvas; JPEG gets a solid background since it has no transparency. */
export async function encode(canvas: HTMLCanvasElement, format: ExportFormat, quality = 0.9, background = "#ffffff"): Promise<Blob> {
  let src = canvas;
  if (format === "jpeg") {
    src = document.createElement("canvas");
    src.width = canvas.width;
    src.height = canvas.height;
    const g = src.getContext("2d")!;
    g.fillStyle = background;
    g.fillRect(0, 0, src.width, src.height);
    g.drawImage(canvas, 0, 0);
  }
  const { encodeCanvas } = await import("@/features/image-tools/engines/imageEngine");
  return encodeCanvas(src, format, quality);
}

/** Format, quality and a download button. `render` makes the full-size result when clicked. */
export function ExportBar({ render, name, defaultFormat = "png", formats = ["png", "jpeg", "webp"], disabled, extra }: { render: () => Promise<HTMLCanvasElement> | HTMLCanvasElement; name: string; defaultFormat?: ExportFormat; formats?: ExportFormat[]; disabled?: boolean; extra?: ReactNode }) {
  const [format, setFormat] = useState<ExportFormat>(defaultFormat);
  const [quality, setQuality] = useState(90);
  const [bg, setBg] = useState("#ffffff");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const go = async () => {
    setBusy(true);
    setErr(null);
    await new Promise((r) => setTimeout(r, 30));
    try {
      const c = await render();
      const blob = await encode(c, format, quality / 100, bg);
      downloadBlob(blob, `${baseName(name)}.${EXPORT_EXT[format]}`);
    } catch (e) {
      setErr(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  };
  const labels: Record<ExportFormat, string> = { png: "PNG (keeps transparency)", jpeg: "JPEG", webp: "WebP", avif: "AVIF" };
  return (
    <div className="space-y-4">
      {formats.length > 1 && <Select id="ex-format" label="Save as" value={format} onChange={(v) => setFormat(v as ExportFormat)} options={formats.map((f) => ({ value: f, label: labels[f] }))} />}
      {format !== "png" && <Slider id="ex-q" label="Quality" value={quality} min={30} max={100} suffix="%" onChange={setQuality} />}
      {format === "jpeg" && <ColorField id="ex-bg" label="Fill transparent areas with" value={bg} onChange={setBg} />}
      {extra}
      <button type="button" className={`${BTN_PRIMARY} h-11 w-full justify-center`} disabled={disabled || busy} onClick={go}>
        <Icon name="download" size={18} />
        {busy ? "Preparing…" : `Download ${format === "jpeg" ? "JPG" : format.toUpperCase()}`}
      </button>
      {err && (
        <p role="alert" className="text-label-sm text-error">
          {err}
        </p>
      )}
    </div>
  );
}

/** "1200 × 800 px" with an optional note that the image was scaled down to fit in memory. */
export function SizeNote({ img }: { img: Loaded }) {
  return (
    <p className="text-label-sm text-on-surface-variant tabular-nums">
      {img.name} · {img.natural[0]} × {img.natural[1]} px
      {img.capped && ` · scaled to ${img.full.width} × ${img.full.height} px to fit in memory`}
    </p>
  );
}

/** Wait for the next paint (so "Working…" shows before a heavy step). */
export const nextFrame = () => new Promise<void>((r) => requestAnimationFrame(() => setTimeout(r, 0)));
