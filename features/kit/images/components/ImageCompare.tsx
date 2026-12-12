"use client";

/** Compare two images: slider, side by side, highlighted differences, or blink. */
import { useEffect, useMemo, useRef, useState } from "react";
import Icon from "@/components/common/Icon";
import { BTN, CARD, ErrorNote, Hint, Slider } from "../../design/components/ui";
import { changedBounds, diffPx } from "../compare";
import type { Px } from "../effects";
import { CHECKER_STYLE, ExportBar, ImageDrop, PxView, canvasFromPx, drawToCanvas, fromSource, loadImage, pxFromCanvas, sampleCanvas, type Loaded } from "./shared";

type Mode = "slider" | "side" | "diff" | "blink";
const MODES: { id: Mode; label: string; icon: string }[] = [
  { id: "slider", label: "Slider", icon: "compare" },
  { id: "side", label: "Side by side", icon: "view_column_2" },
  { id: "diff", label: "Differences", icon: "difference" },
  { id: "blink", label: "Blink", icon: "flare" },
];

/** B resized to A's preview size so pixels line up. */
function matchSize(b: Loaded, w: number, h: number): Px {
  if (b.preview.width === w && b.preview.height === h) return b.preview;
  return pxFromCanvas(drawToCanvas(canvasFromPx(b.full), w, h));
}

function Slot({ label, img, onFile, onClear }: { label: string; img: Loaded | null; onFile: (f: File) => void; onClear: () => void }) {
  if (!img) return <ImageDrop onFile={onFile} title={`${label}: drop an image or click to choose`} subtitle="It stays on this device." />;
  return (
    <div className={`${CARD} flex items-center gap-3 p-4`}>
      <span className="h-9 w-9 shrink-0 rounded-full bg-surface-container-low inline-flex items-center justify-center text-label-md font-medium text-on-surface">{label.slice(-1)}</span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-body-md text-on-surface">{img.name}</span>
        <span className="block text-label-sm text-on-surface-variant tabular-nums">
          {img.natural[0]} × {img.natural[1]} px
        </span>
      </span>
      <button type="button" className={BTN} onClick={onClear} aria-label={`Replace ${label}`}>
        <Icon name="swap_horiz" size={16} />
        Replace
      </button>
    </div>
  );
}

export default function ImageCompare() {
  const [a, setA] = useState<Loaded | null>(null);
  const [b, setB] = useState<Loaded | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [mode, setMode] = useState<Mode>("slider");
  const [pos, setPos] = useState(50);
  const [tol, setTol] = useState(10);
  const [blinkB, setBlinkB] = useState(false);
  const [blinkMs, setBlinkMs] = useState(600);
  const box = useRef<HTMLDivElement>(null);

  const open = (set: (l: Loaded) => void) => async (f: File) => {
    setErr(null);
    try {
      set(await loadImage(f, f.name));
    } catch (e) {
      setErr(e instanceof Error ? e.message : String(e));
    }
  };

  const sample = () => {
    const one = sampleCanvas(1200, 800);
    const two = sampleCanvas(1200, 800);
    const g = two.getContext("2d")!;
    g.fillStyle = "#facc15";
    g.beginPath();
    g.arc(260, 560, 46, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = "#0f172a";
    g.fillRect(900, 120, 160, 70);
    setA(fromSource(one, "before.png"));
    setB(fromSource(two, "after.png"));
  };

  const pa = a?.preview ?? null;
  const pb = useMemo(() => (a && b ? matchSize(b, a.preview.width, a.preview.height) : null), [a, b]);
  const diff = useMemo(() => (mode === "diff" && pa && pb ? diffPx(pa, pb, tol) : null), [mode, pa, pb, tol]);
  const bounds = useMemo(() => (mode === "diff" && pa && pb ? changedBounds(pa, pb, tol) : null), [mode, pa, pb, tol]);
  const sizeDiffers = !!(a && b && (a.natural[0] !== b.natural[0] || a.natural[1] !== b.natural[1]));

  useEffect(() => {
    if (mode !== "blink") return;
    const t = setInterval(() => setBlinkB((v) => !v), blinkMs);
    return () => clearInterval(t);
  }, [mode, blinkMs]);

  const drag = (e: React.PointerEvent) => {
    const r = box.current?.getBoundingClientRect();
    if (!r) return;
    setPos(Math.max(0, Math.min(100, ((e.clientX - r.left) / r.width) * 100)));
  };

  const ready = pa && pb;
  return (
    <div className="space-y-5">
      <div className="grid gap-3 md:grid-cols-2">
        <Slot label="Image A" img={a} onFile={open(setA)} onClear={() => setA(null)} />
        <Slot label="Image B" img={b} onFile={open(setB)} onClear={() => setB(null)} />
      </div>
      {!a && !b && (
        <button type="button" className={BTN} onClick={sample}>
          <Icon name="image" size={16} />
          Use two sample images
        </button>
      )}
      {err && <ErrorNote>{err}</ErrorNote>}
      {ready && (
        <section className={`${CARD} p-3 sm:p-5 space-y-4`} aria-label="Comparison">
          <div className="flex flex-wrap gap-2" role="group" aria-label="How to compare">
            {MODES.map((m) => (
              <button key={m.id} type="button" className={`${BTN} ${mode === m.id ? "!bg-on-surface !text-surface" : ""}`} aria-pressed={mode === m.id} onClick={() => setMode(m.id)}>
                <Icon name={m.icon} size={16} />
                {m.label}
              </button>
            ))}
          </div>
          {sizeDiffers && <Hint>The images are different sizes, so B is stretched to A's size for comparing.</Hint>}

          {mode === "slider" && (
            <>
              <div
                ref={box}
                className="relative mx-auto max-w-full w-fit select-none touch-none cursor-ew-resize rounded-lg overflow-hidden"
                style={CHECKER_STYLE}
                onPointerDown={(e) => {
                  (e.target as Element).setPointerCapture?.(e.pointerId);
                  drag(e);
                }}
                onPointerMove={(e) => e.buttons && drag(e)}
              >
                <PxView px={pb} label="Image B" className="!rounded-none !mx-0" />
                <div className="absolute inset-0" style={{ clipPath: `inset(0 ${100 - pos}% 0 0)` }}>
                  <PxView px={pa} label="Image A" className="!rounded-none !mx-0" />
                </div>
                <div className="absolute inset-y-0 w-0.5 bg-white shadow-[0_0_0_1px_rgba(0,0,0,0.4)]" style={{ left: `${pos}%` }} aria-hidden>
                  <span className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 h-8 w-8 rounded-full bg-white text-black shadow inline-flex items-center justify-center">
                    <Icon name="code" size={18} />
                  </span>
                </div>
                <span className="absolute top-2 left-2 rounded bg-black/60 px-2 py-0.5 text-label-sm text-white">A</span>
                <span className="absolute top-2 right-2 rounded bg-black/60 px-2 py-0.5 text-label-sm text-white">B</span>
              </div>
              <Slider id="cmp-pos" label="Divider" value={Math.round(pos)} min={0} max={100} suffix="%" onChange={setPos} hint="Drag across the image, or use this slider or the arrow keys." />
            </>
          )}

          {mode === "side" && (
            <div className="grid gap-3 sm:grid-cols-2">
              <figure className="space-y-1">
                <PxView px={pa} label="Image A" />
                <figcaption className="text-center text-label-sm text-on-surface-variant">A · {a!.name}</figcaption>
              </figure>
              <figure className="space-y-1">
                <PxView px={pb} label="Image B" />
                <figcaption className="text-center text-label-sm text-on-surface-variant">B · {b!.name}</figcaption>
              </figure>
            </div>
          )}

          {mode === "diff" && diff && (
            <>
              <div className="grid gap-3 sm:grid-cols-3" aria-live="polite">
                <Stat label="Pixels changed" value={`${((diff.changed / diff.total) * 100).toFixed(diff.changed && diff.changed / diff.total < 0.001 ? 3 : 2)}%`} />
                <Stat label="Changed pixels" value={diff.changed.toLocaleString()} />
                <Stat label="Changed area" value={bounds ? `${Math.round(bounds.w / a!.scale)} × ${Math.round(bounds.h / a!.scale)} px` : "None"} />
              </div>
              <PxView px={diff.image} label="Differences highlighted in pink over a faded copy of A" />
              <Slider id="cmp-tol" label="Ignore small changes" value={tol} min={0} max={128} onChange={setTol} hint="0 counts every tiny change, such as JPEG noise. Higher values only show clear changes." />
              {diff.changed === 0 && <p className="text-body-md text-on-surface">No differences at this setting. The images match.</p>}
              <ExportBar name="differences" render={() => canvasFromPx(diffPx(a!.full, matchSize(b!, a!.full.width, a!.full.height), tol).image)} />
            </>
          )}

          {mode === "blink" && (
            <>
              <div className="relative mx-auto w-fit max-w-full">
                <PxView px={blinkB ? pb : pa} label={`Showing image ${blinkB ? "B" : "A"}`} />
                <span className="absolute top-2 left-2 rounded bg-black/60 px-2 py-0.5 text-label-sm text-white">{blinkB ? "B" : "A"}</span>
              </div>
              <Slider id="cmp-blink" label="Switch every" value={blinkMs} min={150} max={2000} step={50} suffix=" ms" onChange={setBlinkMs} />
            </>
          )}
        </section>
      )}
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl bg-surface-container-low p-3">
      <div className="text-label-sm text-on-surface-variant">{label}</div>
      <div className="text-body-lg font-medium text-on-surface tabular-nums">{value}</div>
    </div>
  );
}
