"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import CopyButton from "@/components/tools/CopyButton";
import { FEATURE_NAMES, readFont, weightName, type FontInfo } from "../engines";
import { BTN, CARD, ErrorNote, FileDrop, INPUT, Label, Slider } from "./ui";

const SIZES = [12, 14, 16, 20, 24, 32, 48, 64, 96];
const GRID_STEP = 320;
const DEFAULT_TEXT = "Sphinx of black quartz, judge my vow. 0123456789";
let fontCounter = 0;

/** Preview and inspect a local font file. */
export default function FontInspector() {
  const [file, setFile] = useState<File | null>(null);
  const [family, setFamily] = useState<string | null>(null);
  const [info, setInfo] = useState<FontInfo | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [text, setText] = useState(DEFAULT_TEXT);
  const [size, setSize] = useState(48);
  const [axes, setAxes] = useState<Record<string, number>>({});
  const [features, setFeatures] = useState<Record<string, boolean>>({});
  const [shown, setShown] = useState(GRID_STEP);
  const face = useRef<FontFace | null>(null);

  useEffect(() => {
    if (!file) return;
    let alive = true;
    setError(null);
    setInfo(null);
    setFamily(null);
    (async () => {
      const buf = new Uint8Array(await file.arrayBuffer());
      const name = `bgt-inspect-${++fontCounter}`;
      const ff = new FontFace(name, buf);
      try {
        await ff.load();
      } catch {
        if (alive) setError("This file couldn't be loaded as a font. Choose a .ttf, .otf, .woff or .woff2 file.");
        return;
      }
      if (!alive) return;
      if (face.current) document.fonts.delete(face.current);
      document.fonts.add(ff);
      face.current = ff;
      setFamily(name);
      try {
        const meta = await readFont(buf);
        if (!alive) return;
        setInfo(meta);
        setAxes(Object.fromEntries(meta.axes.map((a) => [a.tag, a.def])));
        setFeatures({});
        setShown(GRID_STEP);
        if (meta.names["Sample text"]) setText(meta.names["Sample text"]);
      } catch (e) {
        if (alive) setError(`The font loaded, but its details couldn't be read: ${e instanceof Error ? e.message : e}`);
      }
    })();
    return () => {
      alive = false;
    };
  }, [file]);

  useEffect(
    () => () => {
      if (face.current) document.fonts.delete(face.current);
    },
    []
  );

  const variation = Object.entries(axes)
    .map(([t, v]) => `"${t}" ${Math.round(v * 100) / 100}`)
    .join(", ");
  const featureCss = Object.entries(features)
    .filter(([, on]) => on)
    .map(([t]) => `"${t}" 1`)
    .join(", ");
  const style = family
    ? { fontFamily: `"${family}", system-ui, sans-serif`, fontVariationSettings: variation || undefined, fontFeatureSettings: featureCss || undefined }
    : undefined;
  const toggleable = (info?.features ?? []).filter((f) => FEATURE_NAMES[f] && !["mark", "mkmk", "ccmp", "locl", "kern", "liga", "calt"].includes(f)).slice(0, 16);

  const details = useMemo(() => {
    if (!info) return [];
    const rows: [string, string][] = [];
    const push = (k: string, v: string | number | undefined) => v !== undefined && v !== "" && rows.push([k, String(v)]);
    push("Format", info.format);
    push("Family", info.family);
    push("Style", info.style);
    push("Weight", info.weight ? `${info.weight} (${weightName(info.weight)})` : undefined);
    push("Italic", info.italic === undefined ? undefined : info.italic ? "Yes" : "No");
    push("Variable axes", info.axes.length ? info.axes.map((a) => `${a.name || a.tag} ${a.min}–${a.max}`).join(", ") : info.limited ? undefined : "None (static font)");
    push("Glyphs", info.glyphs?.toLocaleString("en-US"));
    push("Characters", info.codepointCount ? info.codepointCount.toLocaleString("en-US") : undefined);
    push("Scripts", info.scripts.join(", "));
    push("Colour glyphs", info.limited ? undefined : info.color ? "Yes" : "No");
    push("Units per em", info.unitsPerEm);
    push("Cap height / x-height", info.capHeight && info.xHeight ? `${info.capHeight} / ${info.xHeight}` : undefined);
    push("Ascender / descender", info.ascender !== undefined ? `${info.ascender} / ${info.descender}` : undefined);
    push("Embedding", info.embedding);
    push("Vendor", info.vendor);
    for (const [k, v] of Object.entries(info.names)) if (!["Family", "Subfamily", "Typographic family", "Typographic subfamily", "Sample text"].includes(k)) push(k, v);
    return rows;
  }, [info]);

  const cssSnippet = info?.family
    ? `@font-face {\n  font-family: "${info.family}";\n  src: url("/fonts/${file?.name ?? "font.woff2"}");\n  font-weight: ${info.axes.find((a) => a.tag === "wght") ? `${info.axes.find((a) => a.tag === "wght")!.min} ${info.axes.find((a) => a.tag === "wght")!.max}` : (info.weight ?? 400)};\n  font-style: ${info.italic ? "italic" : "normal"};\n  font-display: swap;\n}`
    : "";

  return (
    <div className="space-y-4">
      <FileDrop
        accept=".ttf,.otf,.woff,.woff2,.ttc,font/*"
        onFile={setFile}
        icon="font_download"
        title={file ? file.name : "Choose a font file, or drop it here"}
        subtitle="TTF, OTF, WOFF or WOFF2. It's opened on your device; nothing is uploaded or installed."
      />
      {error && <ErrorNote>{error}</ErrorNote>}

      {family && (
        <>
          <section className={`${CARD} p-5`} aria-label="Preview">
            <div className="grid grid-cols-1 md:grid-cols-[minmax(0,1fr)_minmax(0,18rem)] gap-4 items-start">
              <div className="min-w-0">
                <Label htmlFor="fi-text">Preview text</Label>
                <input id="fi-text" className={INPUT} value={text} onChange={(e) => setText(e.target.value)} />
              </div>
              <Slider id="fi-size" label="Size" value={size} min={8} max={200} suffix="px" onChange={setSize} />
            </div>
            {info && info.axes.length > 0 && (
              <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-3">
                {info.axes.map((a) => (
                  <Slider key={a.tag} id={`fi-axis-${a.tag}`} label={`${a.name || a.tag} (${a.tag})`} value={axes[a.tag] ?? a.def} min={a.min} max={a.max} step={a.max - a.min > 20 ? 1 : 0.1} onChange={(v) => setAxes((s) => ({ ...s, [a.tag]: v }))} />
                ))}
              </div>
            )}
            {toggleable.length > 0 && (
              <fieldset className="mt-4">
                <legend className="mb-1.5 text-label-md font-medium text-on-surface">OpenType features</legend>
                <div className="flex flex-wrap gap-2">
                  {toggleable.map((f) => (
                    <button key={f} type="button" aria-pressed={Boolean(features[f])} onClick={() => setFeatures((s) => ({ ...s, [f]: !s[f] }))} className={`${BTN} ${features[f] ? "!bg-on-surface !text-surface" : ""}`} title={FEATURE_NAMES[f]}>
                      <span className="font-mono">{f}</span> {FEATURE_NAMES[f]}
                    </button>
                  ))}
                </div>
              </fieldset>
            )}
            <p className="mt-5 text-on-surface break-words leading-tight" style={{ ...style, fontSize: size }}>
              {text || DEFAULT_TEXT}
            </p>
          </section>

          <section className={`${CARD} p-5 overflow-hidden`} aria-label="Sizes">
            <h2 className="font-medium text-on-surface mb-3">Sizes</h2>
            <div className="space-y-2">
              {SIZES.map((s) => (
                <div key={s} className="grid grid-cols-[3rem_minmax(0,1fr)] items-baseline gap-3">
                  <span className="text-label-sm text-tx-faint tabular-nums">{s}px</span>
                  <span className="text-on-surface truncate" style={{ ...style, fontSize: s }}>
                    {text || DEFAULT_TEXT}
                  </span>
                </div>
              ))}
            </div>
          </section>

          {info?.limited && <p className={`${CARD} p-5 text-body-md text-on-surface-variant`}>{info.limited}</p>}

          {info && !info.limited && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 items-start">
              <section className={`${CARD} p-5`} aria-label="Details">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="font-medium text-on-surface">Details</h2>
                  <CopyButton value={details.map(([k, v]) => `${k}: ${v}`).join("\n")} className={BTN} iconSize={16} label="Copy all" />
                </div>
                <dl className="mt-3">
                  {details.map(([k, v]) => (
                    <div key={k} className="grid grid-cols-[minmax(0,10rem)_minmax(0,1fr)] gap-3 border-b border-line py-2 last:border-b-0">
                      <dt className="text-body-sm text-on-surface-variant">{k}</dt>
                      <dd className="text-body-sm text-on-surface break-words">{v}</dd>
                    </div>
                  ))}
                </dl>
              </section>
              <div className="space-y-4 min-w-0">
                {info.features.length > 0 && (
                  <section className={`${CARD} p-5`} aria-label="Features">
                    <h2 className="font-medium text-on-surface">OpenType features ({info.features.length})</h2>
                    <ul className="mt-3 flex flex-wrap gap-1.5">
                      {info.features.map((f) => (
                        <li key={f} className="rounded-full bg-surface-container px-2.5 py-1 text-label-sm text-on-surface" title={FEATURE_NAMES[f] ?? f}>
                          <span className="font-mono">{f}</span>
                          {FEATURE_NAMES[f] ? <span className="text-on-surface-variant"> {FEATURE_NAMES[f]}</span> : null}
                        </li>
                      ))}
                    </ul>
                  </section>
                )}
                {cssSnippet && (
                  <section className={`${CARD} p-5`} aria-label="CSS">
                    <div className="flex items-center justify-between gap-2 mb-2">
                      <h2 className="font-medium text-on-surface">@font-face</h2>
                      <CopyButton value={cssSnippet} className={BTN} iconSize={16} label="Copy" />
                    </div>
                    <pre tabIndex={0} className="overflow-auto rounded-xl bg-surface-container-low p-4 font-mono text-[13px] leading-relaxed text-on-surface">
                      {cssSnippet}
                    </pre>
                  </section>
                )}
              </div>
            </div>
          )}

          {info && info.codepoints.length > 0 && (
            <section className={`${CARD} p-5`} aria-label="Characters">
              <h2 className="font-medium text-on-surface">Characters ({info.codepointCount.toLocaleString("en-US")})</h2>
              <ul className="mt-3 grid grid-cols-[repeat(auto-fill,minmax(52px,1fr))] gap-1.5">
                {info.codepoints
                  .filter((c) => c > 0x20 && !(c >= 0x7f && c <= 0xa0))
                  .slice(0, shown)
                  .map((c) => {
                    const ch = String.fromCodePoint(c);
                    const code = `U+${c.toString(16).toUpperCase().padStart(4, "0")}`;
                    return (
                      <li key={c}>
                        <span className="flex flex-col items-center justify-center h-14 rounded-lg bg-surface-container-low text-on-surface" title={code}>
                          <span className="text-[22px] leading-none" style={style}>
                            {ch}
                          </span>
                          <span className="mt-1 text-[10px] text-tx-faint font-mono">{code.slice(2)}</span>
                        </span>
                      </li>
                    );
                  })}
              </ul>
              {info.codepoints.length > shown && (
                <button type="button" className={`${BTN} mt-3`} onClick={() => setShown((n) => n + GRID_STEP * 3)}>
                  Show more
                </button>
              )}
            </section>
          )}
        </>
      )}
    </div>
  );
}
