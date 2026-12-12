"use client";

import { useEffect, useMemo, useRef, useState, type PointerEvent as RPointerEvent } from "react";
import Icon from "@/components/common/Icon";
import { BTN, CARD, ColorField, ErrorNote, Hint, INPUT, Label, Select, Slider, Toggle } from "../../design/components/ui";
import { SHOT_DEFAULTS, renderShot, sampleScreenshot, shotOffset, type Annotation, type FrameId, type ShotOptions } from "../frames";
import { CHECKER_STYLE, ExportBar, ImageDrop, canvasFromPx, fromSource, useSingleImage } from "./shared";

const FRAMES: { value: FrameId; label: string }[] = [
  { value: "macos", label: "macOS window" },
  { value: "windows", label: "Windows window" },
  { value: "browser", label: "Browser window" },
  { value: "phone", label: "Phone" },
  { value: "laptop", label: "Laptop" },
  { value: "none", label: "No frame (background only)" },
];

const BACKGROUNDS = [
  ["#6366f1", "#ec4899"],
  ["#0ea5e9", "#22c55e"],
  ["#f97316", "#facc15"],
  ["#0f172a", "#334155"],
  ["#e2e8f0", "#f8fafc"],
];

interface Props {
  /** A preset page fixes the frame and hides the frame picker. */
  frame?: FrameId;
  start?: Partial<ShotOptions>;
}

/** Frame a screenshot in a window, browser or device on a background, with a shadow and simple annotations. */
export function ScreenshotStudio({ frame, start }: Props) {
  const { img, setImg, error, busy, load, clear } = useSingleImage();
  const [o, setO] = useState<ShotOptions>({ ...SHOT_DEFAULTS, ...(frame ? { frame } : {}), ...start });
  const set = <K extends keyof ShotOptions>(k: K, v: ShotOptions[K]) => setO((cur) => ({ ...cur, [k]: v }));
  const [tool, setTool] = useState<"none" | "box" | "arrow">("none");
  const [ink, setInk] = useState("#ef4444");
  const [thick, setThick] = useState(0.5);
  const [live, setLive] = useState<Annotation | null>(null);
  const ref = useRef<HTMLCanvasElement>(null);
  const start0 = useRef<[number, number] | null>(null);

  const src = useMemo(() => (img ? canvasFromPx(img.full) : null), [img]);
  useEffect(() => {
    const t = ref.current;
    if (!t || !src) return;
    const c = renderShot(src, { ...o, annotations: live ? [...o.annotations, live] : o.annotations });
    t.width = c.width;
    t.height = c.height;
    t.getContext("2d")!.drawImage(c, 0, 0);
  }, [src, o, live]);

  const toShot = (e: RPointerEvent): [number, number] => {
    const t = ref.current!;
    const r = t.getBoundingClientRect();
    const [ox, oy] = shotOffset(o, src!.width);
    return [((e.clientX - r.left) / r.width) * t.width - ox, ((e.clientY - r.top) / r.height) * t.height - oy];
  };
  const down = (e: RPointerEvent) => {
    if (tool === "none" || !src) return;
    (e.target as Element).setPointerCapture?.(e.pointerId);
    start0.current = toShot(e);
  };
  const move = (e: RPointerEvent) => {
    if (!start0.current) return;
    const [x, y] = toShot(e);
    setLive({ kind: tool === "arrow" ? "arrow" : "box", x1: start0.current[0], y1: start0.current[1], x2: x, y2: y, color: ink, width: thick });
  };
  const up = () => {
    if (live && Math.hypot(live.x2 - live.x1, live.y2 - live.y1) > 6) set("annotations", [...o.annotations, live]);
    start0.current = null;
    setLive(null);
  };

  const useSample = () => setImg(fromSource(sampleScreenshot(o.frame === "phone"), o.frame === "phone" ? "phone-screenshot.png" : "screenshot.png"));

  return (
    <div className="space-y-5">
      {!img && <ImageDrop onFile={load} onSample={useSample} title="Drop a screenshot or click to choose" subtitle="PNG or JPG. Paste-ready screenshots stay on this device." />}
      {busy && <p className="text-body-md text-on-surface-variant">Opening the image…</p>}
      {error && <ErrorNote>{error}</ErrorNote>}
      {img && src && (
        <div className="grid gap-5 lg:grid-cols-[minmax(0,340px)_minmax(0,1fr)] lg:items-start">
          <section className={`${CARD} p-5 space-y-4`} aria-label="Frame settings">
            {!frame && <Select id="ss-frame" label="Frame" value={o.frame} onChange={(v) => set("frame", v as FrameId)} options={FRAMES} />}
            {o.frame !== "none" && <Toggle id="ss-dark" label={o.frame === "phone" || o.frame === "laptop" ? "Dark finish" : "Dark title bar"} checked={o.dark} onChange={(v) => set("dark", v)} />}
            {(o.frame === "macos" || o.frame === "windows" || o.frame === "browser") && (
              <div>
                <Label htmlFor="ss-title">{o.frame === "browser" ? "Tab title" : "Window title"}</Label>
                <input id="ss-title" className={INPUT} value={o.title} placeholder="Optional" onChange={(e) => set("title", e.target.value)} />
              </div>
            )}
            {o.frame === "browser" && (
              <div>
                <Label htmlFor="ss-url">Address</Label>
                <input id="ss-url" className={INPUT} value={o.url} onChange={(e) => set("url", e.target.value)} />
              </div>
            )}
            {(o.frame === "macos" || o.frame === "browser" || o.frame === "none") && <Slider id="ss-radius" label="Corner rounding" value={o.radius} min={0} max={4} step={0.1} suffix="%" onChange={(v) => set("radius", v)} />}
            <Select id="ss-bg" label="Background" value={o.background} onChange={(v) => set("background", v as ShotOptions["background"])} options={[{ value: "gradient", label: "Gradient" }, { value: "solid", label: "Solid colour" }, { value: "none", label: "Transparent" }]} />
            {o.background !== "none" && (
              <>
                <div className="flex flex-wrap gap-2" role="group" aria-label="Background presets">
                  {BACKGROUNDS.map(([a, b]) => (
                    <button key={a + b} type="button" aria-label={`Background ${a} to ${b}`} onClick={() => setO((cur) => ({ ...cur, color1: a, color2: b }))} className="h-8 w-8 rounded-full shadow-[inset_0_0_0_1px_var(--line)]" style={{ background: o.background === "gradient" ? `linear-gradient(135deg, ${a}, ${b})` : a }} />
                  ))}
                </div>
                <ColorField id="ss-c1" label={o.background === "gradient" ? "From" : "Colour"} value={o.color1} onChange={(v) => set("color1", v)} />
                {o.background === "gradient" && (
                  <>
                    <ColorField id="ss-c2" label="To" value={o.color2} onChange={(v) => set("color2", v)} />
                    <Slider id="ss-angle" label="Angle" value={o.angle} min={0} max={360} suffix="°" onChange={(v) => set("angle", v)} />
                  </>
                )}
              </>
            )}
            <Slider id="ss-pad" label="Space around" value={o.padding} min={0} max={30} step={0.5} suffix="%" onChange={(v) => set("padding", v)} />
            <Slider id="ss-shadow" label="Shadow" value={o.shadow} min={0} max={100} suffix="%" onChange={(v) => set("shadow", v)} />
            <div className="pt-4 border-t border-[var(--line)] space-y-4">
              <Select id="ss-tool" label="Annotate" value={tool} onChange={(v) => setTool(v as typeof tool)} options={[{ value: "none", label: "Off" }, { value: "box", label: "Draw boxes" }, { value: "arrow", label: "Draw arrows" }]} />
              {tool !== "none" && (
                <>
                  <ColorField id="ss-ink" label="Colour" value={ink} onChange={setInk} />
                  <Slider id="ss-thick" label="Line width" value={thick} min={0.1} max={2} step={0.05} suffix="%" onChange={setThick} />
                </>
              )}
              {o.annotations.length > 0 && (
                <div className="flex flex-wrap gap-2">
                  <button type="button" className={BTN} onClick={() => set("annotations", o.annotations.slice(0, -1))}>
                    <Icon name="undo" size={16} />
                    Undo
                  </button>
                  <button type="button" className={BTN} onClick={() => set("annotations", [])}>
                    <Icon name="delete_sweep" size={16} />
                    Remove all
                  </button>
                </div>
              )}
            </div>
            <ExportBar name={`${img.name.replace(/\.[^.]+$/, "")}-framed`} formats={["png", "jpeg", "webp"]} render={() => renderShot(src, o)} />
          </section>
          <section className={`${CARD} p-3 sm:p-5 space-y-3 min-w-0`} aria-label="Preview">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-label-sm text-on-surface-variant tabular-nums">
                {img.name} · {img.full.width} × {img.full.height} px
              </p>
              <button type="button" className={BTN} onClick={clear}>
                <Icon name="swap_horiz" size={16} />
                Change screenshot
              </button>
            </div>
            <canvas ref={ref} role="img" aria-label="Framed screenshot" style={CHECKER_STYLE} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} className={`block max-w-full h-auto max-h-[75vh] mx-auto rounded-lg ${tool !== "none" ? "touch-none cursor-crosshair" : ""}`} />
            {tool !== "none" && <Hint>Drag on the screenshot to draw.</Hint>}
          </section>
        </div>
      )}
    </div>
  );
}

const make = (frame: FrameId | undefined, start?: Partial<ShotOptions>) => {
  const C = () => <ScreenshotStudio frame={frame} start={start} />;
  return C;
};

export const ScreenshotStudioAll = make(undefined);
export const BrowserMockup = make("browser", { title: "Example", url: "example.com" });
export const MacosWindowFrame = make("macos", { title: "" });
export const WindowsWindowFrame = make("windows", { title: "App", radius: 0.6 });
export const PhoneMockup = make("phone", { color1: "#0ea5e9", color2: "#22c55e", padding: 10 });
export const LaptopMockup = make("laptop", { color1: "#e2e8f0", color2: "#f8fafc", padding: 6 });
