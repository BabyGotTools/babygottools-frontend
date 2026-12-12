"use client";

import { useMemo, useState } from "react";
import Icon from "@/components/common/Icon";
import { noiseSvg, svgDataUri, tryColor, toHex } from "../engines";
import { BTN, BTN_PRIMARY, CARD, CodeBlock, ColorField, ErrorNote, Slider, Toggle, downloadBlob, svgToPng } from "./ui";

/** Grain texture: copy it as CSS (inline SVG) or download a tileable PNG. */
export default function NoiseGenerator() {
  const [frequency, setFrequency] = useState(0.8);
  const [octaves, setOctaves] = useState(3);
  const [opacity, setOpacity] = useState(35);
  const [size, setSize] = useState(200);
  const [mono, setMono] = useState(true);
  const [base, setBase] = useState("#6d28d9");
  const [seed, setSeed] = useState(1);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const tile = Math.min(1024, Math.max(16, Math.round(size) || 200));
  const svg = useMemo(() => noiseSvg({ frequency, octaves, opacity: opacity / 100, size: tile, mono, seed }), [frequency, octaves, opacity, tile, mono, seed]);
  const uri = svgDataUri(svg);
  const baseColor = tryColor(base);
  const css = `.grain {\n  background-color: ${baseColor ? toHex(baseColor) : base};\n  background-image: ${uri};\n}\n\n/* Or lay the grain over any background: */\n.grain-overlay {\n  position: relative;\n  isolation: isolate;\n}\n.grain-overlay::after {\n  content: "";\n  position: absolute;\n  inset: 0;\n  z-index: -1;\n  pointer-events: none;\n  background-image: ${uri};\n  mix-blend-mode: overlay;\n}`;

  const png = async (withBase: boolean) => {
    setBusy(true);
    setError(null);
    try {
      const blob = await svgToPng(svg, tile, tile, withBase && baseColor ? toHex(baseColor) : undefined);
      downloadBlob(blob, `noise-${tile}${withBase ? "" : "-transparent"}.png`);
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
          <Slider id="nz-freq" label="Grain size" value={frequency} min={0.1} max={2} step={0.05} onChange={setFrequency} hint="Higher is finer." />
          <Slider id="nz-oct" label="Detail" value={octaves} min={1} max={6} onChange={setOctaves} />
          <Slider id="nz-op" label="Strength" value={opacity} min={0} max={100} suffix="%" onChange={setOpacity} />
          <Slider id="nz-size" label="Tile size" value={size} min={32} max={1024} step={8} suffix="px" onChange={setSize} />
          <ColorField id="nz-base" label="Background colour" value={base} onChange={setBase} />
          <Toggle id="nz-mono" label="Black-and-white grain" checked={mono} onChange={setMono} />
        </div>
        <div className="mt-5 flex flex-wrap gap-2">
          <button type="button" className={BTN} onClick={() => setSeed((s) => s + 1)}>
            <Icon name="refresh" size={16} /> New pattern
          </button>
        </div>
      </section>

      <section className={`${CARD} overflow-hidden min-w-0`} aria-label="Result">
        <div className="flex flex-wrap items-center justify-between gap-2 px-5 py-3 border-b border-line">
          <span className="font-medium text-on-surface">Result</span>
          <div className="flex flex-wrap items-center gap-1.5">
            <button type="button" className={BTN_PRIMARY} disabled={busy} onClick={() => void png(true)}>
              <Icon name="download" size={16} /> PNG
            </button>
            <button type="button" className={BTN} disabled={busy} onClick={() => void png(false)}>
              <Icon name="download" size={16} /> Transparent PNG
            </button>
            <button type="button" className={BTN} onClick={() => downloadBlob(new Blob([svg], { type: "image/svg+xml" }), "noise.svg")}>
              <Icon name="download" size={16} /> SVG
            </button>
          </div>
        </div>
        <div className="p-5 space-y-4">
          {error && <ErrorNote>{error}</ErrorNote>}
          {!baseColor && <ErrorNote>The background colour isn't a valid colour.</ErrorNote>}
          <div
            role="img"
            aria-label="Noise preview"
            className="h-64 rounded-xl shadow-[inset_0_0_0_1px_var(--line)]"
            style={{ backgroundColor: baseColor ? toHex(baseColor) : undefined, backgroundImage: uri }}
          />
          <p className="text-body-sm text-on-surface-variant">The PNG tiles seamlessly, so you can repeat it as a background. The CSS version is a {Math.round(svg.length / 100) / 10} kB inline SVG and needs no image file.</p>
          <CodeBlock label="CSS" text={css} />
        </div>
      </section>
    </div>
  );
}
