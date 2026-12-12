"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import Icon from "@/components/common/Icon";
import CopyButton from "@/components/tools/CopyButton";
import { inspectSvg, SAMPLE_SVG, withSize, tryColor, toHex, type SvgReport } from "../engines";
import { BTN, BTN_PRIMARY, CARD, ColorField, ErrorNote, FileDrop, INPUT, Label, Select, Slider, Toggle, downloadBlob } from "./ui";

/** Checkerboard behind transparent images, drawn with theme colours. */
const CHECKER = { background: "repeating-conic-gradient(var(--c-sc-high) 0 25%, var(--c-sc-lowest) 0 50%) 0 0 / 16px 16px" };
const MAX_FILE = 10 * 1024 * 1024;

/** Paste box plus file picker, sharing one SVG source string. */
function useSvgSource() {
  const [src, setSrc] = useState(SAMPLE_SVG);
  const [name, setName] = useState("badge.svg");
  const [fileError, setFileError] = useState<string | null>(null);
  const load = async (f: File) => {
    setFileError(null);
    if (f.size > MAX_FILE) return setFileError("This file is over 10 MB. Choose a smaller SVG.");
    const text = await f.text();
    setSrc(text);
    setName(f.name);
  };
  const parsed = useMemo((): { report: SvgReport; error: null } | { report: null; error: string } => {
    try {
      return { report: inspectSvg(src), error: null };
    } catch (e) {
      return { report: null, error: e instanceof Error ? e.message : String(e) };
    }
  }, [src]);
  return { src, setSrc, name, load, fileError, ...parsed };
}

function SourceInput({ src, setSrc, load, name }: { src: string; setSrc: (s: string) => void; load: (f: File) => void; name: string }) {
  return (
    <div className="space-y-3">
      <FileDrop accept=".svg,image/svg+xml" onFile={load} icon="draw" title={name ? `${name}: choose another SVG, or drop it here` : "Choose an SVG file, or drop it here"} subtitle="Or paste the code below. It's read on your device; nothing is uploaded." />
      <div>
        <Label htmlFor="svg-src">SVG code</Label>
        <textarea id="svg-src" rows={7} spellCheck={false} value={src} onChange={(e) => setSrc(e.target.value)} className={`${INPUT} h-auto py-2.5 font-mono text-[13px] resize-y`} />
      </div>
    </div>
  );
}

/** Rendered through <img>, so scripts in the SVG never run and external files never load. */
function SafePreview({ src, size, maxH = 360 }: { src: string; size: { w: number; h: number }; maxH?: number }) {
  const url = useMemo(() => `data:image/svg+xml;charset=utf-8,${encodeURIComponent(src)}`, [src]);
  return (
    <div className="flex items-center justify-center rounded-xl p-4 shadow-[inset_0_0_0_1px_var(--line)] min-h-40" style={CHECKER}>
      <img src={url} alt="SVG preview" className="block max-w-full h-auto" style={{ maxHeight: maxH, aspectRatio: `${size.w} / ${size.h}`, width: Math.min(size.w, 2000) }} />
    </div>
  );
}

const LEVEL_STYLE = {
  danger: { icon: "gpp_bad", cls: "bg-error-container text-on-error-container" },
  warning: { icon: "warning", cls: "bg-surface-container text-on-surface" },
  info: { icon: "info", cls: "bg-surface-container-low text-on-surface-variant" },
} as const;

/** Preview an SVG safely and report its size, structure, colours and anything risky in it. */
export function SvgInspector() {
  const s = useSvgSource();
  const r = s.report;
  const dangerous = r?.issues.some((i) => i.level === "danger");
  return (
    <div className="space-y-4">
      <section className={`${CARD} p-5`} aria-label="Input">
        <SourceInput src={s.src} setSrc={s.setSrc} load={s.load} name={s.name} />
      </section>
      {s.fileError && <ErrorNote>{s.fileError}</ErrorNote>}
      {s.error && <ErrorNote>{s.error}</ErrorNote>}
      {r && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 items-start">
          <section className={`${CARD} p-5 space-y-4 min-w-0`} aria-label="Preview">
            <h2 className="font-medium text-on-surface">Preview</h2>
            <SafePreview src={s.src} size={r.size} />
            <p className="text-body-sm text-on-surface-variant">Shown as an image, so any scripts inside don't run and external files aren't loaded.</p>
            <dl className="grid grid-cols-2 gap-x-4">
              {(
                [
                  ["Size", `${r.size.w} × ${r.size.h} px`],
                  ["Aspect ratio", r.ratio],
                  ["width / height", `${r.width ?? "not set"} / ${r.height ?? "not set"}`],
                  ["viewBox", r.viewBox ?? "not set"],
                  ["Elements", String(r.elements)],
                  ["File size", `${r.bytes.toLocaleString("en-US")} bytes`],
                  ...(r.title ? [["Title", r.title]] : []),
                ] as [string, string][]
              ).map(([k, v]) => (
                <div key={k} className="border-b border-line py-2 min-w-0">
                  <dt className="text-label-sm text-on-surface-variant">{k}</dt>
                  <dd className="text-body-sm text-on-surface break-words font-mono">{v}</dd>
                </div>
              ))}
            </dl>
          </section>
          <div className="space-y-4 min-w-0">
            <section className={`${CARD} p-5`} aria-label="Safety">
              <h2 className="font-medium text-on-surface">{dangerous ? "Not safe to inline as it is" : "Safety"}</h2>
              <ul className="mt-3 space-y-2">
                {r.issues.map((i) => (
                  <li key={i.text} className={`flex gap-2 rounded-xl px-3 py-2 text-body-sm ${LEVEL_STYLE[i.level].cls}`}>
                    <Icon name={LEVEL_STYLE[i.level].icon} size={18} className="shrink-0 mt-px" />
                    <span>{i.text}</span>
                  </li>
                ))}
              </ul>
              <Link href="/tools/svg-optimizer" className={`${BTN} mt-3`}>
                <Icon name="auto_fix_high" size={16} /> Clean it in the SVG Optimizer
              </Link>
            </section>
            <section className={`${CARD} p-5`} aria-label="Elements">
              <h2 className="font-medium text-on-surface">Elements</h2>
              <ul className="mt-3 flex flex-wrap gap-1.5">
                {r.counts.map(([n, c]) => (
                  <li key={n} className="rounded-full bg-surface-container px-2.5 py-1 text-label-sm text-on-surface">
                    <span className="font-mono">{n}</span> <span className="text-on-surface-variant">× {c}</span>
                  </li>
                ))}
              </ul>
            </section>
            {(r.colors.length > 0 || r.fonts.length > 0) && (
              <section className={`${CARD} p-5`} aria-label="Colours and fonts">
                {r.colors.length > 0 && (
                  <>
                    <div className="flex items-center justify-between gap-2">
                      <h2 className="font-medium text-on-surface">Colours ({r.colors.length})</h2>
                      <CopyButton value={r.colors.join("\n")} className={BTN} iconSize={16} label="Copy all" />
                    </div>
                    <ul className="mt-3 flex flex-wrap gap-2">
                      {r.colors.map((c) => (
                        <li key={c} className="inline-flex items-center gap-1.5 rounded-full bg-surface-container-low pl-1 pr-2.5 py-1">
                          <span className="h-5 w-5 rounded-full shadow-[inset_0_0_0_1px_var(--line)]" style={{ background: c }} />
                          <span className="font-mono text-label-sm text-on-surface">{c}</span>
                        </li>
                      ))}
                    </ul>
                  </>
                )}
                {r.fonts.length > 0 && <p className="mt-3 text-body-sm text-on-surface-variant">Fonts used: {r.fonts.join(", ")}. Text in an SVG only looks right where those fonts are installed.</p>}
              </section>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

const FORMATS = [
  { value: "image/png", label: "PNG (transparent)" },
  { value: "image/webp", label: "WebP" },
  { value: "image/jpeg", label: "JPEG (no transparency)" },
];

/** Rasterise an SVG at any size. */
export function SvgToPng() {
  const s = useSvgSource();
  const [mode, setMode] = useState<"scale" | "width">("scale");
  const [scale, setScale] = useState(2);
  const [width, setWidth] = useState(1024);
  const [format, setFormat] = useState("image/png");
  const [useBg, setUseBg] = useState(false);
  const [bg, setBg] = useState("#ffffff");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const r = s.report;
  const out = r
    ? mode === "scale"
      ? { w: Math.round(r.size.w * scale), h: Math.round(r.size.h * scale) }
      : { w: Math.round(width), h: Math.round((width * r.size.h) / r.size.w) }
    : null;
  const tooBig = out ? out.w > 8192 || out.h > 8192 || out.w < 1 || out.h < 1 : false;
  const ext = format === "image/png" ? "png" : format === "image/webp" ? "webp" : "jpg";
  const fill = format === "image/jpeg" ? (tryColor(bg) ? toHex(tryColor(bg)!) : "#ffffff") : useBg && tryColor(bg) ? toHex(tryColor(bg)!) : null;

  const convert = async () => {
    if (!out || !r) return;
    setBusy(true);
    setError(null);
    try {
      const sized = withSize(s.src, out.w, out.h);
      const url = URL.createObjectURL(new Blob([sized], { type: "image/svg+xml" }));
      try {
        const img = new Image();
        await new Promise<void>((res, rej) => {
          img.onload = () => res();
          img.onerror = () => rej(new Error("The browser couldn't draw this SVG. It may be invalid or use features images can't (scripts, external files)."));
          img.src = url;
        });
        const c = document.createElement("canvas");
        c.width = out.w;
        c.height = out.h;
        const ctx = c.getContext("2d");
        if (!ctx) throw new Error("Your browser couldn't create a drawing surface.");
        if (fill) {
          ctx.fillStyle = fill;
          ctx.fillRect(0, 0, out.w, out.h);
        }
        ctx.drawImage(img, 0, 0, out.w, out.h);
        const blob = await new Promise<Blob | null>((res) => c.toBlob(res, format, 0.92));
        if (!blob) throw new Error("The image is too large for this browser. Try a smaller size.");
        downloadBlob(blob, `${s.name.replace(/\.svg$/i, "") || "image"}-${out.w}x${out.h}.${ext}`);
      } finally {
        URL.revokeObjectURL(url);
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] gap-4 items-start">
      <section className={`${CARD} p-5 space-y-4`} aria-label="Inputs">
        <SourceInput src={s.src} setSrc={s.setSrc} load={s.load} name={s.name} />
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-4">
          <Select id="sp-mode" label="Size by" value={mode} onChange={(v) => setMode(v as "scale" | "width")} options={[{ value: "scale", label: "Scale" }, { value: "width", label: "Width in pixels" }]} />
          {mode === "scale" ? (
            <Slider id="sp-scale" label="Scale" value={scale} min={0.25} max={16} step={0.25} suffix="×" onChange={setScale} />
          ) : (
            <div>
              <Label htmlFor="sp-width">Width (px)</Label>
              <input id="sp-width" type="number" min={1} max={8192} inputMode="numeric" className={INPUT} value={width} onChange={(e) => setWidth(Number(e.target.value))} />
            </div>
          )}
          <Select id="sp-format" label="Format" value={format} onChange={setFormat} options={FORMATS} />
          {format === "image/jpeg" ? <ColorField id="sp-bg" label="Background" value={bg} onChange={setBg} /> : <Toggle id="sp-usebg" label="Fill the background" checked={useBg} onChange={setUseBg} />}
          {format !== "image/jpeg" && useBg && <ColorField id="sp-bg" label="Background" value={bg} onChange={setBg} />}
        </div>
      </section>

      <section className={`${CARD} overflow-hidden min-w-0`} aria-label="Result">
        <div className="flex flex-wrap items-center justify-between gap-2 px-5 py-3 border-b border-line">
          <span className="font-medium text-on-surface">{out ? `${out.w} × ${out.h} px` : "Result"}</span>
          <button type="button" className={BTN_PRIMARY} disabled={!r || busy || tooBig} onClick={() => void convert()}>
            <Icon name="download" size={16} /> {busy ? "Converting…" : `Download ${ext.toUpperCase()}`}
          </button>
        </div>
        <div className="p-5 space-y-3">
          {s.fileError && <ErrorNote>{s.fileError}</ErrorNote>}
          {s.error && <ErrorNote>{s.error}</ErrorNote>}
          {error && <ErrorNote>{error}</ErrorNote>}
          {tooBig && <ErrorNote>Choose a size up to 8,192 px on each side.</ErrorNote>}
          {r && <SafePreview src={s.src} size={r.size} />}
          {r && (
            <p className="text-body-sm text-on-surface-variant">
              Original size {r.size.w} × {r.size.h} px{r.viewBox ? "" : " (no viewBox, so it may not scale cleanly)"}. Text uses fonts installed on this device, and external images in the SVG are not drawn.
            </p>
          )}
        </div>
      </section>
    </div>
  );
}
