"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Icon from "@/components/common/Icon";
import { CVD_INFO, type CvdType, cvdTables, deltaE, simulateCvd, simulateCvdPixels, toHex, tryColor, type RGBA } from "../engines";

const CARD = "rounded-[18px] bg-surface-container-lowest shadow-sm";
const BTN =
  "inline-flex items-center gap-1.5 h-9 px-3 rounded-full text-body-sm bg-surface-container hover:bg-surface-container-high text-on-surface transition-colors disabled:opacity-40";
const TAB = "h-9 px-4 rounded-full text-body-sm transition-colors";
const TYPES = Object.keys(CVD_INFO) as CvdType[];
const MAX_SIDE = 1600;
const DEFAULT_PALETTE = "#d55e00\n#009e73\n#0072b2\n#e69f00\n#cc79a7\n#ef4444\n#22c55e";
/** Pairs closer than this (OKLab ΔE × 100) are hard to tell apart. */
const CLOSE = 8;

/** Simulate colour vision deficiencies on an image or a list of colours. */
export default function ColorBlindness() {
  const [mode, setMode] = useState<"image" | "palette">("image");
  return (
    <div className="space-y-4">
      <div role="tablist" aria-label="What to check" className="inline-flex gap-1 rounded-full bg-surface-container-low p-1">
        {(
          [
            ["image", "An image"],
            ["palette", "A palette"],
          ] as const
        ).map(([k, label]) => (
          <button key={k} role="tab" type="button" aria-selected={mode === k} onClick={() => setMode(k)} className={`${TAB} ${mode === k ? "bg-on-surface text-surface" : "text-on-surface hover:bg-surface-container"}`}>
            {label}
          </button>
        ))}
      </div>
      {mode === "image" ? <ImageMode /> : <PaletteMode />}
    </div>
  );
}

function ImageMode() {
  const [file, setFile] = useState<File | null>(null);
  const [type, setType] = useState<CvdType>("deuteranopia");
  const [img, setImg] = useState<HTMLImageElement | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [over, setOver] = useState(false);
  const [simUrl, setSimUrl] = useState<string | null>(null);
  const [srcUrl, setSrcUrl] = useState<string | null>(null);
  const tables = useMemo(() => cvdTables(), []);
  const sim = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    if (!file) return;
    const url = URL.createObjectURL(file);
    const im = new Image();
    im.onload = () => {
      setImg(im);
      setSrcUrl(url);
      setError(null);
    };
    im.onerror = () => {
      setError("This file couldn't be opened as an image. Try a PNG, JPEG, WebP or SVG.");
      setImg(null);
    };
    im.src = url;
    return () => URL.revokeObjectURL(url);
  }, [file]);

  useEffect(() => {
    if (!img) return;
    const scale = Math.min(1, MAX_SIDE / Math.max(img.naturalWidth, img.naturalHeight));
    const w = Math.max(1, Math.round(img.naturalWidth * scale));
    const h = Math.max(1, Math.round(img.naturalHeight * scale));
    const c = sim.current ?? document.createElement("canvas");
    sim.current = c;
    c.width = w;
    c.height = h;
    const ctx = c.getContext("2d", { willReadFrequently: true });
    if (!ctx) return;
    ctx.clearRect(0, 0, w, h);
    ctx.drawImage(img, 0, 0, w, h);
    try {
      const data = ctx.getImageData(0, 0, w, h);
      simulateCvdPixels(data.data, type, tables);
      ctx.putImageData(data, 0, 0);
      setSimUrl(c.toDataURL("image/png"));
    } catch {
      setError("This image can't be read by the page.");
    }
  }, [img, type, tables]);

  const download = () => {
    if (!simUrl) return;
    const a = document.createElement("a");
    a.href = simUrl;
    a.download = `${(file?.name ?? "image").replace(/\.[^.]+$/, "")}-${type}.png`;
    a.click();
  };

  return (
    <>
      <label
        onDragOver={(e) => {
          e.preventDefault();
          setOver(true);
        }}
        onDragLeave={() => setOver(false)}
        onDrop={(e) => {
          e.preventDefault();
          setOver(false);
          if (e.dataTransfer.files[0]) setFile(e.dataTransfer.files[0]);
        }}
        className={`${CARD} flex flex-col sm:flex-row items-center gap-4 p-5 cursor-pointer border-2 border-dashed transition-colors ${over ? "border-on-surface" : "border-transparent"}`}
      >
        <span className="h-16 w-16 shrink-0 rounded-xl bg-surface-container-low inline-flex items-center justify-center">
          <Icon name="add_photo_alternate" size={28} className="text-on-surface-variant" />
        </span>
        <span className="text-center sm:text-left min-w-0">
          <span className="block text-body-lg text-on-surface break-words">{file ? file.name : "Choose an image, or drop it here"}</span>
          <span className="block text-body-sm text-on-surface-variant">A screenshot of your design, a chart or a photo. It's processed on your device; nothing is uploaded.</span>
        </span>
        <input type="file" accept="image/*" className="sr-only" onChange={(e) => setFile(e.target.files?.[0] ?? null)} />
      </label>

      {error && (
        <p role="alert" className="rounded-xl bg-error-container text-on-error-container px-4 py-3 text-body-md">
          {error}
        </p>
      )}

      <section className={`${CARD} p-5`} aria-label="Simulation">
        <div className="flex flex-wrap items-end gap-3 justify-between">
          <div className="min-w-0 w-full sm:w-auto">
            <label htmlFor="cvd-type" className="block mb-1.5 text-label-md font-medium text-on-surface">
              Simulate
            </label>
            <select
              id="cvd-type"
              value={type}
              onChange={(e) => setType(e.target.value as CvdType)}
              className="w-full sm:w-72 h-11 rounded-xl bg-surface-container-low px-3 text-body-md text-on-surface shadow-[inset_0_0_0_1px_var(--line)] outline-none focus:shadow-[inset_0_0_0_2px_var(--c-on-surface)]"
            >
              {TYPES.map((t) => (
                <option key={t} value={t}>
                  {CVD_INFO[t].label} ({CVD_INFO[t].prevalence})
                </option>
              ))}
            </select>
          </div>
          <button type="button" className={BTN} onClick={download} disabled={!simUrl}>
            <Icon name="download" size={16} /> Download PNG
          </button>
        </div>
        <p className="mt-2 text-body-sm text-on-surface-variant">{CVD_INFO[type].desc}</p>

        {srcUrl && simUrl ? (
          <div className="mt-4 grid grid-cols-1 md:grid-cols-2 gap-4">
            <figure className="min-w-0">
              <figcaption className="mb-1.5 text-label-md text-on-surface-variant">Original</figcaption>
              <img src={srcUrl} alt="Original image" className="w-full h-auto rounded-xl bg-surface-container-low" />
            </figure>
            <figure className="min-w-0">
              <figcaption className="mb-1.5 text-label-md text-on-surface-variant">As seen with {CVD_INFO[type].label.toLowerCase()}</figcaption>
              <img src={simUrl} alt={`The image as seen with ${CVD_INFO[type].label.toLowerCase()}`} className="w-full h-auto rounded-xl bg-surface-container-low" />
            </figure>
          </div>
        ) : (
          <p className="mt-4 py-6 text-body-md text-tx-faint">Choose an image to see it side by side with the simulation.</p>
        )}
      </section>
    </>
  );
}

function PaletteMode() {
  const [text, setText] = useState(DEFAULT_PALETTE);
  const parsed = useMemo(
    () =>
      text
        .split(/[\n,;]+/)
        .map((s) => s.trim())
        .filter(Boolean)
        .slice(0, 24)
        .map((s) => ({ src: s, color: tryColor(s) })),
    [text]
  );
  const colors = parsed.filter((p): p is { src: string; color: RGBA } => p.color !== null);
  const bad = parsed.filter((p) => p.color === null).map((p) => p.src);

  /* Pairs that look clearly different normally but merge under a deficiency. */
  const clashes = useMemo(() => {
    const out: { type: CvdType; a: string; b: string; d: number }[] = [];
    /* The common deficiencies only: achromatopsia (1 in 30,000) would flag nearly every pair of similar lightness. */
    for (const t of ["protanopia", "deuteranopia", "tritanopia", "deuteranomaly"] as CvdType[]) {
      for (let i = 0; i < colors.length; i++)
        for (let j = i + 1; j < colors.length; j++) {
          if (deltaE(colors[i].color, colors[j].color) < CLOSE) continue;
          const d = deltaE(simulateCvd(colors[i].color, t), simulateCvd(colors[j].color, t));
          if (d < CLOSE) out.push({ type: t, a: toHex(colors[i].color), b: toHex(colors[j].color), d });
        }
    }
    return out;
  }, [colors]);

  return (
    <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,4fr)_minmax(0,8fr)] gap-4 items-start">
      <section className={`${CARD} p-5`} aria-label="Colours">
        <label htmlFor="cvd-colors" className="block mb-1.5 text-label-md font-medium text-on-surface">
          Colours, one per line
        </label>
        <textarea
          id="cvd-colors"
          rows={9}
          spellCheck={false}
          value={text}
          onChange={(e) => setText(e.target.value)}
          className="w-full rounded-xl bg-surface-container-low px-3 py-2.5 font-mono text-body-md text-on-surface shadow-[inset_0_0_0_1px_var(--line)] outline-none focus:shadow-[inset_0_0_0_2px_var(--c-on-surface)] resize-y"
        />
        <p className="mt-1 text-label-sm text-tx-faint">Any CSS colour: hex, rgb(), hsl(), oklch() or names. Up to 24.</p>
        {bad.length > 0 && (
          <p role="alert" className="mt-3 rounded-xl bg-error-container text-on-error-container px-3 py-2 text-body-sm">
            Not recognised: {bad.join(", ")}
          </p>
        )}
      </section>

      <section className={`${CARD} p-5 min-w-0`} aria-label="Result" aria-live="polite">
        <h2 className="font-medium text-on-surface">
          {colors.length < 2 ? "Add at least two colours" : clashes.length ? `${clashes.length} pair${clashes.length > 1 ? "s" : ""} become hard to tell apart` : "Every pair stays distinguishable"}
        </h2>
        {clashes.length > 0 && (
          <ul className="mt-3 space-y-1.5">
            {clashes.slice(0, 12).map((c, i) => (
              <li key={i} className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-body-sm text-on-surface">
                <span className="inline-block h-4 w-4 rounded shadow-[inset_0_0_0_1px_var(--line)]" style={{ background: c.a }} />
                <span className="font-mono">{c.a}</span>
                <span className="text-on-surface-variant">and</span>
                <span className="inline-block h-4 w-4 rounded shadow-[inset_0_0_0_1px_var(--line)]" style={{ background: c.b }} />
                <span className="font-mono">{c.b}</span>
                <span className="text-on-surface-variant">with {CVD_INFO[c.type].label.toLowerCase()}</span>
              </li>
            ))}
          </ul>
        )}
        {clashes.length > 0 && <p className="mt-2 text-body-sm text-on-surface-variant">Don't rely on colour alone for these: add labels, patterns or a lightness difference.</p>}

        {colors.length > 0 && (
          <>
            <p className="sm:hidden mt-4 text-label-sm text-tx-faint flex items-center gap-1">
              <Icon name="swipe" size={14} /> Swipe the table sideways to see every type.
            </p>
            <div className="mt-4 overflow-x-auto" tabIndex={0} role="region" aria-label="Colours under each deficiency">
              <table className="text-body-sm">
                <thead>
                  <tr className="text-left text-on-surface-variant">
                    <th scope="col" className="py-2 pr-3 font-medium whitespace-nowrap">Normal</th>
                    {TYPES.map((t) => (
                      <th key={t} scope="col" className="py-2 pr-3 font-medium whitespace-nowrap">
                        {CVD_INFO[t].label}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {colors.map((c, i) => (
                    <tr key={i}>
                      {[c.color, ...TYPES.map((t) => simulateCvd(c.color, t))].map((x, j) => (
                        <td key={j} className="py-1 pr-3">
                          <span className="block h-9 w-24 rounded-lg shadow-[inset_0_0_0_1px_var(--line)]" style={{ background: toHex(x) }} title={toHex(x)} />
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </section>
    </div>
  );
}
