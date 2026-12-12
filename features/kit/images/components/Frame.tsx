"use client";

import { useEffect, useMemo, useState } from "react";
import Icon from "@/components/common/Icon";
import { BTN, CARD, ColorField, ErrorNote, Hint, Select, Slider, Toggle } from "../../design/components/ui";
import type { Px } from "../effects";
import { CanvasView, ExportBar, ImageDrop, SizeNote, canvasFromPx, useSingleImage } from "./shared";

export interface FrameOptions {
  /** Corner radius of the photo, in px of the source. */
  radius: number;
  border: number;
  borderColor: string;
  /** Space between the photo and the border (a mat). */
  padding: number;
  paddingColor: string;
  shadow: number;
  shadowY: number;
  shadowOpacity: number;
  /** Space around everything. */
  margin: number;
  /** "" = transparent. */
  background: string;
}

const roundRect = (g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) => {
  const rr = Math.max(0, Math.min(r, w / 2, h / 2));
  g.beginPath();
  g.roundRect(x, y, w, h, rr);
};

/** Draw the photo with rounded corners, an optional mat, border, shadow and margin. `s` scales every size (for previews). */
export function drawFrame(src: CanvasImageSource & { width: number; height: number }, o: FrameOptions, s = 1): HTMLCanvasElement {
  const w = src.width, h = src.height;
  const pad = o.padding * s, bw = o.border * s, m = o.margin * s, r = o.radius * s;
  const innerW = w + pad * 2, innerH = h + pad * 2;
  const outerW = innerW + bw * 2, outerH = innerH + bw * 2;
  const c = document.createElement("canvas");
  c.width = Math.max(1, Math.round(outerW + m * 2));
  c.height = Math.max(1, Math.round(outerH + m * 2));
  const g = c.getContext("2d")!;
  if (o.background) {
    g.fillStyle = o.background;
    g.fillRect(0, 0, c.width, c.height);
  }
  // The outer shape's radius grows with the mat and border so corners stay parallel.
  const outerR = r > 0 ? r + pad + bw : 0;
  const hasFrame = bw > 0 || pad > 0;
  if (o.shadow > 0 && o.shadowOpacity > 0) {
    g.save();
    g.shadowColor = `rgba(0,0,0,${o.shadowOpacity / 100})`;
    g.shadowBlur = o.shadow * s;
    g.shadowOffsetY = o.shadowY * s;
    roundRect(g, m, m, outerW, outerH, outerR);
    g.fillStyle = hasFrame ? (bw > 0 ? o.borderColor : o.paddingColor) : "#000";
    g.fill();
    g.restore();
  }
  if (bw > 0) {
    roundRect(g, m, m, outerW, outerH, outerR);
    g.fillStyle = o.borderColor;
    g.fill();
  }
  if (pad > 0) {
    roundRect(g, m + bw, m + bw, innerW, innerH, r > 0 ? r + pad : 0);
    g.fillStyle = o.paddingColor;
    g.fill();
  }
  g.save();
  roundRect(g, m + bw + pad, m + bw + pad, w, h, r);
  g.clip();
  g.clearRect(m + bw + pad, m + bw + pad, w, h);
  if (o.background && !hasFrame) {
    // The shadow fill sits under the photo; clear it so transparent photos stay see-through.
    g.fillStyle = o.background;
    g.fillRect(m + bw + pad, m + bw + pad, w, h);
  } else if (hasFrame) {
    g.fillStyle = pad > 0 ? o.paddingColor : o.borderColor;
    g.fillRect(m + bw + pad, m + bw + pad, w, h);
  }
  g.drawImage(src, m + bw + pad, m + bw + pad, w, h);
  g.restore();
  return c;
}

const NONE: FrameOptions = { radius: 0, border: 0, borderColor: "#ffffff", padding: 0, paddingColor: "#ffffff", shadow: 0, shadowY: 0, shadowOpacity: 0, margin: 0, background: "" };

type FrameState = ReturnType<typeof useSingleImage> & { out: HTMLCanvasElement | null; scale: number; opts: FrameOptions };

/** One image plus a live preview of it framed with the options `make` returns (it may depend on the image size). */
function useFrame(make: (full: Px | null) => FrameOptions): FrameState {
  const st = useSingleImage();
  const opts = make(st.img?.full ?? null);
  const preview = useMemo(() => (st.img ? canvasFromPx(st.img.preview) : null), [st.img]);
  const scale = st.img ? st.img.preview.width / st.img.full.width : 1;
  const [out, setOut] = useState<HTMLCanvasElement | null>(null);
  const key = JSON.stringify(opts);
  useEffect(() => {
    setOut(preview ? drawFrame(preview, opts, scale) : null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [preview, scale, key]);
  return { ...st, out, scale, opts };
}

function Layout({ state, controls, name }: { state: FrameState; controls: React.ReactNode; name: (n: string) => string }) {
  const { img, error, busy, load, sample, clear, out, scale, opts } = state;
  return (
    <div className="space-y-5">
      {!img && <ImageDrop onFile={load} onSample={sample} />}
      {busy && <p className="text-body-md text-on-surface-variant">Opening the image…</p>}
      {error && <ErrorNote>{error}</ErrorNote>}
      {img && out && (
        <div className="grid gap-5 lg:grid-cols-[minmax(0,320px)_minmax(0,1fr)] lg:items-start">
          <section className={`${CARD} p-5 space-y-4`} aria-label="Settings">
            {controls}
            <p className="text-body-md text-on-surface tabular-nums">
              Result: {Math.round(out.width / scale)} × {Math.round(out.height / scale)} px
            </p>
          </section>
          <section className={`${CARD} p-3 sm:p-5 space-y-4 min-w-0`} aria-label="Preview">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <SizeNote img={img} />
              <button type="button" className={BTN} onClick={clear}>
                <Icon name="swap_horiz" size={16} />
                Change image
              </button>
            </div>
            <CanvasView canvas={out} label="Result" />
            <div className="max-w-sm">
              <ExportBar name={name(img.name.replace(/\.[^.]+$/, ""))} render={() => drawFrame(canvasFromPx(img.full), opts)} />
            </div>
          </section>
        </div>
      )}
    </div>
  );
}

/** Round the corners of an image, leaving them transparent. */
export function RoundedCorners() {
  const [radius, setRadius] = useState(48);
  const [unit, setUnit] = useState<"px" | "%">("px");
  const [bgOn, setBgOn] = useState(false);
  const [bg, setBg] = useState("#ffffff");
  const state = useFrame((full) => ({
    ...NONE,
    radius: full && unit === "%" ? (Math.min(full.width, full.height) / 2) * (radius / 100) : radius,
    background: bgOn ? bg : "",
  }));
  return (
    <Layout
      state={state}
      name={(n) => `${n}-rounded`}
      controls={
        <>
          <Select id="rc-unit" label="Measure the radius in" value={unit} onChange={(v) => (setUnit(v as "px" | "%"), setRadius(v === "%" ? 20 : 48))} options={[{ value: "px", label: "Pixels" }, { value: "%", label: "Percent (100% = pill or circle)" }]} />
          <Slider id="rc-r" label="Corner radius" value={radius} min={0} max={unit === "%" ? 100 : 600} suffix={unit} onChange={setRadius} />
          <Toggle id="rc-bgon" label="Fill the corners with a colour" checked={bgOn} onChange={setBgOn} />
          {bgOn && <ColorField id="rc-bg" label="Corner colour" value={bg} onChange={setBg} />}
          <Hint>Save as PNG or WebP to keep the corners transparent; JPG fills them with a colour.</Hint>
        </>
      }
    />
  );
}

const STYLES: { id: string; label: string; o: Partial<FrameOptions> }[] = [
  { id: "polaroid", label: "Instant photo", o: { border: 0, padding: 40, paddingColor: "#ffffff", radius: 0, shadow: 30, shadowY: 12, shadowOpacity: 30, margin: 60, background: "#f1f5f9" } },
  { id: "thin", label: "Thin black line", o: { border: 6, borderColor: "#111111", padding: 0, radius: 0, shadow: 0, shadowOpacity: 0, margin: 0, background: "" } },
  { id: "card", label: "Soft card", o: { border: 0, padding: 0, radius: 32, shadow: 50, shadowY: 20, shadowOpacity: 35, margin: 80, background: "#e2e8f0" } },
  { id: "gallery", label: "Gallery mat", o: { border: 18, borderColor: "#1f2937", padding: 70, paddingColor: "#fafaf9", radius: 0, shadow: 24, shadowY: 10, shadowOpacity: 25, margin: 50, background: "#f5f5f4" } },
  { id: "rounded", label: "Rounded with border", o: { border: 10, borderColor: "#ffffff", padding: 0, radius: 40, shadow: 30, shadowY: 10, shadowOpacity: 30, margin: 60, background: "" } },
];

/** Borders, a mat, rounded corners, a drop shadow and a background around a photo. */
export function ImageBorder() {
  const [o, setO] = useState<FrameOptions>({ ...NONE, ...STYLES[0].o });
  const [style, setStyle] = useState("polaroid");
  const set = <K extends keyof FrameOptions>(k: K, v: FrameOptions[K]) => (setStyle("custom"), setO((cur) => ({ ...cur, [k]: v })));
  const state = useFrame(() => o);
  return (
    <Layout
      state={state}
      name={(n) => `${n}-framed`}
      controls={
        <>
          <Select id="ib-style" label="Start from" value={style} onChange={(v) => { setStyle(v); const s = STYLES.find((x) => x.id === v); if (s) setO({ ...NONE, ...s.o }); }} options={[...STYLES.map((s) => ({ value: s.id, label: s.label })), { value: "custom", label: "Custom" }]} />
          <Slider id="ib-border" label="Border" value={o.border} min={0} max={200} suffix="px" onChange={(v) => set("border", v)} />
          {o.border > 0 && <ColorField id="ib-bc" label="Border colour" value={o.borderColor} onChange={(v) => set("borderColor", v)} />}
          <Slider id="ib-pad" label="Mat (space inside the border)" value={o.padding} min={0} max={300} suffix="px" onChange={(v) => set("padding", v)} />
          {o.padding > 0 && <ColorField id="ib-pc" label="Mat colour" value={o.paddingColor} onChange={(v) => set("paddingColor", v)} />}
          <Slider id="ib-radius" label="Rounded corners" value={o.radius} min={0} max={300} suffix="px" onChange={(v) => set("radius", v)} />
          <Slider id="ib-shadow" label="Shadow softness" value={o.shadow} min={0} max={150} suffix="px" onChange={(v) => set("shadow", v)} />
          {o.shadow > 0 && (
            <>
              <Slider id="ib-sy" label="Shadow offset" value={o.shadowY} min={-80} max={80} suffix="px" onChange={(v) => set("shadowY", v)} />
              <Slider id="ib-so" label="Shadow darkness" value={o.shadowOpacity} min={0} max={100} suffix="%" onChange={(v) => set("shadowOpacity", v)} />
            </>
          )}
          <Slider id="ib-margin" label="Space around" value={o.margin} min={0} max={400} suffix="px" onChange={(v) => set("margin", v)} hint={o.shadow > 0 && o.margin < o.shadow ? "Add space around so the shadow isn't cut off." : undefined} />
          <Toggle id="ib-bgon" label="Background colour (off = transparent)" checked={!!o.background} onChange={(v) => set("background", v ? "#f1f5f9" : "")} />
          {o.background && <ColorField id="ib-bg" label="Background" value={o.background} onChange={(v) => set("background", v)} />}
        </>
      }
    />
  );
}
