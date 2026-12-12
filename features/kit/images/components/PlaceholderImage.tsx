"use client";

/** Make placeholder images of any size, as PNG, JPG, WebP or SVG. */
import { useMemo, useState } from "react";
import Icon from "@/components/common/Icon";
import CopyButton from "@/components/tools/CopyButton";
import { BTN, BTN_PRIMARY, CARD, ColorField, ErrorNote, Select, Slider, Toggle, downloadBlob } from "../../design/components/ui";
import { PLACEHOLDER_DEFAULTS, PLACEHOLDER_PRESETS, placeholderSvg, svgDataUri, type PlaceholderOptions } from "../placeholder";
import { CHECKER_STYLE, encode } from "./shared";

const MAX_SIDE = 8000;
type Fmt = "png" | "jpeg" | "webp" | "svg";

function Num({ id, label, value, onChange }: { id: string; label: string; value: number; onChange: (v: number) => void }) {
  return (
    <div>
      <label htmlFor={id} className="block text-label-md font-medium text-on-surface mb-1.5">
        {label}
      </label>
      <input id={id} type="number" inputMode="numeric" min={1} max={MAX_SIDE} className="w-full h-10 rounded-lg bg-surface-container-low px-3 text-body-md text-on-surface tabular-nums" value={value || ""} onChange={(e) => onChange(Math.min(MAX_SIDE, Math.max(0, Math.round(Number(e.target.value) || 0))))} />
    </div>
  );
}

export default function PlaceholderImage() {
  const [o, setO] = useState<PlaceholderOptions>(PLACEHOLDER_DEFAULTS);
  const [fmt, setFmt] = useState<Fmt>("png");
  const [err, setErr] = useState<string | null>(null);
  const set = <K extends keyof PlaceholderOptions>(k: K, v: PlaceholderOptions[K]) => setO((c) => ({ ...c, [k]: v }));
  const valid = o.width >= 1 && o.height >= 1;
  const svg = useMemo(() => (valid ? placeholderSvg(o) : ""), [o, valid]);
  const uri = useMemo(() => (svg ? svgDataUri(svg) : ""), [svg]);
  const preset = PLACEHOLDER_PRESETS.find((p) => p.w === o.width && p.h === o.height);
  const fileBase = `placeholder-${o.width}x${o.height}`;

  const download = async () => {
    setErr(null);
    try {
      if (fmt === "svg") return downloadBlob(new Blob([svg], { type: "image/svg+xml" }), `${fileBase}.svg`);
      const img = new Image();
      img.src = uri;
      await img.decode();
      const c = document.createElement("canvas");
      c.width = o.width;
      c.height = o.height;
      c.getContext("2d")!.drawImage(img, 0, 0, o.width, o.height);
      downloadBlob(await encode(c, fmt, 0.92, o.background), `${fileBase}.${fmt === "jpeg" ? "jpg" : fmt}`);
    } catch (e) {
      setErr(e instanceof Error ? e.message : String(e));
    }
  };

  return (
    <div className="grid gap-5 lg:grid-cols-[minmax(0,340px)_minmax(0,1fr)] lg:items-start">
      <section className={`${CARD} p-5 space-y-4`} aria-label="Settings">
        <Select id="ph-preset" label="Common sizes" value={preset ? `${preset.w}x${preset.h}` : "custom"} onChange={(v) => {
          const p = PLACEHOLDER_PRESETS.find((x) => `${x.w}x${x.h}` === v);
          if (p) setO((c) => ({ ...c, width: p.w, height: p.h }));
        }} options={[...PLACEHOLDER_PRESETS.map((p) => ({ value: `${p.w}x${p.h}`, label: p.label })), ...(preset ? [] : [{ value: "custom", label: "Custom size" }])]} />
        <div className="grid grid-cols-2 gap-3">
          <Num id="ph-w" label="Width (px)" value={o.width} onChange={(v) => set("width", v)} />
          <Num id="ph-h" label="Height (px)" value={o.height} onChange={(v) => set("height", v)} />
        </div>
        <div>
          <label htmlFor="ph-text" className="block text-label-md font-medium text-on-surface mb-1.5">
            Text
          </label>
          <textarea id="ph-text" rows={2} className="w-full rounded-lg bg-surface-container-low px-3 py-2 text-body-md text-on-surface" value={o.text} placeholder={`${o.width} × ${o.height}`} onChange={(e) => set("text", e.target.value)} />
          <p className="mt-1 text-label-sm text-on-surface-variant">Leave empty to show the size.</p>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <ColorField id="ph-bg" label="Background" value={o.background} onChange={(v) => set("background", v)} />
          <ColorField id="ph-fg" label="Text colour" value={o.color} onChange={(v) => set("color", v)} />
        </div>
        <Slider id="ph-fs" label="Text size" value={o.fontSize} min={0} max={400} suffix={o.fontSize ? " px" : ""} onChange={(v) => set("fontSize", v)} hint={o.fontSize ? undefined : "0 = sized to fit automatically."} />
        <Toggle id="ph-bold" label="Bold" checked={o.bold} onChange={(v) => set("bold", v)} />
        <Select id="ph-fmt" label="Save as" value={fmt} onChange={(v) => setFmt(v as Fmt)} options={[{ value: "png", label: "PNG" }, { value: "jpeg", label: "JPG" }, { value: "webp", label: "WebP" }, { value: "svg", label: "SVG (tiny, any size)" }]} />
        <button type="button" className={`${BTN_PRIMARY} h-11 w-full justify-center`} disabled={!valid} onClick={download}>
          <Icon name="download" size={18} />
          Download {fmt === "jpeg" ? "JPG" : fmt.toUpperCase()}
        </button>
        {!valid && <ErrorNote>Enter a width and height of at least 1 px.</ErrorNote>}
        {err && <ErrorNote>{err}</ErrorNote>}
      </section>
      <div className="space-y-5 min-w-0">
        <section className={`${CARD} p-3 sm:p-5 space-y-3`} aria-label="Preview">
          <h3 className="text-body-lg font-medium text-on-surface tabular-nums">
            {o.width} × {o.height} px
          </h3>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {uri && <img src={uri} alt={`Placeholder image, ${o.width} by ${o.height} pixels`} style={CHECKER_STYLE} className="block max-w-full h-auto max-h-[60vh] mx-auto rounded-lg" />}
        </section>
        {svg && (
          <section className={`${CARD} p-3 sm:p-5 space-y-3`} aria-label="Use in code">
            <h3 className="text-body-lg font-medium text-on-surface">Use it without a file</h3>
            <p className="text-body-sm text-on-surface-variant">Paste the data URI into an img src or CSS background, or paste the SVG straight into HTML.</p>
            <div className="flex flex-wrap gap-2">
              <CopyButton value={uri} className={BTN} iconSize={16} label="Copy data URI" />
              <CopyButton value={svg} className={BTN} iconSize={16} label="Copy SVG" />
              <CopyButton value={`<img src="${uri}" width="${o.width}" height="${o.height}" alt="">`} className={BTN} iconSize={16} label="Copy <img> tag" />
            </div>
          </section>
        )}
      </div>
    </div>
  );
}
