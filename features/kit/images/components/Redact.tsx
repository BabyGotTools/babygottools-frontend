"use client";

import { useEffect, useMemo, useRef, useState, type PointerEvent as RPointerEvent } from "react";
import Icon from "@/components/common/Icon";
import { BTN, CARD, ColorField, ErrorNote, Hint, Select, Slider } from "../../design/components/ui";
import { blur, pixelate, type Px } from "../effects";
import { clampRect, type Rect } from "../geometry";
import { CHECKER_STYLE, ExportBar, ImageDrop, SizeNote, canvasFromPx, pxFromCanvas, useSingleImage } from "./shared";

export type Method = "solid" | "pixelate" | "blur";

/** Cover each area: a solid box, big pixels or a strong blur. Strength is relative to the image size. */
export function redact(src: HTMLCanvasElement, boxes: Rect[], method: Method, strength: number, color: string): HTMLCanvasElement {
  const c = document.createElement("canvas");
  c.width = src.width;
  c.height = src.height;
  const g = c.getContext("2d", { willReadFrequently: true })!;
  g.drawImage(src, 0, 0);
  const unit = Math.max(c.width, c.height) / 100;
  for (const b of boxes) {
    const r = clampRect(b, c.width, c.height);
    if (method === "solid") {
      g.fillStyle = color;
      g.fillRect(r.x, r.y, r.w, r.h);
      continue;
    }
    const region: Px = pxFromCanvas((() => {
      const t = document.createElement("canvas");
      t.width = r.w;
      t.height = r.h;
      t.getContext("2d")!.drawImage(c, r.x, r.y, r.w, r.h, 0, 0, r.w, r.h);
      return t;
    })());
    const size = Math.max(2, Math.round(unit * (strength / 25)));
    let out = method === "pixelate" ? pixelate(region, size) : blur(blur(region, size * 2), size * 2);
    if (method === "blur") out = pixelate(out, Math.max(2, Math.round(size / 3))); // blur alone can sometimes be undone; a light pixel grid stops that
    g.putImageData(new ImageData(new Uint8ClampedArray(out.data), out.width, out.height), r.x, r.y);
  }
  return c;
}

/** Draw boxes over faces, names or numbers and hide them before sharing. */
export default function ImageRedact() {
  const { img, error, busy, load, sample, clear } = useSingleImage();
  const [boxes, setBoxes] = useState<Rect[]>([]);
  const [method, setMethod] = useState<Method>("solid");
  const [strength, setStrength] = useState(50);
  const [color, setColor] = useState("#000000");
  const ref = useRef<HTMLCanvasElement>(null);
  const drag = useRef<{ mode: "new" | "move"; i: number; sx: number; sy: number; start: Rect } | null>(null);
  const [live, setLive] = useState<Rect | null>(null);
  const previewSrc = useMemo(() => (img ? canvasFromPx(img.preview) : null), [img]);
  const k = img ? img.preview.width / img.full.width : 1;

  useEffect(() => setBoxes([]), [img]);
  useEffect(() => {
    const t = ref.current;
    if (!t || !previewSrc) return;
    const scaled = boxes.map((b) => ({ x: b.x * k, y: b.y * k, w: b.w * k, h: b.h * k }));
    const c = redact(previewSrc, scaled, method, strength, color);
    t.width = c.width;
    t.height = c.height;
    const g = t.getContext("2d")!;
    g.drawImage(c, 0, 0);
    g.save();
    g.setLineDash([5, 4]);
    g.lineWidth = 1.5;
    g.strokeStyle = "rgba(255,255,255,0.95)";
    for (const b of scaled) g.strokeRect(b.x, b.y, b.w, b.h);
    if (live) {
      g.strokeStyle = "rgba(255,255,255,0.95)";
      g.strokeRect(live.x * k, live.y * k, live.w * k, live.h * k);
    }
    g.restore();
  }, [previewSrc, boxes, method, strength, color, live, k]);

  const pos = (e: RPointerEvent) => {
    const t = ref.current!;
    const r = t.getBoundingClientRect();
    return [((e.clientX - r.left) / r.width) * (img?.full.width ?? 1), ((e.clientY - r.top) / r.height) * (img?.full.height ?? 1)] as const;
  };
  const down = (e: RPointerEvent) => {
    if (!img) return;
    const [x, y] = pos(e);
    (e.target as Element).setPointerCapture?.(e.pointerId);
    const i = boxes.findIndex((b) => x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h);
    drag.current = i >= 0 ? { mode: "move", i, sx: x, sy: y, start: boxes[i] } : { mode: "new", i: -1, sx: x, sy: y, start: { x, y, w: 0, h: 0 } };
  };
  const move = (e: RPointerEvent) => {
    const d = drag.current;
    if (!d || !img) return;
    const [x, y] = pos(e);
    if (d.mode === "move") setBoxes((cur) => cur.map((b, i) => (i === d.i ? clampRect({ ...d.start, x: d.start.x + x - d.sx, y: d.start.y + y - d.sy }, img.full.width, img.full.height) : b)));
    else setLive({ x: Math.min(d.sx, x), y: Math.min(d.sy, y), w: Math.abs(x - d.sx), h: Math.abs(y - d.sy) });
  };
  const up = () => {
    const d = drag.current;
    drag.current = null;
    if (d?.mode === "new" && live && img && live.w > 4 && live.h > 4) setBoxes((cur) => [...cur, clampRect(live, img.full.width, img.full.height)]);
    setLive(null);
  };

  return (
    <div className="space-y-5">
      {!img && <ImageDrop onFile={load} onSample={sample} />}
      {busy && <p className="text-body-md text-on-surface-variant">Opening the image…</p>}
      {error && <ErrorNote>{error}</ErrorNote>}
      {img && (
        <div className="grid gap-5 lg:grid-cols-[minmax(0,320px)_minmax(0,1fr)] lg:items-start">
          <section className={`${CARD} p-5 space-y-4`} aria-label="Redaction settings">
            <Select id="rd-method" label="Hide with" value={method} onChange={(v) => setMethod(v as Method)} options={[{ value: "solid", label: "Solid box (safest)" }, { value: "pixelate", label: "Pixelate" }, { value: "blur", label: "Blur" }]} />
            {method === "solid" ? <ColorField id="rd-color" label="Box colour" value={color} onChange={setColor} /> : <Slider id="rd-str" label="Strength" value={strength} min={10} max={100} suffix="%" onChange={setStrength} />}
            {method !== "solid" && <Hint>For passwords, account numbers and text, a solid box is safest: light blur or small pixels can sometimes be read back.</Hint>}
            <p className="text-body-md text-on-surface">
              {boxes.length ? `${boxes.length} area${boxes.length === 1 ? "" : "s"} hidden.` : "Drag on the picture to draw a box over what you want to hide."}
            </p>
            <div className="flex flex-wrap gap-2">
              <button type="button" className={BTN} disabled={!boxes.length} onClick={() => setBoxes((cur) => cur.slice(0, -1))}>
                <Icon name="undo" size={16} />
                Undo last
              </button>
              <button type="button" className={BTN} disabled={!boxes.length} onClick={() => setBoxes([])}>
                <Icon name="delete_sweep" size={16} />
                Remove all
              </button>
            </div>
            <ExportBar name={`${img.name.replace(/\.[^.]+$/, "")}-redacted`} defaultFormat={img.name.match(/\.jpe?g$/i) ? "jpeg" : "png"} disabled={!boxes.length} render={() => redact(canvasFromPx(img.full), boxes, method, strength, color)} />
            <Hint>The saved file is a new image, so the hidden parts and the photo&apos;s metadata (camera, GPS) aren&apos;t in it.</Hint>
          </section>
          <section className={`${CARD} p-3 sm:p-5 space-y-3 min-w-0`} aria-label="Image">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <SizeNote img={img} />
              <button type="button" className={BTN} onClick={clear}>
                <Icon name="swap_horiz" size={16} />
                Change image
              </button>
            </div>
            <canvas ref={ref} role="img" aria-label="Image with hidden areas" style={CHECKER_STYLE} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} className="block max-w-full h-auto max-h-[70vh] mx-auto rounded-lg touch-none cursor-crosshair" />
            <Hint>Drag on empty space to add a box; drag a box to move it.</Hint>
          </section>
        </div>
      )}
    </div>
  );
}
