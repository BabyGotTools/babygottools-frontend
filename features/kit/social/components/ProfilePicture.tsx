"use client";

import { useEffect, useRef, useState } from "react";
import Icon from "@/components/common/Icon";
import { BTN, BTN_PRIMARY, CARD, ColorField, ErrorNote, FileDrop, Hint, Select, Slider, downloadBlob } from "../../design/components/ui";
import { canvasBlob, readImage } from "../draw";

type Shape = "circle" | "rounded" | "square";

export interface AvatarSettings {
  shape: Shape;
  size: number;
  zoom: number;
  /** Offsets as a share of the image, −50…50 %. */
  offsetX: number;
  offsetY: number;
  rotate: number;
  background: string;
  ring: number;
  ringColour: string;
}

/** Draw the avatar onto a size × size canvas. Outside a circle or rounded square stays transparent. */
export function drawAvatar(canvas: HTMLCanvasElement, img: ImageBitmap, s: AvatarSettings) {
  const n = s.size;
  canvas.width = n;
  canvas.height = n;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  ctx.clearRect(0, 0, n, n);
  const ring = (s.ring / 100) * n;
  const inner = n - ring * 2;
  const path = new Path2D();
  const shapePath = (p: Path2D, x: number, w: number) => {
    if (s.shape === "circle") p.arc(x + w / 2, x + w / 2, w / 2, 0, Math.PI * 2);
    else if (s.shape === "rounded") p.roundRect(x, x, w, w, w * 0.22);
    else p.rect(x, x, w, w);
  };
  if (ring > 0) {
    const outer = new Path2D();
    shapePath(outer, 0, n);
    ctx.fillStyle = s.ringColour;
    ctx.fill(outer);
  }
  shapePath(path, ring, inner);
  ctx.save();
  ctx.clip(path);
  ctx.fillStyle = s.background;
  ctx.fillRect(ring, ring, inner, inner);
  // The photo's short side fills the frame at zoom 1.
  const scale = (inner / Math.min(img.width, img.height)) * s.zoom;
  ctx.translate(n / 2 + (s.offsetX / 100) * inner, n / 2 + (s.offsetY / 100) * inner);
  ctx.rotate((s.rotate * Math.PI) / 180);
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(img, (-img.width * scale) / 2, (-img.height * scale) / 2, img.width * scale, img.height * scale);
  ctx.restore();
}

/** Crop a photo into a round or square profile picture. */
export default function ProfilePictureMaker() {
  const [img, setImg] = useState<ImageBitmap | null>(null);
  const [name, setName] = useState("");
  const [s, setS] = useState<AvatarSettings>({ shape: "circle", size: 800, zoom: 1, offsetX: 0, offsetY: 0, rotate: 0, background: "#ffffff", ring: 0, ringColour: "#2563eb" });
  const [format, setFormat] = useState<"image/png" | "image/jpeg">("image/png");
  const [error, setError] = useState<string | null>(null);
  const big = useRef<HTMLCanvasElement | null>(null);
  const small = useRef<HTMLCanvasElement | null>(null);
  const tiny = useRef<HTMLCanvasElement | null>(null);
  const set = (patch: Partial<AvatarSettings>) => setS((cur) => ({ ...cur, ...patch }));

  useEffect(() => {
    if (!img) return;
    if (big.current) drawAvatar(big.current, img, s);
    if (small.current) drawAvatar(small.current, img, { ...s, size: 192 });
    if (tiny.current) drawAvatar(tiny.current, img, { ...s, size: 80 });
  }, [img, s]);

  const pick = async (file: File) => {
    setError(null);
    try {
      const b = await readImage(file);
      img?.close();
      setImg(b);
      setName(file.name);
      set({ zoom: 1, offsetX: 0, offsetY: 0, rotate: 0 });
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    }
  };

  const save = async () => {
    if (!img) return;
    try {
      const c = document.createElement("canvas");
      // JPEG has no transparency, so the corners of a round picture get the background colour.
      drawAvatar(c, img, s);
      let out = c;
      if (format === "image/jpeg" && s.shape !== "square") {
        out = document.createElement("canvas");
        out.width = c.width;
        out.height = c.height;
        const ctx = out.getContext("2d")!;
        ctx.fillStyle = s.background;
        ctx.fillRect(0, 0, out.width, out.height);
        ctx.drawImage(c, 0, 0);
      }
      downloadBlob(await canvasBlob(out, format), `profile-picture-${s.size}.${format === "image/png" ? "png" : "jpg"}`);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    }
  };

  return (
    <div className="space-y-5">
      <FileDrop accept="image/*" onFile={pick} icon="account_circle" title={name || "Choose a photo or drop it here"} subtitle="JPG, PNG, WebP or GIF. It stays on this device." />
      {error && <ErrorNote>{error}</ErrorNote>}
      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:items-start">
        <section className={`${CARD} p-5 space-y-4 min-w-0`} aria-label="Settings">
          <div className="grid gap-4 sm:grid-cols-2">
            <Select id="pp-shape" label="Shape" value={s.shape} onChange={(v) => set({ shape: v as Shape })} options={[{ value: "circle", label: "Circle" }, { value: "rounded", label: "Rounded square" }, { value: "square", label: "Square" }]} />
            <Select id="pp-size" label="Size" value={String(s.size)} onChange={(v) => set({ size: Number(v) })} options={[400, 800, 1080, 2048].map((v) => ({ value: String(v), label: `${v} × ${v}` }))} />
          </div>
          <Slider id="pp-zoom" label="Zoom" value={s.zoom} min={0.5} max={4} step={0.05} suffix="×" onChange={(v) => set({ zoom: v })} hint="Below 1× the whole photo fits, with the background colour around it." />
          <div className="grid gap-4 sm:grid-cols-2">
            <Slider id="pp-x" label="Move left / right" value={s.offsetX} min={-50} max={50} suffix="%" onChange={(v) => set({ offsetX: v })} />
            <Slider id="pp-y" label="Move up / down" value={s.offsetY} min={-50} max={50} suffix="%" onChange={(v) => set({ offsetY: v })} />
          </div>
          <Slider id="pp-rot" label="Rotate" value={s.rotate} min={-180} max={180} suffix="°" onChange={(v) => set({ rotate: v })} />
          <div className="grid gap-4 sm:grid-cols-2">
            <ColorField id="pp-bg" label="Background colour" value={s.background} onChange={(v) => set({ background: v })} />
            <ColorField id="pp-ring-c" label="Ring colour" value={s.ringColour} onChange={(v) => set({ ringColour: v })} />
          </div>
          <Slider id="pp-ring" label="Ring width" value={s.ring} min={0} max={10} step={0.5} suffix="%" onChange={(v) => set({ ring: v })} />
          <div className="grid gap-4 sm:grid-cols-2 sm:items-end">
            <Select id="pp-format" label="Format" value={format} onChange={(v) => setFormat(v as typeof format)} options={[{ value: "image/png", label: "PNG (transparent corners)" }, { value: "image/jpeg", label: "JPEG" }]} />
            <button type="button" className={`${BTN} h-11`} onClick={() => set({ zoom: 1, offsetX: 0, offsetY: 0, rotate: 0 })}>
              <Icon name="center_focus_strong" size={16} />
              Reset position
            </button>
          </div>
        </section>

        <div className="min-w-0 lg:sticky lg:top-20 space-y-4">
          {img ? (
            <>
              <div className={`${CARD} p-5 flex justify-center`}>
                <canvas ref={big} role="img" aria-label="Your profile picture" className="block w-full max-w-[360px] aspect-square" />
              </div>
              <div className={`${CARD} p-5 flex items-center gap-5`}>
                <canvas ref={small} role="img" aria-label="At 96 pixels" className="block h-24 w-24 shrink-0" />
                <canvas ref={tiny} role="img" aria-label="At 40 pixels" className="block h-10 w-10 shrink-0" />
                <Hint>How it looks at the sizes apps show it. Check the face is still clear when small.</Hint>
              </div>
              <button type="button" className={`${BTN_PRIMARY} h-11`} onClick={save}>
                <Icon name="download" size={18} />
                Download {s.size} × {s.size}
              </button>
            </>
          ) : (
            <p className={`${CARD} p-5 text-body-md text-on-surface-variant`}>Choose a photo to start.</p>
          )}
        </div>
      </div>
    </div>
  );
}
