"use client";

/** A favicon from a letter, a few characters or an emoji: every size, .ico and a ready-to-paste package. */
import { useEffect, useMemo, useRef, useState } from "react";
import Icon from "@/components/common/Icon";
import CopyButton from "@/components/tools/CopyButton";
import { BTN, BTN_PRIMARY, CARD, ColorField, ErrorNote, Label, INPUT, Select, Slider, Toggle, downloadBlob } from "../../design/components/ui";
import { FONTS, loadSocialFonts, type FontId } from "../../social/draw";

type Shape = "square" | "rounded" | "circle" | "none";

interface IconOptions {
  text: string;
  font: FontId;
  bold: boolean;
  color: string;
  background: string;
  shape: Shape;
  /** Text height as % of the icon. */
  size: number;
  /** Nudge, % of the icon (positive = down). */
  offsetY: number;
}

const DEFAULTS: IconOptions = { text: "B", font: "arimo", bold: true, color: "#ffffff", background: "#2563eb", shape: "rounded", size: 62, offsetY: 0 };
const EMOJI = '"Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji"';
const PNG_SIZES: { size: number; file: string }[] = [
  { size: 16, file: "favicon-16x16.png" },
  { size: 32, file: "favicon-32x32.png" },
  { size: 48, file: "favicon-48x48.png" },
  { size: 96, file: "favicon-96x96.png" },
  { size: 180, file: "apple-touch-icon.png" },
  { size: 192, file: "android-chrome-192x192.png" },
  { size: 512, file: "android-chrome-512x512.png" },
];

const TAGS = `<link rel="icon" href="/favicon.ico" sizes="48x48">
<link rel="icon" href="/favicon-96x96.png" sizes="96x96" type="image/png">
<link rel="icon" href="/favicon-32x32.png" sizes="32x32" type="image/png">
<link rel="apple-touch-icon" href="/apple-touch-icon.png" sizes="180x180">
<link rel="manifest" href="/site.webmanifest">`;

const manifest = (name: string, theme: string) =>
  JSON.stringify(
    {
      name,
      short_name: name,
      icons: [
        { src: "/android-chrome-192x192.png", sizes: "192x192", type: "image/png" },
        { src: "/android-chrome-512x512.png", sizes: "512x512", type: "image/png" },
      ],
      theme_color: theme,
      background_color: theme,
      display: "standalone",
    },
    null,
    2
  ) + "\n";

/** Draw the icon at `S`×`S`. */
export function drawTextIcon(o: IconOptions, S: number, apple = false): HTMLCanvasElement {
  const c = document.createElement("canvas");
  c.width = c.height = S;
  const g = c.getContext("2d")!;
  // iOS rounds the corners itself and shows black behind transparency, so the Apple icon is a full square.
  const shape: Shape = apple && o.shape !== "none" ? "square" : o.shape;
  if (shape !== "none" || apple) {
    g.fillStyle = o.background;
    g.beginPath();
    if (shape === "circle") g.arc(S / 2, S / 2, S / 2, 0, Math.PI * 2);
    else if (shape === "rounded") g.roundRect(0, 0, S, S, S * 0.22);
    else g.rect(0, 0, S, S);
    g.fill();
  }
  const text = [...o.text.trim()].slice(0, 3).join("");
  if (!text) return c;
  let px = (S * o.size) / 100;
  const font = (p: number) => `${o.bold ? 700 : 400} ${p}px "${FONTS[o.font].family}", ${EMOJI}, Arial, sans-serif`;
  g.font = font(px);
  const maxW = S * (shape === "circle" ? 0.78 : 0.88);
  const w = g.measureText(text).width;
  if (w > maxW) {
    px *= maxW / w;
    g.font = font(px);
  }
  const m = g.measureText(text);
  // Centre the ink, not the line box, so capitals and emoji sit in the middle.
  const asc = m.actualBoundingBoxAscent, desc = m.actualBoundingBoxDescent;
  const y = S / 2 + (asc - desc) / 2 + (S * o.offsetY) / 100;
  g.fillStyle = o.color;
  g.textAlign = "center";
  g.textBaseline = "alphabetic";
  g.fillText(text, S / 2 + (m.actualBoundingBoxLeft - m.actualBoundingBoxRight) / 2, y);
  return c;
}

const toBlob = (c: HTMLCanvasElement) => new Promise<Blob>((r, j) => c.toBlob((b) => (b ? r(b) : j(new Error("Couldn't make the PNG"))), "image/png"));

function Preview({ canvas, size, label }: { canvas: HTMLCanvasElement; size: number; label: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const t = ref.current;
    if (!t) return;
    t.width = canvas.width;
    t.height = canvas.height;
    t.getContext("2d")!.drawImage(canvas, 0, 0);
  }, [canvas]);
  return (
    <figure className="flex flex-col items-center gap-1">
      <canvas ref={ref} {...(label ? { role: "img", "aria-label": `${label} preview` } : { "aria-hidden": true })} style={{ width: size, height: size }} />
      {label && <figcaption className="text-label-sm text-on-surface-variant tabular-nums">{label}</figcaption>}
    </figure>
  );
}

export default function TextFavicon() {
  const [o, setO] = useState<IconOptions>(DEFAULTS);
  const [site, setSite] = useState("My Site");
  const [fontsReady, setFontsReady] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const set = <K extends keyof IconOptions>(k: K, v: IconOptions[K]) => setO((c) => ({ ...c, [k]: v }));

  useEffect(() => {
    loadSocialFonts().then(() => setFontsReady(true), () => setFontsReady(true));
  }, []);

  const icons = useMemo(() => (fontsReady ? { 16: drawTextIcon(o, 16), 32: drawTextIcon(o, 32), 64: drawTextIcon(o, 64), 180: drawTextIcon(o, 180, true), 256: drawTextIcon(o, 256) } : null), [o, fontsReady]);

  const files = async () => {
    const out: Record<string, Blob> = {};
    for (const p of PNG_SIZES) out[p.file] = await toBlob(drawTextIcon(o, p.size, p.file === "apple-touch-icon.png"));
    const { buildIco } = await import("@/features/image-tools/engines/imageEngine");
    out["favicon.ico"] = await buildIco(await Promise.all([16, 32, 48].map(async (s) => ({ size: s, blob: await toBlob(drawTextIcon(o, s)) }))));
    return out;
  };

  const zip = async () => {
    setBusy(true);
    setErr(null);
    try {
      const f = await files();
      const { zipSync } = await import("fflate");
      const data: Record<string, Uint8Array> = {};
      for (const [k, b] of Object.entries(f)) data[k] = new Uint8Array(await b.arrayBuffer());
      const name = site.trim() || "My Site";
      data["site.webmanifest"] = new TextEncoder().encode(manifest(name, o.shape === "none" ? "#ffffff" : o.background));
      data["README.txt"] = new TextEncoder().encode(`Favicon package for ${name}\n\n1. Copy every file into the root folder of your website.\n2. Paste these tags inside <head>:\n\n${TAGS}\n`);
      downloadBlob(new Blob([zipSync(data).slice().buffer], { type: "application/zip" }), "favicon-package.zip");
    } catch (e) {
      setErr(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  };

  const one = async (kind: "ico" | "png") => {
    setErr(null);
    try {
      const f = await files();
      if (kind === "ico") downloadBlob(f["favicon.ico"], "favicon.ico");
      else downloadBlob(f["android-chrome-512x512.png"], "favicon-512.png");
    } catch (e) {
      setErr(e instanceof Error ? e.message : String(e));
    }
  };

  return (
    <div className="grid gap-5 lg:grid-cols-[minmax(0,340px)_minmax(0,1fr)] lg:items-start">
      <section className={`${CARD} p-5 space-y-4`} aria-label="Settings">
        <div>
          <Label htmlFor="tf-text">Letters or emoji</Label>
          <input id="tf-text" className={`${INPUT} text-center text-[20px]`} value={o.text} maxLength={12} onChange={(e) => set("text", e.target.value)} placeholder="B" />
          <p className="mt-1 text-label-sm text-on-surface-variant">Up to 3 characters. One or two read best at 16 px.</p>
        </div>
        <Select id="tf-font" label="Font" value={o.font} onChange={(v) => set("font", v as FontId)} options={Object.entries(FONTS).map(([value, f]) => ({ value, label: f.label }))} />
        <Toggle id="tf-bold" label="Bold" checked={o.bold} onChange={(v) => set("bold", v)} />
        <Select id="tf-shape" label="Shape" value={o.shape} onChange={(v) => set("shape", v as Shape)} options={[{ value: "rounded", label: "Rounded square" }, { value: "circle", label: "Circle" }, { value: "square", label: "Square" }, { value: "none", label: "No background (text only)" }]} />
        <div className="grid grid-cols-2 gap-3">
          <ColorField id="tf-fg" label="Text" value={o.color} onChange={(v) => set("color", v)} />
          <ColorField id="tf-bg" label={o.shape === "none" ? "Apple icon background" : "Background"} value={o.background} onChange={(v) => set("background", v)} />
        </div>
        <Slider id="tf-size" label="Text size" value={o.size} min={20} max={95} suffix="%" onChange={(v) => set("size", v)} />
        <Slider id="tf-off" label="Move up or down" value={o.offsetY} min={-20} max={20} suffix="%" onChange={(v) => set("offsetY", v)} />
        <div>
          <Label htmlFor="tf-site">Site name (for the web manifest)</Label>
          <input id="tf-site" className={INPUT} value={site} onChange={(e) => setSite(e.target.value)} />
        </div>
        <button type="button" className={`${BTN_PRIMARY} h-11 w-full justify-center`} disabled={!icons || busy} onClick={zip}>
          <Icon name="folder_zip" size={18} />
          {busy ? "Preparing…" : "Download favicon package (ZIP)"}
        </button>
        <div className="flex flex-wrap gap-2">
          <button type="button" className={BTN} disabled={!icons} onClick={() => one("ico")}>
            <Icon name="download" size={16} />
            favicon.ico
          </button>
          <button type="button" className={BTN} disabled={!icons} onClick={() => one("png")}>
            <Icon name="download" size={16} />
            PNG 512 px
          </button>
        </div>
        {err && <ErrorNote>{err}</ErrorNote>}
      </section>
      <div className="space-y-5 min-w-0">
        <section className={`${CARD} p-3 sm:p-5 space-y-5`} aria-label="Preview">
          {icons ? (
            <>
              <div className="rounded-xl bg-surface-container-low p-3">
                <div className="flex max-w-[320px] items-center gap-2 rounded-t-lg bg-surface-container-lowest px-3 py-2">
                  <Preview canvas={icons[32]} size={16} label="" />
                  <span className="truncate text-body-sm text-on-surface">{site.trim() || "My Site"}</span>
                  <Icon name="close" size={14} className="ml-auto text-on-surface-variant" />
                </div>
                <p className="mt-2 text-label-sm text-on-surface-variant">How it looks in a browser tab.</p>
              </div>
              <div className="flex flex-wrap items-end justify-center gap-6">
                <Preview canvas={icons[16]} size={16} label="16 px" />
                <Preview canvas={icons[32]} size={32} label="32 px" />
                <Preview canvas={icons[64]} size={64} label="64 px" />
                <Preview canvas={icons[180]} size={90} label="Apple 180 px" />
                <Preview canvas={icons[256]} size={128} label="Large" />
              </div>
            </>
          ) : (
            <p className="text-body-md text-on-surface-variant">Loading fonts…</p>
          )}
        </section>
        <section className={`${CARD} p-3 sm:p-5 space-y-3`} aria-label="HTML tags">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-body-lg font-medium text-on-surface">Paste into your page&apos;s &lt;head&gt;</h3>
            <CopyButton value={TAGS} className={BTN} iconSize={16} label="Copy" />
          </div>
          <pre tabIndex={0} aria-label="HTML tags" className="overflow-auto rounded-xl bg-surface-container-low p-4 font-mono text-[13px] leading-relaxed text-on-surface whitespace-pre">
            {TAGS}
          </pre>
          <p className="text-label-sm text-on-surface-variant">The ZIP holds favicon.ico (16, 32 and 48 px), PNGs from 16 to 512 px, an Apple touch icon, site.webmanifest and these instructions.</p>
        </section>
      </div>
    </div>
  );
}
