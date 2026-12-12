"use client";

/** A simple all-in-one photo editor: light and colour, film looks, crop and rotate, and text. */
import { useEffect, useMemo, useState } from "react";
import Icon from "@/components/common/Icon";
import { BTN, CARD, ErrorNote, Select, Slider, Toggle } from "../../design/components/ui";
import { adjust, mix, sharpen, vignette, type Px } from "../effects";
import { RATIOS } from "../geometry";
import { LOOKS, lookById } from "../registry";
import { LAYER_DEFAULTS, drawLayer, type TextLayer } from "../textdraw";
import { rotateCanvas, toRatio } from "../transform";
import { loadSocialFonts } from "../../social/draw";
import { LayerControls } from "./TextTools";
import { CanvasView, ExportBar, ImageDrop, SizeNote, canvasFromPx, nextFrame, pxFromCanvas, useSingleImage } from "./shared";

type Tab = "light" | "look" | "crop" | "text";
const TABS: { id: Tab; label: string; icon: string }[] = [
  { id: "light", label: "Light & colour", icon: "tune" },
  { id: "look", label: "Filters", icon: "filter_vintage" },
  { id: "crop", label: "Crop & rotate", icon: "crop_rotate" },
  { id: "text", label: "Text", icon: "title" },
];

interface Edit {
  brightness: number;
  contrast: number;
  saturation: number;
  temperature: number;
  tint: number;
  fade: number;
  sharpen: number;
  vignette: number;
  look: string;
  lookAmount: number;
  rotate: number;
  straighten: number;
  flipH: boolean;
  flipV: boolean;
  ratio: string;
  focusX: number;
  focusY: number;
  text: boolean;
  layer: TextLayer;
}

const START: Edit = {
  brightness: 0, contrast: 0, saturation: 0, temperature: 0, tint: 0, fade: 0, sharpen: 0, vignette: 0,
  look: "", lookAmount: 100,
  rotate: 0, straighten: 0, flipH: false, flipV: false, ratio: "free", focusX: 50, focusY: 50,
  text: false, layer: { ...LAYER_DEFAULTS, text: "Your text here", y: 0.85, size: 6 },
};

/** The whole edit on one image. `scale` = this image's width / the original's (so sharpening matches). */
function render(source: Px, e: Edit, scale: number): HTMLCanvasElement {
  let c = canvasFromPx(source);
  if (e.rotate || e.straighten || e.flipH || e.flipV) c = rotateCanvas(c, { angle: e.rotate + e.straighten, flipH: e.flipH, flipV: e.flipV, fill: "crop", background: "" });
  const r = RATIOS.find((x) => x.id === e.ratio)?.r;
  if (r) c = toRatio(c, r, "crop", "", e.focusX / 100, e.focusY / 100);
  let p = pxFromCanvas(c);
  if (e.brightness || e.contrast || e.saturation || e.temperature || e.tint || e.fade) p = adjust(p, e);
  const look = lookById(e.look);
  if (look) p = e.lookAmount >= 100 ? look.apply(p) : mix(p, look.apply(p), e.lookAmount / 100);
  if (e.sharpen) p = sharpen(p, e.sharpen, Math.max(0.6, 1.5 * scale));
  if (e.vignette) p = vignette(p, e.vignette, 50);
  const out = canvasFromPx(p);
  if (e.text && e.layer.text.trim()) drawLayer(out.getContext("2d")!, e.layer, out.width, out.height);
  return out;
}

export default function PhotoEditor() {
  const { img, error, load, sample, clear } = useSingleImage();
  const [e, setE] = useState<Edit>(START);
  const [tab, setTab] = useState<Tab>("light");
  const [before, setBefore] = useState(false);
  const [fonts, setFonts] = useState(false);
  const set = <K extends keyof Edit>(k: K, v: Edit[K]) => setE((c) => ({ ...c, [k]: v }));
  const setLayer = <K extends keyof TextLayer>(k: K, v: TextLayer[K]) => setE((c) => ({ ...c, layer: { ...c.layer, [k]: v } }));

  useEffect(() => {
    loadSocialFonts().then(() => setFonts(true), () => setFonts(true));
  }, []);
  useEffect(() => setE(START), [img]);

  const out = useMemo(() => (img ? render(img.preview, e, img.scale) : null), [img, e, fonts]); // eslint-disable-line react-hooks/exhaustive-deps
  const original = useMemo(() => (img ? canvasFromPx(img.preview) : null), [img]);
  const changed = JSON.stringify(e) !== JSON.stringify(START);
  const ratio = RATIOS.find((x) => x.id === e.ratio)?.r;

  return (
    <div className="space-y-5">
      {!img ? (
        <ImageDrop onFile={load} onSample={sample} />
      ) : (
        <div className="flex flex-wrap items-center justify-between gap-2">
          <SizeNote img={img} />
          <div className="flex flex-wrap gap-2">
            <button type="button" className={BTN} onClick={() => setE(START)} disabled={!changed}>
              <Icon name="restart_alt" size={16} />
              Reset all
            </button>
            <button type="button" className={BTN} onClick={clear}>
              <Icon name="swap_horiz" size={16} />
              Use another image
            </button>
          </div>
        </div>
      )}
      {error && <ErrorNote>{error}</ErrorNote>}
      {img && out && (
        <div className="grid gap-5 lg:grid-cols-[minmax(0,360px)_minmax(0,1fr)] lg:items-start">
          <section className={`${CARD} p-5 space-y-4`} aria-label="Edits">
            <div className="grid grid-cols-2 gap-2" role="tablist" aria-label="Edit groups">
              {TABS.map((t) => (
                <button key={t.id} type="button" role="tab" id={`pe-tab-${t.id}`} aria-selected={tab === t.id} aria-controls="pe-panel" className={`${BTN} justify-center ${tab === t.id ? "!bg-on-surface !text-surface" : ""}`} onClick={() => setTab(t.id)}>
                  <Icon name={t.icon} size={16} />
                  {t.label}
                </button>
              ))}
            </div>
            <div id="pe-panel" role="tabpanel" aria-labelledby={`pe-tab-${tab}`} className="space-y-4">
              {tab === "light" && (
                <>
                  <Slider id="pe-br" label="Brightness" value={e.brightness} min={-100} max={100} onChange={(v) => set("brightness", v)} />
                  <Slider id="pe-ct" label="Contrast" value={e.contrast} min={-100} max={100} onChange={(v) => set("contrast", v)} />
                  <Slider id="pe-sat" label="Saturation" value={e.saturation} min={-100} max={100} onChange={(v) => set("saturation", v)} />
                  <Slider id="pe-temp" label="Warmth" value={e.temperature} min={-100} max={100} onChange={(v) => set("temperature", v)} />
                  <Slider id="pe-tint" label="Tint (green ↔ magenta)" value={e.tint} min={-100} max={100} onChange={(v) => set("tint", v)} />
                  <Slider id="pe-fade" label="Fade" value={e.fade} min={0} max={100} onChange={(v) => set("fade", v)} />
                  <Slider id="pe-sh" label="Sharpen" value={e.sharpen} min={0} max={200} onChange={(v) => set("sharpen", v)} />
                  <Slider id="pe-vig" label="Vignette" value={e.vignette} min={0} max={100} onChange={(v) => set("vignette", v)} />
                </>
              )}
              {tab === "look" && (
                <>
                  <Select id="pe-look" label="Filter" value={e.look} onChange={(v) => set("look", v)} options={[{ value: "", label: "None" }, ...LOOKS.map((l) => ({ value: l.id, label: l.label }))]} />
                  {e.look && <Slider id="pe-la" label="Strength" value={e.lookAmount} min={0} max={100} suffix="%" onChange={(v) => set("lookAmount", v)} />}
                </>
              )}
              {tab === "crop" && (
                <>
                  <div className="flex flex-wrap gap-2">
                    <button type="button" className={BTN} onClick={() => set("rotate", (e.rotate + 270) % 360)}>
                      <Icon name="rotate_left" size={16} />
                      Left
                    </button>
                    <button type="button" className={BTN} onClick={() => set("rotate", (e.rotate + 90) % 360)}>
                      <Icon name="rotate_right" size={16} />
                      Right
                    </button>
                    <button type="button" className={BTN} aria-pressed={e.flipH} onClick={() => set("flipH", !e.flipH)}>
                      <Icon name="flip" size={16} />
                      Flip
                    </button>
                    <button type="button" className={BTN} aria-pressed={e.flipV} onClick={() => set("flipV", !e.flipV)}>
                      <Icon name="flip" size={16} className="rotate-90" />
                      Flip vertically
                    </button>
                  </div>
                  <Slider id="pe-str" label="Straighten" value={e.straighten} min={-45} max={45} step={0.5} suffix="°" onChange={(v) => set("straighten", v)} hint="The edges are trimmed so no empty corners show." />
                  <Select id="pe-ratio" label="Crop to" value={e.ratio} onChange={(v) => set("ratio", v)} options={RATIOS.map((r) => ({ value: r.id, label: r.id === "free" ? "No crop" : r.label }))} />
                  {ratio && (
                    <>
                      <Slider id="pe-fx" label="Crop position across" value={e.focusX} min={0} max={100} suffix="%" onChange={(v) => set("focusX", v)} />
                      <Slider id="pe-fy" label="Crop position down" value={e.focusY} min={0} max={100} suffix="%" onChange={(v) => set("focusY", v)} />
                    </>
                  )}
                </>
              )}
              {tab === "text" && (
                <>
                  <Toggle id="pe-text" label="Add text" checked={e.text} onChange={(v) => set("text", v)} />
                  {e.text && <LayerControls l={e.layer} set={setLayer} idp="pe" />}
                </>
              )}
            </div>
          </section>
          <div className="space-y-5 min-w-0">
            <section className={`${CARD} p-3 sm:p-5 space-y-3`} aria-label="Preview">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-body-lg font-medium text-on-surface tabular-nums">
                  {before ? "Original" : "Edited"} · {Math.round(out.width / img.scale)} × {Math.round(out.height / img.scale)} px
                </h3>
                <button
                  type="button"
                  className={BTN}
                  aria-pressed={before}
                  onPointerDown={() => setBefore(true)}
                  onPointerUp={() => setBefore(false)}
                  onPointerLeave={() => setBefore(false)}
                  onKeyDown={(k) => (k.key === " " || k.key === "Enter") && setBefore(true)}
                  onKeyUp={() => setBefore(false)}
                  disabled={!changed}
                >
                  <Icon name="compare" size={16} />
                  Hold to see original
                </button>
              </div>
              <CanvasView canvas={before ? original : out} label={before ? "Original photo" : "Edited photo"} />
            </section>
            <section className={`${CARD} p-5`} aria-label="Download">
              <ExportBar
                name={`${img.name.replace(/\.[^.]+$/, "")}-edited`}
                defaultFormat="jpeg"
                render={async () => {
                  await nextFrame();
                  return render(img.full, e, 1);
                }}
              />
            </section>
          </div>
        </div>
      )}
    </div>
  );
}
