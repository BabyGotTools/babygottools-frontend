"use client";

import { useEffect, useMemo, useState } from "react";
import Icon from "@/components/common/Icon";
import { BTN, CARD, ColorField, ErrorNote, Hint, Select, Slider, Toggle } from "../../design/components/ui";
import type { Px } from "../effects";
import { EFFECTS, defaults, effectById, runEffect, type Effect, type Param, type Values } from "../registry";
import { ExportBar, ImageDrop, PxView, SizeNote, canvasFromPx, useSingleImage } from "./shared";

interface Step {
  key: number;
  id: string;
  values: Values;
}

let nextKey = 1;
const step = (id: string, values?: Values): Step => ({ key: nextKey++, id, values: { ...defaults(effectById(id)!), ...values } });

export function ParamControl({ p, value, onChange, idPrefix }: { p: Param; value: number | string | boolean; onChange: (v: number | string | boolean) => void; idPrefix: string }) {
  const id = `${idPrefix}-${p.key}`;
  if (p.type === "range") return <Slider id={id} label={p.label} value={Number(value)} min={p.min} max={p.max} step={p.step ?? 1} suffix={p.suffix} hint={p.hint} onChange={onChange} />;
  if (p.type === "color") return <ColorField id={id} label={p.label} value={String(value)} onChange={onChange} />;
  return <Toggle id={id} label={p.label} checked={Boolean(value)} onChange={onChange} />;
}

/** Apply a list of effects in order. */
export function applySteps(src: Px, steps: Step[], scale: number): Px {
  let out = src;
  for (const s of steps) {
    const e = effectById(s.id);
    if (e) out = runEffect(e, out, s.values, scale);
  }
  return out;
}

/** The Image Effects editor. With `only`, it opens with that one effect (a preset page). */
export function EffectsEditor({ only, start }: { only?: string; start?: Values }) {
  const { img, error, busy, load, sample, clear } = useSingleImage();
  const [steps, setSteps] = useState<Step[]>(() => (only ? [step(only, start)] : [step("duotone")]));
  const [preview, setPreview] = useState<Px | null>(null);
  const [showOriginal, setShowOriginal] = useState(false);
  const [working, setWorking] = useState(false);
  const [adding, setAdding] = useState("grayscale");

  useEffect(() => {
    if (!img) return setPreview(null);
    setWorking(true);
    const t = setTimeout(() => {
      setPreview(applySteps(img.preview, steps, img.scale));
      setWorking(false);
    }, 60);
    return () => clearTimeout(t);
  }, [img, steps]);

  const update = (key: number, k: string, v: number | string | boolean) => setSteps((cur) => cur.map((s) => (s.key === key ? { ...s, values: { ...s.values, [k]: v } } : s)));
  const move = (i: number, d: -1 | 1) => setSteps((cur) => {
    const n = [...cur];
    const j = i + d;
    if (j < 0 || j >= n.length) return cur;
    [n[i], n[j]] = [n[j], n[i]];
    return n;
  });

  const options = useMemo(() => EFFECTS.map((e) => ({ value: e.id, label: e.label })), []);
  const single = only && steps.length === 1 && steps[0].id === only;

  return (
    <div className="space-y-5">
      {!img && <ImageDrop onFile={load} onSample={sample} />}
      {busy && <p className="text-body-md text-on-surface-variant">Opening the image…</p>}
      {error && <ErrorNote>{error}</ErrorNote>}
      <div className="grid gap-5 lg:grid-cols-[minmax(0,340px)_minmax(0,1fr)] lg:items-start">
        <section className={`${CARD} p-5 space-y-5`} aria-label="Effect settings">
          {steps.map((s, i) => {
            const e = effectById(s.id) as Effect;
            return (
              <div key={s.key} className={i ? "pt-5 border-t border-[var(--line)] space-y-4" : "space-y-4"}>
                {single ? (
                  <p className="text-body-sm text-on-surface-variant">{e.note}</p>
                ) : (
                  <div className="flex items-end gap-2">
                    <div className="min-w-0 flex-1">
                      <Select id={`fx-${s.key}`} label={steps.length > 1 ? `Effect ${i + 1}` : "Effect"} value={s.id} options={options} onChange={(id) => setSteps((cur) => cur.map((x) => (x.key === s.key ? step(id) : x)))} hint={e.note} />
                    </div>
                  </div>
                )}
                {e.params.map((p) => (
                  <ParamControl key={p.key} p={p} idPrefix={`fx-${s.key}`} value={s.values[p.key]} onChange={(v) => update(s.key, p.key, v)} />
                ))}
                <div className="flex flex-wrap gap-2">
                  <button type="button" className={BTN} onClick={() => setSteps((cur) => cur.map((x) => (x.key === s.key ? { ...x, values: defaults(e) } : x)))}>
                    <Icon name="restart_alt" size={16} />
                    Reset
                  </button>
                  {steps.length > 1 && (
                    <>
                      <button type="button" className={BTN} aria-label={`Move ${e.label} up`} disabled={i === 0} onClick={() => move(i, -1)}>
                        <Icon name="arrow_upward" size={16} />
                      </button>
                      <button type="button" className={BTN} aria-label={`Move ${e.label} down`} disabled={i === steps.length - 1} onClick={() => move(i, 1)}>
                        <Icon name="arrow_downward" size={16} />
                      </button>
                      <button type="button" className={BTN} onClick={() => setSteps((cur) => cur.filter((x) => x.key !== s.key))}>
                        <Icon name="delete" size={16} />
                        Remove
                      </button>
                    </>
                  )}
                </div>
              </div>
            );
          })}
          <div className="pt-5 border-t border-[var(--line)] flex items-end gap-2">
            <div className="min-w-0 flex-1">
              <Select id="fx-add" label="Add another effect" value={adding} options={options} onChange={setAdding} />
            </div>
            <button type="button" className={`${BTN} h-11`} onClick={() => setSteps((cur) => [...cur, step(adding)])}>
              <Icon name="add" size={16} />
              Add
            </button>
          </div>
          {steps.length > 1 && <Hint>Effects are applied from top to bottom.</Hint>}
        </section>

        <section className={`${CARD} p-3 sm:p-5 space-y-4 min-w-0`} aria-label="Preview">
          {img && preview ? (
            <>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <SizeNote img={img} />
                <div className="flex flex-wrap gap-2">
                  <button type="button" className={BTN} aria-pressed={showOriginal} onClick={() => setShowOriginal((v) => !v)}>
                    <Icon name="compare" size={16} />
                    {showOriginal ? "Showing original" : "Show original"}
                  </button>
                  <button type="button" className={BTN} onClick={clear}>
                    <Icon name="swap_horiz" size={16} />
                    Change image
                  </button>
                </div>
              </div>
              <div className="relative">
                <PxView px={showOriginal ? img.preview : preview} label={showOriginal ? "Original image" : "Image with the effect"} />
                {working && <span className="absolute top-2 right-2 rounded-full bg-surface-container px-2 py-0.5 text-label-sm text-on-surface-variant">Updating…</span>}
              </div>
              <div className="max-w-sm">
                <ExportBar name={`${img.name.replace(/\.[^.]+$/, "")}-${steps.map((s) => s.id).join("-")}`} render={() => canvasFromPx(applySteps(img.full, steps, 1))} />
              </div>
              {img.scale < 1 && <Hint>The preview is scaled down; the download is made at full size ({img.full.width} × {img.full.height} px).</Hint>}
            </>
          ) : (
            <p className="text-body-md text-on-surface-variant">Add an image to see the effect. You can also use the sample image.</p>
          )}
        </section>
      </div>
    </div>
  );
}

const make = (only?: string, start?: Values) => {
  const C = () => <EffectsEditor only={only} start={start} />;
  return C;
};

export const ImageEffects = make();
export const GrayscaleImage = make("grayscale");
export const SepiaFilter = make("sepia");
export const InvertImage = make("invert");
export const ThresholdImage = make("threshold");
export const PosterizeImage = make("posterize");
export const SolarizeImage = make("solarize");
export const GammaCorrection = make("gamma");
export const HueShift = make("hue");
export const ColorizeImage = make("colorize");
export const DuotoneGenerator = make("duotone");
export const BlurImage = make("blur");
export const SharpenImage = make("sharpen");
export const EdgeDetection = make("edges");
export const EmbossImage = make("emboss");
export const FilmGrain = make("grain");
export const VignetteEffect = make("vignette");
export const HalftoneGenerator = make("halftone");
export const PixelArtMaker = make("pixelate");
export const PhotoToSketch = make("sketch");
