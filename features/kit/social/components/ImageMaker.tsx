"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Icon from "@/components/common/Icon";
import { BTN, BTN_PRIMARY, CARD, ColorField, ErrorNote, FileDrop, Hint, INPUT, Label, Select, Slider, Toggle, downloadBlob } from "../../design/components/ui";
import { FONTS, canvasBlob, drawDesign, loadSocialFonts, readImage, type Design, type DrawInfo, type FontId } from "../draw";
import { PRESETS, contrast, presetById } from "../presets";
import { Preview } from "./shared";

/** Starting looks. Colours here are the user's design, not the site theme. */
const THEMES: { id: string; label: string; d: Partial<Design> }[] = [
  { id: "ink", label: "Ink", d: { bg: "solid", color1: "#111827", color2: "#374151", textColor: "#ffffff", accent: "#facc15" } },
  { id: "sunset", label: "Sunset", d: { bg: "gradient", color1: "#ea580c", color2: "#db2777", angle: 135, textColor: "#ffffff", accent: "#fde68a" } },
  { id: "ocean", label: "Ocean", d: { bg: "gradient", color1: "#0369a1", color2: "#1e3a8a", angle: 160, textColor: "#ffffff", accent: "#67e8f9" } },
  { id: "paper", label: "Paper", d: { bg: "solid", color1: "#f5f0e6", color2: "#e7dcc8", textColor: "#1f2937", accent: "#dc2626" } },
  { id: "mint", label: "Mint", d: { bg: "gradient", color1: "#d1fae5", color2: "#a7f3d0", angle: 180, textColor: "#064e3b", accent: "#059669" } },
];

const BASE: Design = {
  bg: "gradient",
  color1: "#0369a1",
  color2: "#1e3a8a",
  angle: 160,
  focusX: 50,
  focusY: 50,
  zoom: 1,
  darken: 35,
  label: "",
  headline: "",
  subline: "",
  font: "arimo",
  align: "left",
  place: "middle",
  textColor: "#ffffff",
  accent: "#67e8f9",
  accentLine: true,
  size: 100,
};

export interface MakerConfig {
  /** Preset ids offered on this page; the first is the default. Empty = all. */
  presets: string[];
  start: Partial<Design>;
}

const HEX = /^#[0-9a-f]{6}$/i;

export function ImageMaker({ presets, start }: MakerConfig) {
  const options = useMemo(() => (presets.length ? presets.map((id) => presetById(id)!).filter(Boolean) : PRESETS), [presets]);
  const [presetId, setPresetId] = useState(options[0].id);
  const preset = options.find((p) => p.id === presetId) ?? options[0];
  const [d, setD] = useState<Design>({ ...BASE, ...start });
  const [photo, setPhoto] = useState<ImageBitmap | null>(null);
  const [photoName, setPhotoName] = useState("");
  const [guides, setGuides] = useState(true);
  const [format, setFormat] = useState<"image/png" | "image/jpeg">("image/png");
  const [error, setError] = useState<string | null>(null);
  const [fontsReady, setFontsReady] = useState(false);
  const [info, setInfo] = useState<DrawInfo | null>(null);
  const [busy, setBusy] = useState(false);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const set = (patch: Partial<Design>) => setD((cur) => ({ ...cur, ...patch }));

  useEffect(() => {
    loadSocialFonts()
      .then(() => setFontsReady(true))
      .catch(() => {
        setFontsReady(true);
        setError("The fonts couldn't be loaded, so your browser's default font is used.");
      });
  }, []);

  useEffect(() => {
    const c = canvasRef.current;
    const ctx = c?.getContext("2d");
    if (!c || !ctx || !fontsReady) return;
    c.width = preset.w;
    c.height = preset.h;
    setInfo(drawDesign(ctx, d, preset, d.bg === "photo" ? photo : null));
  }, [d, preset, photo, fontsReady]);

  const pickPhoto = async (file: File) => {
    setError(null);
    try {
      const img = await readImage(file);
      photo?.close();
      setPhoto(img);
      setPhotoName(file.name);
      set({ bg: "photo", focusX: 50, focusY: 50, zoom: 1 });
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    }
  };

  const download = async () => {
    const c = canvasRef.current;
    if (!c) return;
    setBusy(true);
    try {
      const blob = await canvasBlob(c, format);
      downloadBlob(blob, `${preset.id}-${preset.w}x${preset.h}.${format === "image/png" ? "png" : "jpg"}`);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  };

  const colours = [d.textColor, d.color1, d.color2].every((c) => HEX.test(c));
  const lowContrast =
    d.bg !== "photo" && colours && Math.min(contrast(d.textColor, d.color1), d.bg === "gradient" ? contrast(d.textColor, d.color2) : 99) < 3;
  const nothing = !d.headline.trim() && !d.subline.trim() && !d.label.trim();

  return (
    <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)] lg:items-start">
      <div className="min-w-0 space-y-4">
        <section className={`${CARD} p-5 space-y-4`} aria-label="Size">
          {options.length > 1 ? (
            <Select
              id="sm-size"
              label="Size"
              value={preset.id}
              onChange={setPresetId}
              options={options.map((p) => ({ value: p.id, label: `${p.platform} · ${p.label} (${p.w} × ${p.h})` }))}
            />
          ) : (
            <p className="text-body-md text-on-surface">
              <span className="block font-medium">{preset.platform} · {preset.label}</span>
              <span className="block text-body-sm text-on-surface-variant">{preset.w} × {preset.h} px</span>
            </p>
          )}
          {preset.zones.length > 0 && <Toggle id="sm-guides" label="Show safe-area guides on the preview" checked={guides} onChange={setGuides} />}
        </section>

        <section className={`${CARD} p-5 space-y-4`} aria-label="Text">
          <div>
            <Label htmlFor="sm-headline">Headline</Label>
            <textarea id="sm-headline" rows={2} className={`${INPUT} h-auto py-2.5 resize-y`} value={d.headline} placeholder="Your big message" onChange={(e) => set({ headline: e.target.value })} />
          </div>
          <div>
            <Label htmlFor="sm-subline">Supporting line</Label>
            <textarea id="sm-subline" rows={2} className={`${INPUT} h-auto py-2.5 resize-y`} value={d.subline} placeholder="Optional detail" onChange={(e) => set({ subline: e.target.value })} />
          </div>
          <div>
            <Label htmlFor="sm-label">Small label</Label>
            <input id="sm-label" className={INPUT} value={d.label} placeholder="@handle, website or category" onChange={(e) => set({ label: e.target.value })} />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <Select id="sm-font" label="Font" value={d.font} onChange={(v) => set({ font: v as FontId })} options={Object.entries(FONTS).map(([value, f]) => ({ value, label: f.label }))} />
            <Select id="sm-align" label="Alignment" value={d.align} onChange={(v) => set({ align: v as Design["align"] })} options={[{ value: "left", label: "Left" }, { value: "center", label: "Centred" }]} />
            <Select id="sm-place" label="Position" value={d.place} onChange={(v) => set({ place: v as Design["place"] })} options={[{ value: "top", label: "Top" }, { value: "middle", label: "Middle" }, { value: "bottom", label: "Bottom" }]} />
            <ColorField id="sm-text" label="Text colour" value={d.textColor} onChange={(v) => set({ textColor: v })} />
          </div>
          <Slider id="sm-sizepct" label="Text size" value={d.size} min={50} max={180} step={5} suffix="%" onChange={(v) => set({ size: v })} hint="Long headlines are made smaller automatically so they fit." />
          <div className="grid gap-4 sm:grid-cols-2 sm:items-end">
            <Toggle id="sm-accent-on" label="Accent line above the text" checked={d.accentLine} onChange={(v) => set({ accentLine: v })} />
            {d.accentLine && <ColorField id="sm-accent" label="Accent colour" value={d.accent} onChange={(v) => set({ accent: v })} />}
          </div>
        </section>

        <section className={`${CARD} p-5 space-y-4`} aria-label="Background">
          <div>
            <span className="block mb-1.5 text-label-md font-medium text-on-surface">Quick looks</span>
            <div className="flex flex-wrap gap-2">
              {THEMES.map((t) => (
                <button key={t.id} type="button" className={BTN} onClick={() => set(t.d)}>
                  <span aria-hidden="true" className="h-4 w-4 rounded-full shadow-[inset_0_0_0_1px_var(--line)]" style={{ background: t.d.bg === "gradient" ? `linear-gradient(135deg, ${t.d.color1}, ${t.d.color2})` : t.d.color1 }} />
                  {t.label}
                </button>
              ))}
            </div>
          </div>
          <Select
            id="sm-bg"
            label="Background"
            value={d.bg}
            onChange={(v) => set({ bg: v as Design["bg"] })}
            options={[
              { value: "solid", label: "Solid colour" },
              { value: "gradient", label: "Gradient" },
              { value: "photo", label: "Photo" },
            ]}
          />
          {d.bg !== "photo" && (
            <div className="grid gap-4 sm:grid-cols-2">
              <ColorField id="sm-c1" label={d.bg === "gradient" ? "From" : "Colour"} value={d.color1} onChange={(v) => set({ color1: v })} />
              {d.bg === "gradient" && <ColorField id="sm-c2" label="To" value={d.color2} onChange={(v) => set({ color2: v })} />}
            </div>
          )}
          {d.bg === "gradient" && <Slider id="sm-angle" label="Gradient angle" value={d.angle} min={0} max={360} step={5} suffix="°" onChange={(v) => set({ angle: v })} />}
          {d.bg === "photo" && (
            <>
              <FileDrop accept="image/*" onFile={pickPhoto} icon="add_photo_alternate" title={photoName || "Choose a photo or drop it here"} subtitle="JPG, PNG, WebP or GIF. It stays on this device." />
              {photo ? (
                <>
                  <Slider id="sm-zoom" label="Zoom" value={d.zoom} min={1} max={3} step={0.05} suffix="×" onChange={(v) => set({ zoom: v })} />
                  <div className="grid gap-4 sm:grid-cols-2">
                    <Slider id="sm-fx" label="Horizontal position" value={d.focusX} min={0} max={100} suffix="%" onChange={(v) => set({ focusX: v })} />
                    <Slider id="sm-fy" label="Vertical position" value={d.focusY} min={0} max={100} suffix="%" onChange={(v) => set({ focusY: v })} />
                  </div>
                  <Slider id="sm-dark" label="Darken photo" value={d.darken} min={0} max={80} suffix="%" onChange={(v) => set({ darken: v })} hint="A darker photo makes light text easier to read." />
                </>
              ) : (
                <Hint>Until you choose a photo, the first background colour is shown.</Hint>
              )}
              <ColorField id="sm-c1p" label="Colour behind the photo" value={d.color1} onChange={(v) => set({ color1: v })} />
            </>
          )}
        </section>
      </div>

      <div className="min-w-0 lg:sticky lg:top-20 space-y-3">
        <Preview preset={preset} canvasRef={canvasRef} guides={guides} label={`Preview of your ${preset.platform} ${preset.label.toLowerCase()} image`} />
        {preset.note && <p className="text-body-sm text-on-surface-variant">{preset.note}</p>}
        {nothing && <p className="text-body-sm text-on-surface-variant">Type a headline to see it on the image.</p>}
        {info?.shrunk && <p className="text-body-sm text-on-surface-variant">The text was made smaller to fit. Shorten it for a bolder look.</p>}
        {lowContrast && (
          <p className="text-body-sm text-on-surface-variant">
            <Icon name="contrast" size={16} className="align-[-3px] mr-1" />
            The text colour is hard to read on this background. Try a lighter or darker colour.
          </p>
        )}
        {error && <ErrorNote>{error}</ErrorNote>}
        <div className="flex flex-wrap items-end gap-3">
          <div className="w-40">
            <Select id="sm-format" label="Format" value={format} onChange={(v) => setFormat(v as typeof format)} options={[{ value: "image/png", label: "PNG" }, { value: "image/jpeg", label: "JPEG" }]} />
          </div>
          <button type="button" className={`${BTN_PRIMARY} h-11`} onClick={download} disabled={busy || !fontsReady}>
            <Icon name="download" size={18} />
            Download {preset.w} × {preset.h}
          </button>
        </div>
        {guides && preset.zones.length > 0 && <Hint>The guides are only on the preview; they aren&apos;t in the downloaded image.</Hint>}
      </div>
    </div>
  );
}

const make = (presets: string[], start: Partial<Design> = {}) =>
  function Maker() {
    return <ImageMaker presets={presets} start={start} />;
  };

export const SocialImageMaker = make([], { headline: "Five things we learned shipping our first app", label: "yourblog.com" });
export const InstagramPost = make(["instagram-square", "instagram-portrait"], { headline: "Small steps every day", subline: "Swipe for the full routine", align: "center", accentLine: false, ...THEMES[1].d });
export const InstagramStory = make(["instagram-story"], { headline: "New post is live", subline: "Tap the link to read it", label: "@yourhandle", align: "center", ...THEMES[1].d });
export const LinkedInBanner = make(["linkedin-banner"], { headline: "Product designer helping teams ship calmer software", label: "yourname.com", align: "left", ...THEMES[0].d });
export const LinkedInPost = make(["linkedin-post"], { headline: "What 200 customer interviews taught us about pricing", label: "Case study", ...THEMES[3].d });
export const OgImage = make(["og-image"], { headline: "How to write a good README", subline: "A short guide with a template", label: "yourblog.com", align: "center" });
export const XHeader = make(["x-header"], { headline: "Writing about design, code and coffee", align: "center", accentLine: false, ...THEMES[2].d });
export const XPost = make(["x-post"], { headline: "We just hit 10,000 users", subline: "Thank you for every bug report and kind word", ...THEMES[0].d });
export const YouTubeBanner = make(["youtube-banner"], { headline: "Weekly cooking videos", subline: "New recipes every Friday", align: "center", accentLine: false, ...THEMES[1].d });
export const YouTubeThumbnail = make(["youtube-thumbnail"], { headline: "I tried it for 30 days", size: 130, accentLine: true, ...THEMES[0].d });
