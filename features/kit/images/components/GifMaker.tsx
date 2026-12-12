"use client";

/** Turn a set of images into an animated GIF, with a live preview. */
import { useEffect, useMemo, useRef, useState } from "react";
import Icon from "@/components/common/Icon";
import { BTN, BTN_PRIMARY, CARD, ColorField, ErrorNote, Hint, Select, Slider, Toggle, downloadBlob } from "../../design/components/ui";
import { formatBytes } from "../../files/folder";
import { fitRect, frameOrder, gifSize, repeatValue, safeDelay, type Fit } from "../gif";
import { ImageListView, useImageList, type ListImage } from "./ImageList";
import { ImageDrop, nextFrame } from "./shared";

function drawFrame(g: CanvasRenderingContext2D, it: ListImage, W: number, H: number, fit: Fit, bg: string, transparent: boolean) {
  g.clearRect(0, 0, W, H);
  if (!transparent) {
    g.fillStyle = bg;
    g.fillRect(0, 0, W, H);
  }
  const r = fitRect(it.width, it.height, W, H, fit);
  g.imageSmoothingQuality = "high";
  g.drawImage(it.bitmap, r.x, r.y, r.w, r.h);
}

export default function GifMaker() {
  const list = useImageList();
  const [delay, setDelay] = useState(500);
  const [maxSide, setMaxSide] = useState(480);
  const [fit, setFit] = useState<Fit>("contain");
  const [bg, setBg] = useState("#ffffff");
  const [transparent, setTransparent] = useState(false);
  const [loops, setLoops] = useState(0);
  const [boomerang, setBoomerang] = useState(false);
  const [reverse, setReverse] = useState(false);
  const [colors, setColors] = useState(256);
  const [playing, setPlaying] = useState(true);
  const [busy, setBusy] = useState<string | null>(null);
  const [result, setResult] = useState<{ blob: Blob; url: string } | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const preview = useRef<HTMLCanvasElement>(null);

  const items = list.items;
  const [W, H] = items.length ? gifSize([items[0].width, items[0].height], maxSide) : [0, 0];
  const order = useMemo(() => frameOrder(items.length, boomerang, reverse), [items.length, boomerang, reverse]);

  // Settings changed: the last GIF no longer matches.
  useEffect(() => {
    setResult((r) => {
      if (r) URL.revokeObjectURL(r.url);
      return null;
    });
  }, [items, delay, maxSide, fit, bg, transparent, loops, boomerang, reverse, colors]);

  useEffect(() => {
    const c = preview.current;
    if (!c || !items.length) return;
    c.width = W;
    c.height = H;
    const g = c.getContext("2d")!;
    let k = 0;
    drawFrame(g, items[order[0]], W, H, fit, bg, transparent);
    if (!playing || order.length < 2) return;
    const t = setInterval(() => {
      k = (k + 1) % order.length;
      drawFrame(g, items[order[k]], W, H, fit, bg, transparent);
    }, safeDelay(delay));
    return () => clearInterval(t);
  }, [items, order, W, H, fit, bg, transparent, delay, playing]);

  const make = async () => {
    setErr(null);
    setBusy("Starting…");
    await nextFrame();
    try {
      const { GIFEncoder, quantize, applyPalette } = await import("gifenc");
      const enc = GIFEncoder();
      const c = document.createElement("canvas");
      c.width = W;
      c.height = H;
      const g = c.getContext("2d", { willReadFrequently: true })!;
      for (let k = 0; k < order.length; k++) {
        setBusy(`Frame ${k + 1} of ${order.length}…`);
        if (k % 4 === 0) await nextFrame();
        drawFrame(g, items[order[k]], W, H, fit, bg, transparent);
        const { data } = g.getImageData(0, 0, W, H);
        const palette = quantize(data, colors, transparent ? { format: "rgba4444", oneBitAlpha: true } : undefined);
        const index = applyPalette(data, palette, transparent ? "rgba4444" : undefined);
        const ti = transparent ? palette.findIndex((p) => p[3] === 0) : -1;
        enc.writeFrame(index, W, H, { palette, delay: safeDelay(delay), repeat: k === 0 ? repeatValue(loops) : undefined, transparent: ti >= 0, transparentIndex: Math.max(0, ti), dispose: transparent ? 2 : -1 });
      }
      enc.finish();
      const blob = new Blob([enc.bytes().slice().buffer], { type: "image/gif" });
      setResult((r) => {
        if (r) URL.revokeObjectURL(r.url);
        return { blob, url: URL.createObjectURL(blob) };
      });
    } catch (e) {
      setErr(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(null);
    }
  };

  const seconds = (order.length * safeDelay(delay)) / 1000;

  return (
    <div className="space-y-5">
      <ImageDrop multiple onFiles={list.add} onSample={() => list.samples(5)} title="Drop the frames, or click to choose" subtitle="Two or more images, in order. They stay on this device." />
      {list.error && <ErrorNote>{list.error}</ErrorNote>}
      {items.length > 0 && (
        <div className="grid gap-5 lg:grid-cols-[minmax(0,360px)_minmax(0,1fr)] lg:items-start">
          <section className={`${CARD} p-5 space-y-4`} aria-label="Settings">
            <Slider id="gm-delay" label="Time per frame" value={delay} min={20} max={3000} step={10} suffix=" ms" onChange={setDelay} hint={`${(1000 / safeDelay(delay)).toFixed(1)} frames a second · ${seconds.toFixed(1)} s per loop`} />
            <Slider id="gm-size" label="Longest side" value={maxSide} min={64} max={1200} step={8} suffix=" px" onChange={setMaxSide} hint="Smaller GIFs load much faster. Images are never enlarged." />
            <Select id="gm-fit" label="Frames of a different shape" value={fit} onChange={(v) => setFit(v as Fit)} options={[{ value: "contain", label: "Fit inside (adds bars)" }, { value: "cover", label: "Fill and crop" }, { value: "stretch", label: "Stretch" }]} hint="The GIF takes the first frame's shape." />
            <Toggle id="gm-tr" label="Transparent background" checked={transparent} onChange={setTransparent} />
            {!transparent && <ColorField id="gm-bg" label="Background" value={bg} onChange={setBg} />}
            <Select id="gm-loop" label="Repeat" value={String(loops)} onChange={(v) => setLoops(Number(v))} options={[{ value: "0", label: "Forever" }, { value: "1", label: "Play once" }, { value: "2", label: "2 times" }, { value: "3", label: "3 times" }, { value: "5", label: "5 times" }]} />
            <Toggle id="gm-boom" label="Boomerang (play forward, then back)" checked={boomerang} onChange={setBoomerang} />
            <Toggle id="gm-rev" label="Reverse order" checked={reverse} onChange={setReverse} />
            <Select id="gm-colors" label="Colours per frame" value={String(colors)} onChange={(v) => setColors(Number(v))} options={[{ value: "256", label: "256 (best quality)" }, { value: "128", label: "128" }, { value: "64", label: "64 (smaller file)" }, { value: "32", label: "32" }]} />
            <button type="button" className={`${BTN_PRIMARY} h-11 w-full justify-center`} disabled={items.length < 2 || !!busy} onClick={make}>
              <Icon name="gif_box" size={18} />
              {busy ?? "Make GIF"}
            </button>
            {items.length < 2 && <Hint>Add at least two images.</Hint>}
            {err && <ErrorNote>{err}</ErrorNote>}
          </section>
          <div className="space-y-5 min-w-0">
            <section className={`${CARD} p-3 sm:p-5 space-y-3`} aria-label="Preview">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-body-lg font-medium text-on-surface tabular-nums">
                  {W} × {H} px · {order.length} frames
                </h3>
                <button type="button" className={BTN} onClick={() => setPlaying((p) => !p)} aria-pressed={!playing}>
                  <Icon name={playing ? "pause" : "play_arrow"} size={16} />
                  {playing ? "Pause" : "Play"}
                </button>
              </div>
              <canvas ref={preview} role="img" aria-label="Animation preview" className="block max-w-full h-auto max-h-[60vh] mx-auto rounded-lg" style={{ background: "repeating-conic-gradient(var(--c-sc-high) 0 25%, var(--c-sc-lowest) 0 50%) 0 0 / 16px 16px" }} />
              {result && (
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-surface-container-low p-3">
                  <span className="text-body-md text-on-surface">GIF ready · {formatBytes(result.blob.size)}</span>
                  <button type="button" className={BTN_PRIMARY} onClick={() => downloadBlob(result.blob, "animation.gif")}>
                    <Icon name="download" size={16} />
                    Download GIF
                  </button>
                </div>
              )}
            </section>
            <section className={`${CARD} p-3 sm:p-5 space-y-2`} aria-label="Frames">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-body-lg font-medium text-on-surface">Frames</h3>
                <button type="button" className={BTN} onClick={list.clear}>
                  <Icon name="delete_sweep" size={16} />
                  Clear
                </button>
              </div>
              <ImageListView list={list} />
            </section>
          </div>
        </div>
      )}
    </div>
  );
}
