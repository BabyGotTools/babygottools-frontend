"use client";

import { useMemo, useState } from "react";
import Icon from "@/components/common/Icon";
import { WALLPAPER_SIZES, tryColor, wallpaperSvg, type RGBA, type WallStyle } from "../engines";
import { BTN, BTN_PRIMARY, CARD, ColorField, ErrorNote, Hint, INPUT, Label, Select, Slider, downloadBlob, svgToPng } from "./ui";

const STYLES: { value: WallStyle; label: string }[] = [
  { value: "mesh", label: "Mesh gradient" },
  { value: "aurora", label: "Aurora" },
  { value: "linear", label: "Linear gradient" },
  { value: "radial", label: "Radial gradient" },
  { value: "dots", label: "Dots" },
  { value: "grid", label: "Grid" },
  { value: "stripes", label: "Stripes" },
];
const MAX_SIDE = 8192;

/** Wallpapers and backgrounds at any size, as PNG or SVG. */
export default function BackgroundGenerator() {
  const [preset, setPreset] = useState("fhd");
  const [w, setW] = useState(1920);
  const [h, setH] = useState(1080);
  const [style, setStyle] = useState<WallStyle>("mesh");
  const [colors, setColors] = useState("#f472b6\n#818cf8\n#22d3ee\n#fbbf24");
  const [base, setBase] = useState("#0f172a");
  const [grain, setGrain] = useState(20);
  const [angle, setAngle] = useState(135);
  const [seed, setSeed] = useState(3);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const size = WALLPAPER_SIZES.find((s) => s.id === preset) ?? { w: Math.round(w), h: Math.round(h) };
  const sizeOk = size.w >= 16 && size.h >= 16 && size.w <= MAX_SIDE && size.h <= MAX_SIDE;
  const parsed = useMemo(() => {
    const lines = colors.split(/\n+/).map((l) => l.trim()).filter(Boolean);
    const ok = lines.map(tryColor);
    return { list: ok.filter((c): c is RGBA => c !== null), bad: lines.filter((_, i) => !ok[i]) };
  }, [colors]);
  const baseColor = tryColor(base);

  const svg = useMemo(
    () => (sizeOk && baseColor ? wallpaperSvg({ width: size.w, height: size.h, style, colors: parsed.list, base: baseColor, seed, grain: grain / 100, angle }) : ""),
    [sizeOk, baseColor, size.w, size.h, style, parsed.list, seed, grain, angle]
  );
  const previewUrl = useMemo(() => (svg ? `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}` : ""), [svg]);
  const name = `background-${style}-${size.w}x${size.h}`;

  const png = async () => {
    setBusy(true);
    setError(null);
    try {
      downloadBlob(await svgToPng(svg, size.w, size.h), `${name}.png`);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] gap-4 items-start">
      <section className={`${CARD} p-5`} aria-label="Inputs">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-4">
          <div className="sm:col-span-2">
            <Select id="bg-size" label="Size" value={preset} onChange={setPreset} options={[...WALLPAPER_SIZES.map((s) => ({ value: s.id, label: s.label })), { value: "custom", label: "Custom size" }]} />
          </div>
          {preset === "custom" && (
            <>
              <div>
                <Label htmlFor="bg-w">Width (px)</Label>
                <input id="bg-w" type="number" inputMode="numeric" min={16} max={MAX_SIDE} className={INPUT} value={w} onChange={(e) => setW(Number(e.target.value))} />
              </div>
              <div>
                <Label htmlFor="bg-h">Height (px)</Label>
                <input id="bg-h" type="number" inputMode="numeric" min={16} max={MAX_SIDE} className={INPUT} value={h} onChange={(e) => setH(Number(e.target.value))} />
              </div>
            </>
          )}
          <Select id="bg-style" label="Style" value={style} onChange={(v) => setStyle(v as WallStyle)} options={STYLES} />
          <ColorField id="bg-base" label="Base colour" value={base} onChange={setBase} />
          <div className="sm:col-span-2">
            <Label htmlFor="bg-colors">Colours</Label>
            <textarea id="bg-colors" rows={4} spellCheck={false} value={colors} onChange={(e) => setColors(e.target.value)} className={`${INPUT} h-auto py-2.5 font-mono resize-y`} />
            <Hint>One per line. Patterns use the first colour for the pattern and the rest for a gradient under it.</Hint>
          </div>
          <Slider id="bg-grain" label="Grain" value={grain} min={0} max={100} suffix="%" onChange={setGrain} />
          <Slider id="bg-angle" label="Angle" value={angle} min={0} max={360} suffix="°" onChange={setAngle} hint="Linear gradient and stripes." />
        </div>
        <div className="mt-5 flex flex-wrap gap-2">
          <button type="button" className={BTN} onClick={() => setSeed((s) => s + 1)}>
            <Icon name="refresh" size={16} /> New layout
          </button>
        </div>
      </section>

      <section className={`${CARD} overflow-hidden min-w-0`} aria-label="Result">
        <div className="flex flex-wrap items-center justify-between gap-2 px-5 py-3 border-b border-line">
          <span className="font-medium text-on-surface">
            {size.w} × {size.h}
          </span>
          <div className="flex flex-wrap items-center gap-1.5">
            <button type="button" className={BTN_PRIMARY} disabled={!svg || busy} onClick={() => void png()}>
              <Icon name="download" size={16} /> {busy ? "Rendering…" : "PNG"}
            </button>
            <button type="button" className={BTN} disabled={!svg} onClick={() => downloadBlob(new Blob([svg], { type: "image/svg+xml" }), `${name}.svg`)}>
              <Icon name="download" size={16} /> SVG
            </button>
          </div>
        </div>
        <div className="p-5 space-y-3">
          {error && <ErrorNote>{error}</ErrorNote>}
          {!sizeOk && <ErrorNote>Choose a width and height between 16 and {MAX_SIDE.toLocaleString("en-US")} px.</ErrorNote>}
          {!baseColor && <ErrorNote>The base colour isn't a valid colour.</ErrorNote>}
          {parsed.bad.length > 0 && <ErrorNote>Not recognised: {parsed.bad.join(", ")}</ErrorNote>}
          {previewUrl && (
            <div className="flex justify-center rounded-xl bg-surface-container-low p-3">
              <img src={previewUrl} alt={`${STYLES.find((s) => s.value === style)?.label} background preview`} className="block max-w-full max-h-[480px] w-auto h-auto rounded-lg shadow-sm" style={{ aspectRatio: `${size.w} / ${size.h}` }} />
            </div>
          )}
          <p className="text-body-sm text-on-surface-variant">The PNG is rendered at full size on your device. Large sizes like 4K can take a few seconds.</p>
        </div>
      </section>
    </div>
  );
}
