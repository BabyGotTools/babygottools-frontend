"use client";

/** One image in, ready-to-drop app icon sets out: iOS (Xcode), Android (mipmaps + adaptive) and web app icons. */
import { useEffect, useMemo, useRef, useState } from "react";
import Icon from "@/components/common/Icon";
import { BTN, BTN_PRIMARY, CARD, ColorField, ErrorNote, Hint, Slider, Toggle, downloadBlob } from "../../design/components/ui";
import { ADAPTIVE_XML, ANDROID_DENSITIES, IOS_ICONS, PWA_ICONS, SAFE, backgroundXml, iosContentsJson, iosFile, iosPixels, pwaManifestIcons } from "../appicons";
import { ImageDrop, SizeNote, canvasFromPx, fromSource, nextFrame, useSingleImage } from "./shared";

interface Opts {
  background: string;
  /** Space around the artwork, % of the icon on each side. */
  padding: number;
}

type Src = HTMLCanvasElement;

/** Draw the artwork (contained, centred) at `frac` of the icon, optionally on a background, optionally clipped to a circle. */
function iconCanvas(src: Src, S: number, frac: number, background: string | null, circle = false): HTMLCanvasElement {
  const c = document.createElement("canvas");
  c.width = c.height = S;
  const g = c.getContext("2d")!;
  if (circle) {
    g.beginPath();
    g.arc(S / 2, S / 2, S / 2, 0, Math.PI * 2);
    g.clip();
  }
  if (background) {
    g.fillStyle = background;
    g.fillRect(0, 0, S, S);
  }
  const box = S * Math.max(0.05, frac);
  const k = Math.min(box / src.width, box / src.height);
  const w = src.width * k, h = src.height * k;
  g.imageSmoothingQuality = "high";
  g.drawImage(src, (S - w) / 2, (S - h) / 2, w, h);
  return c;
}

const toBytes = (c: HTMLCanvasElement) =>
  new Promise<Uint8Array>((r, j) => c.toBlob(async (b) => (b ? r(new Uint8Array(await b.arrayBuffer())) : j(new Error("Couldn't make a PNG"))), "image/png"));

/** A sample logo: a rounded symbol with transparent surroundings. */
function sampleLogo(): HTMLCanvasElement {
  const c = document.createElement("canvas");
  c.width = c.height = 1024;
  const g = c.getContext("2d")!;
  g.fillStyle = "#ffffff";
  g.beginPath();
  g.moveTo(512, 140);
  g.lineTo(860, 760);
  g.lineTo(164, 760);
  g.closePath();
  g.fill();
  g.fillStyle = "#f59e0b";
  g.beginPath();
  g.arc(512, 560, 150, 0, Math.PI * 2);
  g.fill();
  return c;
}

function Shape({ canvas, label, radius, safe }: { canvas: HTMLCanvasElement; label: string; radius: string; safe?: number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const t = ref.current;
    if (!t) return;
    t.width = canvas.width;
    t.height = canvas.height;
    t.getContext("2d")!.drawImage(canvas, 0, 0);
  }, [canvas]);
  return (
    <figure className="flex flex-col items-center gap-2">
      <div className="relative">
        <canvas ref={ref} role="img" aria-label={`${label} preview`} className="h-24 w-24 shadow-md" style={{ borderRadius: radius }} />
        {safe && <span aria-hidden className="pointer-events-none absolute rounded-full border border-dashed border-white/80 mix-blend-difference" style={{ inset: `${((1 - safe) / 2) * 100}%` }} />}
      </div>
      <figcaption className="text-label-sm text-on-surface-variant text-center">{label}</figcaption>
    </figure>
  );
}

export default function AppIconGenerator() {
  const { img, setImg, error, load, clear } = useSingleImage();
  const [o, setO] = useState<Opts>({ background: "#2563eb", padding: 12 });
  const [ios, setIos] = useState(true);
  const [android, setAndroid] = useState(true);
  const [web, setWeb] = useState(true);
  const [safe, setSafe] = useState(true);
  const [busy, setBusy] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  const src = useMemo(() => (img ? canvasFromPx(img.full) : null), [img]);
  const frac = 1 - (2 * o.padding) / 100;
  const previews = useMemo(() => {
    if (!src) return null;
    return {
      ios: iconCanvas(src, 192, frac, o.background),
      round: iconCanvas(src, 192, frac, o.background, true),
      // Launchers show the middle 72/108 of the foreground layer, so scale the preview to that view.
      adaptive: iconCanvas(src, 192, Math.min(frac, SAFE.androidForeground) / (72 / 108), o.background),
      maskable: iconCanvas(src, 192, Math.min(frac, SAFE.maskable), o.background),
    };
  }, [src, frac, o.background]);
  const small = img ? Math.min(img.natural[0], img.natural[1]) < 1024 : false;

  const make = async () => {
    if (!src) return;
    setErr(null);
    setBusy("Starting…");
    await nextFrame();
    try {
      const files: Record<string, Uint8Array> = {};
      const readme: string[] = ["App icons made with Baby Got Tools.", ""];
      if (ios) {
        setBusy("iOS icons…");
        const sizes = [...new Set(IOS_ICONS.map(iosPixels))];
        for (const s of sizes) files[`ios/AppIcon.appiconset/${iosFile(s)}`] = await toBytes(iconCanvas(src, s, frac, o.background));
        files["ios/AppIcon.appiconset/Contents.json"] = new TextEncoder().encode(iosContentsJson() + "\n");
        readme.push("iOS: in Xcode, delete the AppIcon set in Assets.xcassets and drag ios/AppIcon.appiconset in its place.", "");
      }
      if (android) {
        setBusy("Android icons…");
        for (const d of ANDROID_DENSITIES) {
          files[`android/res/${d.dir}/ic_launcher.png`] = await toBytes(iconCanvas(src, d.launcher, frac, o.background));
          files[`android/res/${d.dir}/ic_launcher_round.png`] = await toBytes(iconCanvas(src, d.launcher, frac, o.background, true));
          files[`android/res/${d.dir}/ic_launcher_foreground.png`] = await toBytes(iconCanvas(src, d.foreground, Math.min(frac, SAFE.androidForeground), null));
        }
        files["android/res/mipmap-anydpi-v26/ic_launcher.xml"] = new TextEncoder().encode(ADAPTIVE_XML);
        files["android/res/mipmap-anydpi-v26/ic_launcher_round.xml"] = new TextEncoder().encode(ADAPTIVE_XML);
        files["android/res/values/ic_launcher_background.xml"] = new TextEncoder().encode(backgroundXml(o.background));
        files["android/play-store-icon-512.png"] = await toBytes(iconCanvas(src, 512, frac, o.background));
        readme.push("Android: copy the folders inside android/res into app/src/main/res (replace the existing ic_launcher files). play-store-icon-512.png is for the Play Console.", "");
      }
      if (web) {
        setBusy("Web app icons…");
        for (const p of PWA_ICONS) files[`web/icons/${p.file}`] = await toBytes(iconCanvas(src, p.size, p.maskable ? Math.min(frac, SAFE.maskable) : frac, o.background));
        files["web/manifest-icons.json"] = new TextEncoder().encode(pwaManifestIcons() + "\n");
        readme.push('Web: copy web/icons to /icons on your site, add the "icons" list from manifest-icons.json to your web app manifest, and add <link rel="apple-touch-icon" href="/icons/apple-touch-icon.png"> to <head>.', "");
      }
      files["README.txt"] = new TextEncoder().encode(readme.join("\n"));
      setBusy("Zipping…");
      const { zipSync } = await import("fflate");
      downloadBlob(new Blob([zipSync(files).slice().buffer], { type: "application/zip" }), "app-icons.zip");
    } catch (e) {
      setErr(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(null);
    }
  };

  const count = (ios ? new Set(IOS_ICONS.map(iosPixels)).size : 0) + (android ? ANDROID_DENSITIES.length * 3 + 1 : 0) + (web ? PWA_ICONS.length : 0);

  return (
    <div className="space-y-5">
      {!img ? (
        <ImageDrop onFile={load} onSample={() => setImg(fromSource(sampleLogo(), "logo.png"))} title="Drop your icon artwork or click to choose" subtitle="A square PNG of at least 1024 × 1024 px works best. A transparent logo is fine." />
      ) : (
        <div className="flex flex-wrap items-center justify-between gap-2">
          <SizeNote img={img} />
          <button type="button" className={BTN} onClick={clear}>
            <Icon name="swap_horiz" size={16} />
            Use another image
          </button>
        </div>
      )}
      {error && <ErrorNote>{error}</ErrorNote>}
      {img && previews && (
        <div className="grid gap-5 lg:grid-cols-[minmax(0,340px)_minmax(0,1fr)] lg:items-start">
          <section className={`${CARD} p-5 space-y-4`} aria-label="Settings">
            <ColorField id="ai-bg" label="Background" value={o.background} onChange={(v) => setO((c) => ({ ...c, background: v }))} />
            <Slider id="ai-pad" label="Space around the artwork" value={o.padding} min={0} max={30} suffix="%" onChange={(v) => setO((c) => ({ ...c, padding: v }))} hint="Use 0 for a photo or a design that already fills the square." />
            <fieldset className="space-y-1">
              <legend className="text-label-md font-medium text-on-surface mb-1">Make icons for</legend>
              <Toggle id="ai-ios" label="iOS and iPadOS (Xcode)" checked={ios} onChange={setIos} />
              <Toggle id="ai-and" label="Android (all densities, adaptive)" checked={android} onChange={setAndroid} />
              <Toggle id="ai-web" label="Web app (PWA, maskable)" checked={web} onChange={setWeb} />
            </fieldset>
            <button type="button" className={`${BTN_PRIMARY} h-11 w-full justify-center`} disabled={!!busy || count === 0} onClick={make}>
              <Icon name="folder_zip" size={18} />
              {busy ?? `Download ${count} icons (ZIP)`}
            </button>
            {small && <Hint>This image is smaller than 1024 px, so the largest icons will be enlarged and may look soft.</Hint>}
            <Hint>iOS and Android icons always get the background colour, because those systems don&apos;t allow transparent app icons.</Hint>
            {err && <ErrorNote>{err}</ErrorNote>}
          </section>
          <section className={`${CARD} p-3 sm:p-5 space-y-4 min-w-0`} aria-label="Preview">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-body-lg font-medium text-on-surface">How it will look</h3>
              <Toggle id="ai-safe" label="Show safe zones" checked={safe} onChange={setSafe} />
            </div>
            <div className="flex flex-wrap justify-center gap-6 rounded-xl bg-surface-container-low p-5">
              <Shape canvas={previews.ios} label="iPhone" radius="22.37%" />
              <Shape canvas={previews.round} label="Android round" radius="50%" />
              <Shape canvas={previews.adaptive} label="Android adaptive (circle mask)" radius="50%" safe={safe ? SAFE.androidForeground / (72 / 108) : undefined} />
              <Shape canvas={previews.maskable} label="Web app, maskable" radius="50%" safe={safe ? SAFE.maskable : undefined} />
            </div>
            <p className="text-label-sm text-on-surface-variant">
              Phones cut icons into their own shapes. Android&apos;s adaptive icons and maskable web icons only promise to show what&apos;s inside the dashed circle, so the artwork is kept within it.
            </p>
          </section>
        </div>
      )}
    </div>
  );
}
