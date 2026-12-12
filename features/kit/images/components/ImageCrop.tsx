"use client";

import { useEffect, useRef, useState, type PointerEvent as RPointerEvent } from "react";
import Icon from "@/components/common/Icon";
import { BTN, CARD, ErrorNote, Hint, INPUT, Label, Select } from "../../design/components/ui";
import { RATIOS, clampRect, parseRatio, ratioCrop, type Rect } from "../geometry";
import { CHECKER_STYLE, ExportBar, ImageDrop, SizeNote, canvasFromPx, useSingleImage } from "./shared";

type Handle = "move" | "n" | "s" | "e" | "w" | "nw" | "ne" | "sw" | "se";
const HANDLES: Handle[] = ["nw", "n", "ne", "e", "se", "s", "sw", "w"];
const POS: Record<string, string> = {
  nw: "left-0 top-0 -translate-x-1/2 -translate-y-1/2 cursor-nwse-resize",
  n: "left-1/2 top-0 -translate-x-1/2 -translate-y-1/2 cursor-ns-resize",
  ne: "right-0 top-0 translate-x-1/2 -translate-y-1/2 cursor-nesw-resize",
  e: "right-0 top-1/2 translate-x-1/2 -translate-y-1/2 cursor-ew-resize",
  se: "right-0 bottom-0 translate-x-1/2 translate-y-1/2 cursor-nwse-resize",
  s: "left-1/2 bottom-0 -translate-x-1/2 translate-y-1/2 cursor-ns-resize",
  sw: "left-0 bottom-0 -translate-x-1/2 translate-y-1/2 cursor-nesw-resize",
  w: "left-0 top-1/2 -translate-x-1/2 -translate-y-1/2 cursor-ew-resize",
};

/** Resize a rect by dragging one handle, optionally keeping a ratio (w / h). */
export function dragRect(start: Rect, h: Handle, dx: number, dy: number, W: number, H: number, ratio: number | null): Rect {
  if (h === "move") return clampRect({ ...start, x: start.x + dx, y: start.y + dy }, W, H);
  let { x, y, w, h: hh } = start;
  const right = x + w, bottom = y + hh;
  if (h.includes("w")) x = Math.min(right - 1, Math.max(0, x + dx));
  if (h.includes("e")) w = Math.max(1, Math.min(W - x, w + dx));
  if (h.includes("n")) y = Math.min(bottom - 1, Math.max(0, y + dy));
  if (h.includes("s")) hh = Math.max(1, Math.min(H - y, hh + dy));
  if (h.includes("w")) w = right - x;
  if (h.includes("n")) hh = bottom - y;
  if (ratio) {
    // Keep the ratio from the side being dragged; corners follow the width.
    if (h === "n" || h === "s") w = hh * ratio;
    else hh = w / ratio;
    if (h.includes("n")) y = bottom - hh;
    if (h.includes("w")) x = right - w;
    if (h === "n" || h === "s") x = start.x + (start.w - w) / 2;
    if (h === "e" || h === "w") y = start.y + (start.h - hh) / 2;
    // If the ratio pushed it outside, shrink to fit.
    const k = Math.min(1, (x < 0 ? (w + x) / w : 1), (y < 0 ? (hh + y) / hh : 1), (x + w > W ? (W - Math.max(0, x)) / w : 1), (y + hh > H ? (H - Math.max(0, y)) / hh : 1));
    if (k < 1) {
      const nw = w * k, nh = hh * k;
      if (h.includes("w")) x = right - nw;
      if (h.includes("n")) y = bottom - nh;
      w = nw;
      hh = nh;
    }
  }
  return clampRect({ x, y, w, h: hh }, W, H);
}

export default function ImageCrop() {
  const { img, error, busy, load, sample, clear } = useSingleImage();
  const [ratioId, setRatioId] = useState("free");
  const [custom, setCustom] = useState("5:4");
  const [rect, setRect] = useState<Rect>({ x: 0, y: 0, w: 1, h: 1 });
  const box = useRef<HTMLDivElement>(null);
  const drag = useRef<{ h: Handle; sx: number; sy: number; start: Rect; k: number } | null>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  const ratio = ratioId === "custom" ? parseRatio(custom) : RATIOS.find((r) => r.id === ratioId)?.r ?? null;
  const W = img?.full.width ?? 1, H = img?.full.height ?? 1;

  useEffect(() => {
    if (!img) return;
    if (canvasRef.current) canvasFromPx(img.preview, canvasRef.current);
    setRect({ x: Math.round(W * 0.1), y: Math.round(H * 0.1), w: Math.round(W * 0.8), h: Math.round(H * 0.8) });
  }, [img, W, H]);

  useEffect(() => {
    if (!img || !ratio) return;
    setRect((r) => {
      const fit = ratioCrop(W, H, ratio);
      // Keep the centre, use the largest size of the ratio that fits around it, capped at the current width.
      const w = Math.min(fit.w, Math.max(r.w, 1)), h = w / ratio;
      return clampRect({ x: r.x + r.w / 2 - w / 2, y: r.y + r.h / 2 - h / 2, w, h: Math.min(h, fit.h) }, W, H);
    });
  }, [ratio, img, W, H]);

  const down = (h: Handle) => (e: RPointerEvent) => {
    e.preventDefault();
    e.stopPropagation();
    const el = box.current;
    if (!el) return;
    (e.target as Element).setPointerCapture?.(e.pointerId);
    drag.current = { h, sx: e.clientX, sy: e.clientY, start: rect, k: W / el.clientWidth };
  };
  const move = (e: RPointerEvent) => {
    const d = drag.current;
    if (!d) return;
    setRect(dragRect(d.start, d.h, (e.clientX - d.sx) * d.k, (e.clientY - d.sy) * d.k, W, H, ratio));
  };
  const up = () => (drag.current = null);

  const setField = (k: keyof Rect, v: number) => setRect((r) => {
    const next = { ...r, [k]: v };
    if (ratio && (k === "w" || k === "h")) {
      if (k === "w") next.h = v / ratio;
      else next.w = v * ratio;
    }
    return clampRect(next, W, H);
  });

  const pct = (v: number, of: number) => `${(v / of) * 100}%`;

  return (
    <div className="space-y-5">
      {!img && <ImageDrop onFile={load} onSample={sample} />}
      {busy && <p className="text-body-md text-on-surface-variant">Opening the image…</p>}
      {error && <ErrorNote>{error}</ErrorNote>}
      {img && (
        <div className="grid gap-5 lg:grid-cols-[minmax(0,320px)_minmax(0,1fr)] lg:items-start">
          <section className={`${CARD} p-5 space-y-4`} aria-label="Crop settings">
            <Select id="cr-ratio" label="Aspect ratio" value={ratioId} onChange={setRatioId} options={[...RATIOS.map((r) => ({ value: r.id, label: r.label })), { value: "custom", label: "Custom…" }]} />
            {ratioId === "custom" && (
              <div>
                <Label htmlFor="cr-custom">Custom ratio</Label>
                <input id="cr-custom" className={INPUT} value={custom} onChange={(e) => setCustom(e.target.value)} placeholder="e.g. 5:4 or 1.91" />
                {!ratio && <Hint>Type a ratio like 5:4, 1.91:1 or 1.5.</Hint>}
              </div>
            )}
            <div className="grid grid-cols-2 gap-3">
              {(["x", "y", "w", "h"] as const).map((k) => (
                <div key={k}>
                  <Label htmlFor={`cr-${k}`}>{{ x: "Left", y: "Top", w: "Width", h: "Height" }[k]} (px)</Label>
                  <input id={`cr-${k}`} type="number" min={k === "w" || k === "h" ? 1 : 0} className={INPUT} value={Math.round(rect[k])} onChange={(e) => setField(k, Number(e.target.value) || 0)} />
                </div>
              ))}
            </div>
            <div className="flex flex-wrap gap-2">
              <button type="button" className={BTN} onClick={() => setRect((r) => clampRect({ ...r, x: (W - r.w) / 2, y: (H - r.h) / 2 }, W, H))}>
                <Icon name="filter_center_focus" size={16} />
                Centre
              </button>
              <button type="button" className={BTN} onClick={() => setRect(ratio ? ratioCrop(W, H, ratio) : { x: 0, y: 0, w: W, h: H })}>
                <Icon name="fit_screen" size={16} />
                Largest
              </button>
            </div>
            <p className="text-body-md text-on-surface tabular-nums">
              Result: {Math.round(rect.w)} × {Math.round(rect.h)} px
            </p>
            <ExportBar name={`${img.name.replace(/\.[^.]+$/, "")}-cropped`} render={() => {
              const c = document.createElement("canvas");
              c.width = Math.round(rect.w);
              c.height = Math.round(rect.h);
              c.getContext("2d")!.drawImage(canvasFromPx(img.full), Math.round(rect.x), Math.round(rect.y), c.width, c.height, 0, 0, c.width, c.height);
              return c;
            }} formats={["png", "jpeg", "webp"]} defaultFormat={img.name.match(/\.jpe?g$/i) ? "jpeg" : "png"} />
          </section>
          <section className={`${CARD} p-3 sm:p-5 space-y-3 min-w-0`} aria-label="Crop area">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <SizeNote img={img} />
              <button type="button" className={BTN} onClick={clear}>
                <Icon name="swap_horiz" size={16} />
                Change image
              </button>
            </div>
            <div className="flex justify-center">
              <div ref={box} className="relative inline-block max-w-full touch-none select-none" onPointerMove={move} onPointerUp={up} onPointerCancel={up}>
                <canvas ref={canvasRef} role="img" aria-label="Image to crop" style={CHECKER_STYLE} className="block max-w-full h-auto max-h-[70vh]" />
                <div className="absolute inset-0 overflow-hidden pointer-events-none" aria-hidden>
                  {/* Dims everything outside the crop (a photo overlay, so it stays dark in both themes). */}
                  <div className="absolute shadow-[0_0_0_9999px_rgba(0,0,0,0.5)]" style={{ left: pct(rect.x, W), top: pct(rect.y, H), width: pct(rect.w, W), height: pct(rect.h, H) }} />
                </div>
                <div className="absolute inset-0 pointer-events-none">
                  <div
                    className="absolute pointer-events-auto cursor-move outline outline-2 outline-white"
                    style={{ left: pct(rect.x, W), top: pct(rect.y, H), width: pct(rect.w, W), height: pct(rect.h, H) }}
                    onPointerDown={down("move")}
                  >
                    <div className="absolute inset-0 grid grid-cols-3 grid-rows-3 pointer-events-none">
                      {Array.from({ length: 9 }, (_, i) => (
                        <span key={i} className="border border-white/30" />
                      ))}
                    </div>
                    {HANDLES.map((h) => (
                      <span key={h} aria-hidden onPointerDown={down(h)} className={`absolute h-4 w-4 rounded-full bg-white shadow ring-1 ring-black/30 ${POS[h]}`} />
                    ))}
                  </div>
                </div>
              </div>
            </div>
            <Hint>Drag the box to move it and the dots to resize it, or type exact numbers.</Hint>
          </section>
        </div>
      )}
    </div>
  );
}
