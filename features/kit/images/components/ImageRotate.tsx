"use client";

import { useEffect, useMemo, useState } from "react";
import Icon from "@/components/common/Icon";
import { BTN, CARD, ColorField, ErrorNote, Hint, Select, Slider, Toggle } from "../../design/components/ui";
import { rotateCanvas, type RotateFill } from "../transform";
import { CanvasView, ExportBar, ImageDrop, SizeNote, canvasFromPx, useSingleImage } from "./shared";

/** Rotate by any angle, flip, and straighten a photo (cropping the empty corners) or keep them. */
export default function ImageRotate() {
  const { img, error, busy, load, sample, clear } = useSingleImage();
  const [angle, setAngle] = useState(0);
  const [flipH, setFlipH] = useState(false);
  const [flipV, setFlipV] = useState(false);
  const [fill, setFill] = useState<RotateFill>("expand");
  const [transparent, setTransparent] = useState(true);
  const [bg, setBg] = useState("#ffffff");
  const [grid, setGrid] = useState(true);

  const previewSrc = useMemo(() => (img ? canvasFromPx(img.preview) : null), [img]);
  const fullSrc = useMemo(() => (img ? () => canvasFromPx(img.full) : null), [img]);
  const opts = { angle, flipH, flipV, fill, background: transparent ? "" : bg };
  const [out, setOut] = useState<HTMLCanvasElement | null>(null);
  useEffect(() => {
    if (!previewSrc) return setOut(null);
    setOut(rotateCanvas(previewSrc, opts));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [previewSrc, angle, flipH, flipV, fill, transparent, bg]);

  const turn = (d: number) => setAngle((a) => {
    const n = (((Math.round(a) + d) % 360) + 360) % 360;
    return n > 180 ? n - 360 : n;
  });
  const fine = Math.abs(angle % 90) > 0.001;
  const k = img ? img.full.width / img.preview.width : 1;

  return (
    <div className="space-y-5">
      {!img && <ImageDrop onFile={load} onSample={sample} />}
      {busy && <p className="text-body-md text-on-surface-variant">Opening the image…</p>}
      {error && <ErrorNote>{error}</ErrorNote>}
      {img && out && fullSrc && (
        <div className="grid gap-5 lg:grid-cols-[minmax(0,320px)_minmax(0,1fr)] lg:items-start">
          <section className={`${CARD} p-5 space-y-4`} aria-label="Rotate settings">
            <div className="flex flex-wrap gap-2">
              <button type="button" className={BTN} onClick={() => turn(-90)}>
                <Icon name="rotate_left" size={16} />
                Left 90°
              </button>
              <button type="button" className={BTN} onClick={() => turn(90)}>
                <Icon name="rotate_right" size={16} />
                Right 90°
              </button>
              <button type="button" className={BTN} aria-pressed={flipH} onClick={() => setFlipH((v) => !v)}>
                <Icon name="flip" size={16} />
                Flip horizontal
              </button>
              <button type="button" className={BTN} aria-pressed={flipV} onClick={() => setFlipV((v) => !v)}>
                <Icon name="flip" size={16} className="rotate-90" />
                Flip vertical
              </button>
            </div>
            <Slider id="ro-angle" label="Angle" value={angle} min={-180} max={180} step={0.1} suffix="°" onChange={setAngle} hint="Small angles (±1–5°) straighten a tilted horizon." />
            {fine && (
              <>
                <Select
                  id="ro-fill"
                  label="Corners"
                  value={fill}
                  onChange={(v) => setFill(v as RotateFill)}
                  options={[
                    { value: "expand", label: "Keep the whole image (adds corners)" },
                    { value: "crop", label: "Straighten and crop the corners off" },
                  ]}
                />
                {fill === "expand" && (
                  <>
                    <Toggle id="ro-transparent" label="Transparent corners" checked={transparent} onChange={setTransparent} />
                    {!transparent && <ColorField id="ro-bg" label="Corner colour" value={bg} onChange={setBg} />}
                  </>
                )}
              </>
            )}
            <Toggle id="ro-grid" label="Show a straightening grid" checked={grid} onChange={setGrid} />
            <p className="text-body-md text-on-surface tabular-nums">
              Result: {Math.round(out.width * k)} × {Math.round(out.height * k)} px
            </p>
            <button type="button" className={BTN} onClick={() => (setAngle(0), setFlipH(false), setFlipV(false))}>
              <Icon name="restart_alt" size={16} />
              Reset
            </button>
            <ExportBar name={`${img.name.replace(/\.[^.]+$/, "")}-rotated`} defaultFormat={fine && fill === "expand" && transparent ? "png" : img.name.match(/\.jpe?g$/i) ? "jpeg" : "png"} render={() => rotateCanvas(fullSrc(), opts)} />
          </section>
          <section className={`${CARD} p-3 sm:p-5 space-y-3 min-w-0`} aria-label="Preview">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <SizeNote img={img} />
              <button type="button" className={BTN} onClick={clear}>
                <Icon name="swap_horiz" size={16} />
                Change image
              </button>
            </div>
            <div className="relative w-fit max-w-full mx-auto">
              <CanvasView canvas={out} label="Rotated image" />
              {grid && (
                <div aria-hidden className="pointer-events-none absolute inset-0 grid grid-cols-6 grid-rows-4">
                  {Array.from({ length: 24 }, (_, i) => (
                    <span key={i} className="border border-white/40 mix-blend-difference" />
                  ))}
                </div>
              )}
            </div>
            <Hint>The grid is only shown here, not saved.</Hint>
          </section>
        </div>
      )}
    </div>
  );
}
