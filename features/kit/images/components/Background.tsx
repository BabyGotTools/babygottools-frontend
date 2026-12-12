"use client";

import { useEffect, useRef, useState, type MouseEvent as RMouseEvent, type ReactNode } from "react";
import Icon from "@/components/common/Icon";
import { BTN, CARD, ColorField, ErrorNote, FileDrop, Hint, Select, Slider, Toggle } from "../../design/components/ui";
import type { Px } from "../effects";
import { borderColor, chromaKey, cropPx, extractInk, opaqueBounds, otsu, removeColor, type InkOptions, type KeyOptions, type RemoveOptions } from "../keying";
import { CHECKER_STYLE, ExportBar, ImageDrop, SizeNote, canvasFromPx, fromSource, useSingleImage, type Loaded } from "./shared";

type View = "checker" | "white" | "black" | "color";

/** Preview a transparent result over a checkerboard or a colour; optional click-to-pick on the original. */
function ResultView({ px, original, picking, onPick, view }: { px: Px | null; original: Px; picking: boolean; onPick: (hex: string) => void; view: { kind: View; color: string } }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const t = ref.current;
    if (!t) return;
    canvasFromPx(picking || !px ? original : px, t);
  }, [px, original, picking]);
  const pick = (e: RMouseEvent<HTMLCanvasElement>) => {
    if (!picking) return;
    const t = ref.current!;
    const r = t.getBoundingClientRect();
    const x = Math.floor(((e.clientX - r.left) / r.width) * original.width);
    const y = Math.floor(((e.clientY - r.top) / r.height) * original.height);
    const i = (Math.max(0, Math.min(original.height - 1, y)) * original.width + Math.max(0, Math.min(original.width - 1, x))) * 4;
    const hx = (v: number) => v.toString(16).padStart(2, "0");
    onPick(`#${hx(original.data[i])}${hx(original.data[i + 1])}${hx(original.data[i + 2])}`);
  };
  const style = view.kind === "checker" ? CHECKER_STYLE : { background: view.kind === "white" ? "#ffffff" : view.kind === "black" ? "#000000" : view.color };
  return <canvas ref={ref} role="img" aria-label={picking ? "Original image: click a colour to pick it" : "Result"} onClick={pick} style={style} className={`block max-w-full h-auto max-h-[70vh] mx-auto rounded-lg ${picking ? "cursor-crosshair" : ""}`} />;
}

function Shell({ st, controls, result, picking, onPick, name, process, subtitle, onSample }: { st: ReturnType<typeof useSingleImage>; controls: ReactNode; result: Px | null; picking: boolean; onPick: (hex: string) => void; name: string; process: (full: Px) => Px; subtitle?: string; onSample: () => void }) {
  const { img, error, busy, load, clear } = st;
  const [view, setView] = useState<View>("checker");
  const [viewColor, setViewColor] = useState("#2563eb");
  return (
    <div className="space-y-5">
      {!img && <ImageDrop onFile={load} onSample={onSample} subtitle={subtitle} />}
      {busy && <p className="text-body-md text-on-surface-variant">Opening the image…</p>}
      {error && <ErrorNote>{error}</ErrorNote>}
      {img && (
        <div className="grid gap-5 lg:grid-cols-[minmax(0,320px)_minmax(0,1fr)] lg:items-start">
          <section className={`${CARD} p-5 space-y-4`} aria-label="Settings">
            {controls}
            <ExportBar name={name} formats={["png", "webp", "jpeg"]} render={() => canvasFromPx(process(img.full))} />
            <Hint>Save as PNG or WebP to keep the transparency. JPG fills it with a colour.</Hint>
          </section>
          <section className={`${CARD} p-3 sm:p-5 space-y-3 min-w-0`} aria-label="Preview">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <SizeNote img={img} />
              <div className="flex flex-wrap items-center gap-2">
                <div role="radiogroup" aria-label="Preview background" className="flex gap-1">
                  {(["checker", "white", "black", "color"] as View[]).map((v) => (
                    <button key={v} type="button" role="radio" aria-checked={view === v} aria-label={`Preview on ${v === "checker" ? "a checkerboard" : v === "color" ? "a colour" : v}`} onClick={() => setView(v)} className={`h-8 w-8 rounded-full shadow-[inset_0_0_0_1px_var(--line)] ${view === v ? "ring-2 ring-on-surface ring-offset-2 ring-offset-surface" : ""}`} style={v === "checker" ? CHECKER_STYLE : { background: v === "white" ? "#ffffff" : v === "black" ? "#000000" : viewColor }} />
                  ))}
                </div>
                {view === "color" && <input type="color" aria-label="Preview colour" value={viewColor} onChange={(e) => setViewColor(e.target.value)} className="h-8 w-10 cursor-pointer rounded" />}
                <button type="button" className={BTN} onClick={clear}>
                  <Icon name="swap_horiz" size={16} />
                  Change image
                </button>
              </div>
            </div>
            <ResultView px={result} original={img.preview} picking={picking} onPick={onPick} view={{ kind: view, color: viewColor }} />
          </section>
        </div>
      )}
    </div>
  );
}

/** Run `fn` on the preview whenever its inputs change (debounced). */
function useLive(img: Loaded | null, fn: (p: Px) => Px, key: string) {
  const [out, setOut] = useState<Px | null>(null);
  useEffect(() => {
    if (!img) return setOut(null);
    const t = setTimeout(() => setOut(fn(img.preview)), 50);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [img, key]);
  return out;
}

/* ------------------------------------- solid colour ------------------------------------- */

function logoSample(): HTMLCanvasElement {
  const c = document.createElement("canvas");
  c.width = 900;
  c.height = 600;
  const g = c.getContext("2d")!;
  g.fillStyle = "#ffffff";
  g.fillRect(0, 0, 900, 600);
  g.fillStyle = "#1d4ed8";
  g.beginPath();
  g.arc(300, 300, 170, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = "#ffffff";
  g.font = "700 220px Arial, sans-serif";
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.fillText("A", 300, 312);
  g.fillStyle = "#0f172a";
  g.font = "700 110px Arial, sans-serif";
  g.fillText("ACME", 650, 312);
  return c;
}

export function RemoveBackground() {
  const st = useSingleImage();
  const [o, setO] = useState<RemoveOptions>({ color: "#ffffff", tolerance: 12, softness: 10, mode: "edges", defringe: true });
  const set = <K extends keyof RemoveOptions>(k: K, v: RemoveOptions[K]) => setO((cur) => ({ ...cur, [k]: v }));
  const [picking, setPicking] = useState(false);
  const [trim, setTrim] = useState(false);
  useEffect(() => {
    if (st.img) setO((cur) => ({ ...cur, color: borderColor(st.img!.preview) }));
  }, [st.img]);
  const run = (p: Px) => {
    const out = removeColor(p, o);
    if (!trim) return out;
    const b = opaqueBounds(out);
    return b ? cropPx(out, b) : out;
  };
  const result = useLive(st.img, run, JSON.stringify(o) + trim);
  return (
    <Shell
      st={st}
      result={result}
      picking={picking}
      onPick={(c) => (set("color", c), setPicking(false))}
      name={`${st.img?.name.replace(/\.[^.]+$/, "") ?? "image"}-transparent`}
      process={run}
      subtitle="Logos, products, signatures or screenshots on a plain background."
      onSample={() => st.setImg(fromSource(logoSample(), "logo.png"))}
      controls={
        <>
          <div className="flex items-end gap-2">
            <div className="min-w-0 flex-1">
              <ColorField id="rb-color" label="Background colour" value={o.color} onChange={(v) => set("color", v)} />
            </div>
            <button type="button" className={`${BTN} h-11`} aria-pressed={picking} onClick={() => setPicking((v) => !v)}>
              <Icon name="colorize" size={16} />
              {picking ? "Click the image" : "Pick"}
            </button>
          </div>
          <Hint>Found automatically from the image edges. Use Pick to click a colour instead.</Hint>
          <Select id="rb-mode" label="Remove" value={o.mode} onChange={(v) => set("mode", v as RemoveOptions["mode"])} options={[{ value: "edges", label: "Only the outside background" }, { value: "all", label: "Every pixel of that colour" }]} hint={o.mode === "edges" ? "Keeps white inside letters and shapes." : "Also clears holes, such as the inside of letters."} />
          <Slider id="rb-tol" label="Tolerance" value={o.tolerance} min={0} max={60} suffix="%" onChange={(v) => set("tolerance", v)} hint="Raise it if a shadow or JPG noise is left behind." />
          <Slider id="rb-soft" label="Edge softness" value={o.softness} min={0} max={40} suffix="%" onChange={(v) => set("softness", v)} />
          <Toggle id="rb-defringe" label="Clean the background tint off the edges" checked={o.defringe} onChange={(v) => set("defringe", v)} />
          <Toggle id="rb-trim" label="Trim the empty space around it" checked={trim} onChange={setTrim} />
        </>
      }
    />
  );
}

/* ------------------------------------- green screen ------------------------------------- */

function greenSample(): HTMLCanvasElement {
  const c = document.createElement("canvas");
  c.width = 960;
  c.height = 640;
  const g = c.getContext("2d")!;
  const bg = g.createLinearGradient(0, 0, 960, 640);
  bg.addColorStop(0, "#14a83b");
  bg.addColorStop(1, "#0f9a34");
  g.fillStyle = bg;
  g.fillRect(0, 0, 960, 640);
  g.fillStyle = "#334155";
  g.beginPath();
  g.roundRect(330, 330, 300, 330, 120);
  g.fill();
  g.fillStyle = "#f2c4a0";
  g.beginPath();
  g.arc(480, 250, 105, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = "#3b2416";
  g.beginPath();
  g.arc(480, 210, 108, Math.PI, Math.PI * 2);
  g.fill();
  g.fillStyle = "#facc15";
  g.fillRect(420, 420, 120, 40);
  return c;
}

const KEYS: { value: string; label: string }[] = [
  { value: "#00b140", label: "Green screen" },
  { value: "#0047bb", label: "Blue screen" },
  { value: "custom", label: "Other colour…" },
];

export function GreenScreenRemover() {
  const st = useSingleImage();
  const [preset, setPreset] = useState("auto");
  const [o, setO] = useState<KeyOptions>({ color: "#00b140", tolerance: 30, softness: 25, spill: 70 });
  const set = <K extends keyof KeyOptions>(k: K, v: KeyOptions[K]) => setO((cur) => ({ ...cur, [k]: v }));
  const [picking, setPicking] = useState(false);
  const [replace, setReplace] = useState<"none" | "color" | "image">("none");
  const [rColor, setRColor] = useState("#1e293b");
  const [bgImg, setBgImg] = useState<ImageBitmap | null>(null);
  useEffect(() => {
    if (st.img && preset === "auto") setO((cur) => ({ ...cur, color: borderColor(st.img!.preview) }));
  }, [st.img, preset]);

  const compose = (p: Px) => {
    const keyed = chromaKey(p, o);
    if (replace === "none") return keyed;
    const c = document.createElement("canvas");
    c.width = p.width;
    c.height = p.height;
    const g = c.getContext("2d")!;
    if (replace === "color") {
      g.fillStyle = rColor;
      g.fillRect(0, 0, c.width, c.height);
    } else if (bgImg) {
      const k = Math.max(c.width / bgImg.width, c.height / bgImg.height);
      g.drawImage(bgImg, (c.width - bgImg.width * k) / 2, (c.height - bgImg.height * k) / 2, bgImg.width * k, bgImg.height * k);
    }
    g.drawImage(canvasFromPx(keyed), 0, 0);
    const d = g.getImageData(0, 0, c.width, c.height);
    return { width: d.width, height: d.height, data: d.data };
  };
  const result = useLive(st.img, compose, JSON.stringify(o) + replace + rColor + (bgImg ? bgImg.width : 0));
  return (
    <Shell
      st={st}
      result={result}
      picking={picking}
      onPick={(c) => (set("color", c), setPreset("custom"), setPicking(false))}
      name={`${st.img?.name.replace(/\.[^.]+$/, "") ?? "image"}-keyed`}
      process={compose}
      subtitle="A photo or video frame shot in front of a green or blue screen."
      onSample={() => st.setImg(fromSource(greenSample(), "green-screen.png"))}
      controls={
        <>
          <Select id="gs-key" label="Screen colour" value={preset} onChange={(v) => { setPreset(v); if (v === "auto" && st.img) set("color", borderColor(st.img.preview)); else if (v !== "custom") set("color", v); }} options={[{ value: "auto", label: "Detect from the edges" }, ...KEYS]} />
          <div className="flex items-end gap-2">
            <div className="min-w-0 flex-1">
              <ColorField id="gs-color" label="Key colour" value={o.color} onChange={(v) => (set("color", v), setPreset("custom"))} />
            </div>
            <button type="button" className={`${BTN} h-11`} aria-pressed={picking} onClick={() => setPicking((v) => !v)}>
              <Icon name="colorize" size={16} />
              {picking ? "Click the image" : "Pick"}
            </button>
          </div>
          <Slider id="gs-tol" label="Tolerance" value={o.tolerance} min={0} max={100} suffix="%" onChange={(v) => set("tolerance", v)} hint="Raise it if parts of the screen remain; lower it if the subject gets holes." />
          <Slider id="gs-soft" label="Edge softness" value={o.softness} min={0} max={100} suffix="%" onChange={(v) => set("softness", v)} />
          <Slider id="gs-spill" label="Remove green spill" value={o.spill} min={0} max={100} suffix="%" onChange={(v) => set("spill", v)} hint="Takes the green glow off hair and edges." />
          <Select id="gs-replace" label="New background" value={replace} onChange={(v) => setReplace(v as typeof replace)} options={[{ value: "none", label: "Transparent" }, { value: "color", label: "A colour" }, { value: "image", label: "Another image" }]} />
          {replace === "color" && <ColorField id="gs-rcolor" label="Background colour" value={rColor} onChange={setRColor} />}
          {replace === "image" && <FileDrop accept="image/*" icon="wallpaper" title={bgImg ? "Background chosen" : "Choose a background image"} subtitle="It's scaled to cover the whole picture." onFile={async (f) => { try { setBgImg(await createImageBitmap(f)); } catch { setBgImg(null); } }} />}
        </>
      }
    />
  );
}

/* --------------------------------------- signature --------------------------------------- */

function signatureSample(): HTMLCanvasElement {
  const c = document.createElement("canvas");
  c.width = 1000;
  c.height = 500;
  const g = c.getContext("2d")!;
  const paper = g.createLinearGradient(0, 0, 1000, 500);
  paper.addColorStop(0, "#f4f1ea");
  paper.addColorStop(1, "#e7e2d6");
  g.fillStyle = paper;
  g.fillRect(0, 0, 1000, 500);
  // Faint ruled line and paper grain.
  g.strokeStyle = "rgba(120,140,170,0.35)";
  g.lineWidth = 2;
  g.beginPath();
  g.moveTo(80, 360);
  g.lineTo(920, 360);
  g.stroke();
  let seed = 3;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < 2500; i++) {
    g.fillStyle = `rgba(0,0,0,${rnd() * 0.05})`;
    g.fillRect(rnd() * 1000, rnd() * 500, 2, 2);
  }
  g.strokeStyle = "#1e3a8a";
  g.lineWidth = 6;
  g.lineCap = "round";
  g.lineJoin = "round";
  g.beginPath();
  g.moveTo(140, 320);
  g.bezierCurveTo(170, 120, 260, 110, 250, 260);
  g.bezierCurveTo(240, 380, 200, 330, 300, 250);
  g.bezierCurveTo(360, 200, 360, 320, 420, 270);
  g.bezierCurveTo(470, 230, 480, 300, 540, 260);
  g.bezierCurveTo(600, 220, 620, 300, 680, 250);
  g.bezierCurveTo(740, 200, 760, 330, 860, 220);
  g.stroke();
  g.beginPath();
  g.moveTo(180, 300);
  g.bezierCurveTo(400, 340, 650, 330, 880, 290);
  g.stroke();
  return c;
}

export function SignatureExtractor() {
  const st = useSingleImage();
  const [o, setO] = useState<InkOptions>({ threshold: 150, softness: 30, ink: "", smooth: 0 });
  const set = <K extends keyof InkOptions>(k: K, v: InkOptions[K]) => setO((cur) => ({ ...cur, [k]: v }));
  const [inkMode, setInkMode] = useState("original");
  const [trim, setTrim] = useState(true);
  useEffect(() => {
    if (st.img) setO((cur) => ({ ...cur, threshold: Math.min(230, Math.max(40, otsu(st.img!.preview))) }));
  }, [st.img]);
  const k = st.img ? st.img.preview.width / st.img.full.width : 1;
  const run = (p: Px, scale = 1) => {
    const out = extractInk(p, { ...o, smooth: o.smooth * scale });
    if (!trim) return out;
    const b = opaqueBounds(out, Math.round(16 * scale));
    return b ? cropPx(out, b) : out;
  };
  const result = useLive(st.img, (p) => run(p, k), JSON.stringify(o) + trim);
  return (
    <Shell
      st={st}
      result={result}
      picking={false}
      onPick={() => undefined}
      name="signature"
      process={(p) => run(p, 1)}
      subtitle="A photo or scan of a signature on white paper. Even light gives the cleanest result."
      onSample={() => st.setImg(fromSource(signatureSample(), "signature.jpg"))}
      controls={
        <>
          <Slider id="sg-th" label="Ink cutoff" value={o.threshold} min={20} max={245} onChange={(v) => set("threshold", v)} hint="Set automatically. Raise it to keep faint strokes; lower it to drop paper shadows." />
          <Slider id="sg-soft" label="Edge softness" value={o.softness} min={0} max={100} suffix="%" onChange={(v) => set("softness", v)} />
          <Slider id="sg-smooth" label="Smooth paper texture" value={o.smooth} min={0} max={4} step={0.5} suffix="px" onChange={(v) => set("smooth", v)} />
          <Select id="sg-ink" label="Ink colour" value={inkMode} onChange={(v) => { setInkMode(v); set("ink", v === "original" ? "" : v === "custom" ? "#1d4ed8" : v); }} options={[{ value: "original", label: "Keep the original" }, { value: "#111111", label: "Black" }, { value: "#1e3a8a", label: "Dark blue" }, { value: "custom", label: "Other…" }]} />
          {inkMode === "custom" && <ColorField id="sg-custom" label="Ink" value={o.ink} onChange={(v) => set("ink", v)} />}
          <Toggle id="sg-trim" label="Trim to the signature" checked={trim} onChange={setTrim} />
        </>
      }
    />
  );
}

