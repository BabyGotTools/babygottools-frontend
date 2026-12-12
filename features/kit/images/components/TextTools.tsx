"use client";

import { useEffect, useMemo, useRef, useState, type PointerEvent as RPointerEvent } from "react";
import Icon from "@/components/common/Icon";
import { BTN, CARD, ColorField, ErrorNote, Hint, INPUT, Label, Select, Slider, Toggle } from "../../design/components/ui";
import { FONTS, loadSocialFonts, type FontId } from "../../social/draw";
import { LAYER_DEFAULTS, drawCaption, drawLayer, type CaptionOptions, type Drawn, type TextLayer } from "../textdraw";
import { CHECKER_STYLE, ExportBar, ImageDrop, SizeNote, canvasFromPx, useSingleImage, type Loaded } from "./shared";

const FONT_OPTIONS = (Object.keys(FONTS) as FontId[]).map((f) => ({ value: f, label: FONTS[f].label }));

function useFonts() {
  const [ready, setReady] = useState(false);
  useEffect(() => {
    loadSocialFonts()
      .catch(() => undefined)
      .finally(() => setReady(true));
  }, []);
  return ready;
}

function Frame({ img, clear, children }: { img: Loaded; clear: () => void; children: React.ReactNode }) {
  return (
    <section className={`${CARD} p-3 sm:p-5 space-y-3 min-w-0`} aria-label="Preview">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <SizeNote img={img} />
        <button type="button" className={BTN} onClick={clear}>
          <Icon name="swap_horiz" size={16} />
          Change image
        </button>
      </div>
      {children}
    </section>
  );
}

/* ------------------------------------ add text ------------------------------------ */

/** Text layer settings (shared by Add Text; Meme uses a few of them). */
export function LayerControls({ l, set, idp }: { l: TextLayer; set: <K extends keyof TextLayer>(k: K, v: TextLayer[K]) => void; idp: string }) {
  return (
    <>
      <div>
        <Label htmlFor={`${idp}-text`}>Text</Label>
        <textarea id={`${idp}-text`} rows={3} className={`${INPUT} h-auto py-2 resize-y`} value={l.text} onChange={(e) => set("text", e.target.value)} />
      </div>
      <Select id={`${idp}-font`} label="Font" value={l.font} options={FONT_OPTIONS} onChange={(v) => set("font", v as FontId)} />
      <Slider id={`${idp}-size`} label="Size" value={l.size} min={1} max={30} step={0.5} suffix="%" onChange={(v) => set("size", v)} hint="Percent of the image width, so it looks the same at any size." />
      <div className="flex flex-wrap gap-x-5 gap-y-2">
        <Toggle id={`${idp}-b`} label="Bold" checked={l.bold} onChange={(v) => set("bold", v)} />
        <Toggle id={`${idp}-i`} label="Italic" checked={l.italic} onChange={(v) => set("italic", v)} />
        <Toggle id={`${idp}-u`} label="Capitals" checked={l.uppercase} onChange={(v) => set("uppercase", v)} />
        <Toggle id={`${idp}-sh`} label="Shadow" checked={l.shadow} onChange={(v) => set("shadow", v)} />
      </div>
      <ColorField id={`${idp}-color`} label="Text colour" value={l.color} onChange={(v) => set("color", v)} />
      <Slider id={`${idp}-sw`} label="Outline" value={l.strokeWidth} min={0} max={30} suffix="%" onChange={(v) => set("strokeWidth", v)} />
      {l.strokeWidth > 0 && <ColorField id={`${idp}-stroke`} label="Outline colour" value={l.stroke} onChange={(v) => set("stroke", v)} />}
      <Toggle id={`${idp}-box`} label="Background box" checked={!!l.box} onChange={(v) => set("box", v ? "#000000" : "")} />
      {l.box && (
        <>
          <ColorField id={`${idp}-boxc`} label="Box colour" value={l.box} onChange={(v) => set("box", v)} />
          <Slider id={`${idp}-boxo`} label="Box opacity" value={l.boxOpacity} min={10} max={100} suffix="%" onChange={(v) => set("boxOpacity", v)} />
        </>
      )}
      <Select id={`${idp}-align`} label="Align lines" value={l.align} options={[{ value: "left", label: "Left" }, { value: "center", label: "Centre" }, { value: "right", label: "Right" }]} onChange={(v) => set("align", v as CanvasTextAlign)} />
      <Slider id={`${idp}-x`} label="Across" value={Math.round(l.x * 100)} min={0} max={100} suffix="%" onChange={(v) => set("x", v / 100)} />
      <Slider id={`${idp}-y`} label="Down" value={Math.round(l.y * 100)} min={0} max={100} suffix="%" onChange={(v) => set("y", v / 100)} />
      <Slider id={`${idp}-w`} label="Wrap width" value={Math.round(l.width * 100)} min={10} max={100} suffix="%" onChange={(v) => set("width", v / 100)} />
      <Slider id={`${idp}-rot`} label="Rotate" value={l.rotate} min={-180} max={180} suffix="°" onChange={(v) => set("rotate", v)} />
      <Slider id={`${idp}-op`} label="Opacity" value={l.opacity} min={5} max={100} suffix="%" onChange={(v) => set("opacity", v)} />
    </>
  );
}

function render(src: CanvasImageSource & { width: number; height: number }, layers: TextLayer[], out?: Drawn[]) {
  const c = document.createElement("canvas");
  c.width = src.width;
  c.height = src.height;
  const g = c.getContext("2d")!;
  g.drawImage(src, 0, 0);
  for (const l of layers) {
    const d = drawLayer(g, l, c.width, c.height);
    out?.push(d);
  }
  return c;
}

export function AddTextToImage() {
  const { img, error, busy, load, sample, clear } = useSingleImage();
  const fonts = useFonts();
  const [layers, setLayers] = useState<TextLayer[]>([{ ...LAYER_DEFAULTS, text: "Add your text", y: 0.2 }]);
  const [sel, setSel] = useState(0);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const boxes = useRef<Drawn[]>([]);
  const drag = useRef<{ i: number; sx: number; sy: number; x: number; y: number; w: number; h: number } | null>(null);
  const previewSrc = useMemo(() => (img ? canvasFromPx(img.preview) : null), [img]);

  useEffect(() => {
    const t = canvasRef.current;
    if (!t || !previewSrc || !fonts) return;
    const drawn: Drawn[] = [];
    const c = render(previewSrc, layers, drawn);
    boxes.current = drawn;
    t.width = c.width;
    t.height = c.height;
    const g = t.getContext("2d")!;
    g.drawImage(c, 0, 0);
    const b = drawn[sel];
    if (b && layers[sel]?.rotate === 0) {
      g.save();
      g.setLineDash([6, 4]);
      g.strokeStyle = "rgba(255,255,255,0.9)";
      g.lineWidth = 1.5;
      g.strokeRect(b.x - 4, b.y - 4, b.w + 8, b.h + 8);
      g.restore();
    }
  }, [previewSrc, layers, sel, fonts]);

  const set = <K extends keyof TextLayer>(k: K, v: TextLayer[K]) => setLayers((cur) => cur.map((l, i) => (i === sel ? { ...l, [k]: v } : l)));
  const toCanvas = (e: RPointerEvent) => {
    const t = canvasRef.current!;
    const r = t.getBoundingClientRect();
    return [((e.clientX - r.left) / r.width) * t.width, ((e.clientY - r.top) / r.height) * t.height, r.width, r.height] as const;
  };
  const down = (e: RPointerEvent) => {
    const [x, y, w, h] = toCanvas(e);
    for (let i = boxes.current.length - 1; i >= 0; i--) {
      const b = boxes.current[i];
      if (x >= b.x - 8 && x <= b.x + b.w + 8 && y >= b.y - 8 && y <= b.y + b.h + 8) {
        setSel(i);
        drag.current = { i, sx: e.clientX, sy: e.clientY, x: layers[i].x, y: layers[i].y, w, h };
        (e.target as Element).setPointerCapture?.(e.pointerId);
        return;
      }
    }
  };
  const move = (e: RPointerEvent) => {
    const d = drag.current;
    if (!d) return;
    const nx = Math.max(0, Math.min(1, d.x + (e.clientX - d.sx) / d.w));
    const ny = Math.max(0, Math.min(1, d.y + (e.clientY - d.sy) / d.h));
    setLayers((cur) => cur.map((l, i) => (i === d.i ? { ...l, x: nx, y: ny } : l)));
  };

  const l = layers[sel];
  return (
    <div className="space-y-5">
      {!img && <ImageDrop onFile={load} onSample={sample} />}
      {busy && <p className="text-body-md text-on-surface-variant">Opening the image…</p>}
      {error && <ErrorNote>{error}</ErrorNote>}
      {img && (
        <div className="grid gap-5 lg:grid-cols-[minmax(0,340px)_minmax(0,1fr)] lg:items-start">
          <section className={`${CARD} p-5 space-y-4`} aria-label="Text settings">
            <div className="flex flex-wrap items-end gap-2">
              {layers.length > 1 && (
                <div className="min-w-0 flex-1">
                  <Select id="at-layer" label="Editing" value={String(sel)} options={layers.map((x, i) => ({ value: String(i), label: `${i + 1}. ${x.text.split("\n")[0].slice(0, 24) || "(empty)"}` }))} onChange={(v) => setSel(Number(v))} />
                </div>
              )}
              <button type="button" className={`${BTN} h-11`} onClick={() => (setLayers((cur) => [...cur, { ...LAYER_DEFAULTS, text: "More text", y: Math.min(0.9, 0.2 + cur.length * 0.15) }]), setSel(layers.length))}>
                <Icon name="add" size={16} />
                Add text
              </button>
              {l && (
                <button type="button" className={`${BTN} h-11`} onClick={() => (setLayers((cur) => [...cur, { ...l, x: Math.min(1, l.x + 0.05), y: Math.min(1, l.y + 0.05) }]), setSel(layers.length))}>
                  <Icon name="content_copy" size={16} />
                  Duplicate
                </button>
              )}
              {l && (
                <button type="button" className={`${BTN} h-11`} onClick={() => (setLayers((cur) => cur.filter((_, i) => i !== sel)), setSel(0))}>
                  <Icon name="delete" size={16} />
                  Delete
                </button>
              )}
            </div>
            {l ? <LayerControls l={l} set={set} idp="at" /> : <p className="text-body-md text-on-surface-variant">No text yet. Add some.</p>}
          </section>
          <Frame img={img} clear={clear}>
            <canvas ref={canvasRef} role="img" aria-label="Image with text" style={CHECKER_STYLE} onPointerDown={down} onPointerMove={move} onPointerUp={() => (drag.current = null)} className="block max-w-full h-auto max-h-[70vh] mx-auto rounded-lg touch-none cursor-move" />
            <Hint>Drag text on the picture to move it, or use the Across and Down sliders.</Hint>
            <div className="max-w-sm">
              <ExportBar name={`${img.name.replace(/\.[^.]+$/, "")}-text`} defaultFormat={img.name.match(/\.jpe?g$/i) ? "jpeg" : "png"} render={async () => (await loadSocialFonts().catch(() => undefined), render(canvasFromPx(img.full), layers))} />
            </div>
          </Frame>
        </div>
      )}
    </div>
  );
}

/* -------------------------------------- meme -------------------------------------- */

export function MemeGenerator() {
  const { img, error, busy, load, sample, clear } = useSingleImage();
  const fonts = useFonts();
  const [top, setTop] = useState("When the code works");
  const [bottom, setBottom] = useState("on the first try");
  const [size, setSize] = useState(9);
  const [outline, setOutline] = useState(14);
  const [color, setColor] = useState("#ffffff");
  const [style, setStyle] = useState<"classic" | "bar">("classic");
  const [barText, setBarText] = useState("Me explaining my side project to friends");

  const make = (src: CanvasImageSource & { width: number; height: number }) => {
    if (style === "bar") return drawCaption(src, { text: barText, font: "arimo", size: Math.max(3, size * 0.6), bold: false, italic: false, color: "#111111", background: "#ffffff", position: "above", align: "left", padding: 60 });
    const base: TextLayer = { ...LAYER_DEFAULTS, font: "arimo", bold: true, uppercase: true, size, color, stroke: "#000000", strokeWidth: outline, shadow: false, width: 0.94 };
    return render(src, [
      { ...base, text: top, y: 0.03, anchor: "top" },
      { ...base, text: bottom, y: 0.97, anchor: "bottom" },
    ]);
  };
  const previewSrc = useMemo(() => (img ? canvasFromPx(img.preview) : null), [img]);
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    if (!previewSrc || !ref.current || !fonts) return;
    const c = make(previewSrc);
    ref.current.width = c.width;
    ref.current.height = c.height;
    ref.current.getContext("2d")!.drawImage(c, 0, 0);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [previewSrc, fonts, top, bottom, size, outline, color, style, barText]);

  return (
    <div className="space-y-5">
      {!img && <ImageDrop onFile={load} onSample={sample} title="Drop the meme picture or click to choose" />}
      {busy && <p className="text-body-md text-on-surface-variant">Opening the image…</p>}
      {error && <ErrorNote>{error}</ErrorNote>}
      {img && (
        <div className="grid gap-5 lg:grid-cols-[minmax(0,340px)_minmax(0,1fr)] lg:items-start">
          <section className={`${CARD} p-5 space-y-4`} aria-label="Meme text">
            <Select id="mm-style" label="Style" value={style} onChange={(v) => setStyle(v as "classic" | "bar")} options={[{ value: "classic", label: "Classic: top and bottom text" }, { value: "bar", label: "Modern: white bar above" }]} />
            {style === "classic" ? (
              <>
                <div>
                  <Label htmlFor="mm-top">Top text</Label>
                  <textarea id="mm-top" rows={2} className={`${INPUT} h-auto py-2 resize-y`} value={top} onChange={(e) => setTop(e.target.value)} />
                </div>
                <div>
                  <Label htmlFor="mm-bottom">Bottom text</Label>
                  <textarea id="mm-bottom" rows={2} className={`${INPUT} h-auto py-2 resize-y`} value={bottom} onChange={(e) => setBottom(e.target.value)} />
                </div>
                <Slider id="mm-size" label="Text size" value={size} min={3} max={20} step={0.5} suffix="%" onChange={setSize} />
                <Slider id="mm-outline" label="Outline" value={outline} min={0} max={30} suffix="%" onChange={setOutline} />
                <ColorField id="mm-color" label="Text colour" value={color} onChange={setColor} />
              </>
            ) : (
              <>
                <div>
                  <Label htmlFor="mm-bar">Caption</Label>
                  <textarea id="mm-bar" rows={3} className={`${INPUT} h-auto py-2 resize-y`} value={barText} onChange={(e) => setBarText(e.target.value)} />
                </div>
                <Slider id="mm-size2" label="Text size" value={size} min={3} max={20} step={0.5} suffix="%" onChange={setSize} />
              </>
            )}
            <ExportBar name="meme" defaultFormat="jpeg" render={async () => (await loadSocialFonts().catch(() => undefined), make(canvasFromPx(img.full)))} />
          </section>
          <Frame img={img} clear={clear}>
            <canvas ref={ref} role="img" aria-label="Meme preview" className="block max-w-full h-auto max-h-[70vh] mx-auto rounded-lg" />
          </Frame>
        </div>
      )}
    </div>
  );
}

/* ------------------------------------- caption ------------------------------------- */

export function AddCaption() {
  const { img, error, busy, load, sample, clear } = useSingleImage();
  const fonts = useFonts();
  const [o, setO] = useState<CaptionOptions>({ text: "Sunset over the hills, summer 2026", font: "arimo", size: 3.5, bold: false, italic: false, color: "#111111", background: "#ffffff", position: "below", align: "center", padding: 80 });
  const set = <K extends keyof CaptionOptions>(k: K, v: CaptionOptions[K]) => setO((cur) => ({ ...cur, [k]: v }));
  const previewSrc = useMemo(() => (img ? canvasFromPx(img.preview) : null), [img]);
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    if (!previewSrc || !ref.current || !fonts) return;
    const c = drawCaption(previewSrc, o);
    ref.current.width = c.width;
    ref.current.height = c.height;
    ref.current.getContext("2d")!.drawImage(c, 0, 0);
  }, [previewSrc, fonts, o]);

  return (
    <div className="space-y-5">
      {!img && <ImageDrop onFile={load} onSample={sample} />}
      {busy && <p className="text-body-md text-on-surface-variant">Opening the image…</p>}
      {error && <ErrorNote>{error}</ErrorNote>}
      {img && (
        <div className="grid gap-5 lg:grid-cols-[minmax(0,340px)_minmax(0,1fr)] lg:items-start">
          <section className={`${CARD} p-5 space-y-4`} aria-label="Caption settings">
            <div>
              <Label htmlFor="ca-text">Caption</Label>
              <textarea id="ca-text" rows={3} className={`${INPUT} h-auto py-2 resize-y`} value={o.text} onChange={(e) => set("text", e.target.value)} />
            </div>
            <Select id="ca-pos" label="Position" value={o.position} onChange={(v) => set("position", v as CaptionOptions["position"])} options={[{ value: "below", label: "Bar below the image" }, { value: "above", label: "Bar above the image" }, { value: "overlay", label: "Across the bottom of the image" }]} />
            <Select id="ca-font" label="Font" value={o.font} options={FONT_OPTIONS} onChange={(v) => set("font", v as FontId)} />
            <Slider id="ca-size" label="Size" value={o.size} min={1} max={12} step={0.25} suffix="%" onChange={(v) => set("size", v)} />
            <div className="flex flex-wrap gap-x-5 gap-y-2">
              <Toggle id="ca-b" label="Bold" checked={o.bold} onChange={(v) => set("bold", v)} />
              <Toggle id="ca-i" label="Italic" checked={o.italic} onChange={(v) => set("italic", v)} />
            </div>
            <Select id="ca-align" label="Align" value={o.align} options={[{ value: "left", label: "Left" }, { value: "center", label: "Centre" }, { value: "right", label: "Right" }]} onChange={(v) => set("align", v as CanvasTextAlign)} />
            <ColorField id="ca-color" label="Text colour" value={o.color} onChange={(v) => set("color", v)} />
            <ColorField id="ca-bg" label="Bar colour" value={o.background} onChange={(v) => set("background", v)} />
            <Slider id="ca-pad" label="Padding" value={o.padding} min={20} max={200} suffix="%" onChange={(v) => set("padding", v)} />
            <ExportBar name={`${img.name.replace(/\.[^.]+$/, "")}-caption`} defaultFormat={img.name.match(/\.jpe?g$/i) ? "jpeg" : "png"} render={async () => (await loadSocialFonts().catch(() => undefined), drawCaption(canvasFromPx(img.full), o))} />
          </section>
          <Frame img={img} clear={clear}>
            <canvas ref={ref} role="img" aria-label="Image with caption" style={CHECKER_STYLE} className="block max-w-full h-auto max-h-[70vh] mx-auto rounded-lg" />
          </Frame>
        </div>
      )}
    </div>
  );
}
