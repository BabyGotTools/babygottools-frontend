"use client";

/** View images: zoom, pan, rotate, flip, step through a folder's worth with the keyboard, full screen. */
import { useCallback, useEffect, useRef, useState } from "react";
import Icon from "@/components/common/Icon";
import { BTN, CARD } from "../../design/components/ui";
import { formatBytes } from "../../files/folder";
import { CHECKER_STYLE, ImageDrop, sampleCanvas } from "./shared";

interface Item {
  id: number;
  name: string;
  url: string;
  bytes: number;
  type: string;
  w: number;
  h: number;
}

interface View {
  zoom: number;
  x: number;
  y: number;
  rot: number;
  flipH: boolean;
  flipV: boolean;
}

let ids = 1;
const MIN_ZOOM = 0.02;
const MAX_ZOOM = 32;
const clampZoom = (z: number) => Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, z));

async function open(f: File | Blob, name: string): Promise<Item> {
  const url = URL.createObjectURL(f);
  const img = new Image();
  img.src = url;
  try {
    await img.decode();
  } catch {
    URL.revokeObjectURL(url);
    throw new Error(name);
  }
  return { id: ids++, name, url, bytes: f.size, type: (f.type.split("/")[1] || name.split(".").pop() || "").toUpperCase().replace("SVG+XML", "SVG").replace("JPEG", "JPG"), w: img.naturalWidth, h: img.naturalHeight };
}

export default function ImageViewer() {
  const [items, setItems] = useState<Item[]>([]);
  const [cur, setCur] = useState(0);
  const [bad, setBad] = useState<string[]>([]);
  const [view, setView] = useState<View>({ zoom: 1, x: 0, y: 0, rot: 0, flipH: false, flipV: false });
  const [fitMode, setFitMode] = useState(true);
  const [checker, setChecker] = useState(true);
  const [full, setFull] = useState(false);
  const stage = useRef<HTMLDivElement>(null);
  const shell = useRef<HTMLDivElement>(null);
  const drag = useRef<{ x: number; y: number; vx: number; vy: number } | null>(null);
  const item = items[cur];

  useEffect(() => () => items.forEach((i) => URL.revokeObjectURL(i.url)), []); // eslint-disable-line react-hooks/exhaustive-deps

  const fitZoom = useCallback(() => {
    const el = stage.current;
    if (!el || !item) return 1;
    const sideways = view.rot % 180 !== 0;
    const w = sideways ? item.h : item.w, h = sideways ? item.w : item.h;
    return Math.min(1, (el.clientWidth - 16) / w, (el.clientHeight - 16) / h);
  }, [item, view.rot]);

  // Refit when the image, rotation or the box size changes (while in "fit" mode).
  useEffect(() => {
    if (!fitMode) return;
    const apply = () => setView((v) => ({ ...v, zoom: fitZoom(), x: 0, y: 0 }));
    apply();
    const ro = new ResizeObserver(apply);
    if (stage.current) ro.observe(stage.current);
    return () => ro.disconnect();
  }, [fitMode, fitZoom, full]);

  const zoomAt = useCallback((k: number, px = 0, py = 0) => {
    setFitMode(false);
    setView((v) => {
      const z = clampZoom(v.zoom * k);
      const r = z / v.zoom;
      return { ...v, zoom: z, x: px - (px - v.x) * r, y: py - (py - v.y) * r };
    });
  }, []);

  // Wheel zoom towards the pointer (needs a non-passive listener to stop the page scrolling).
  useEffect(() => {
    const el = stage.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const r = el.getBoundingClientRect();
      zoomAt(Math.exp(-e.deltaY * 0.0015), e.clientX - r.left - r.width / 2, e.clientY - r.top - r.height / 2);
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  }, [zoomAt, items.length]);

  const go = useCallback(
    (d: number) => {
      if (items.length < 2) return;
      setCur((c) => (c + d + items.length) % items.length);
      setView((v) => ({ ...v, rot: 0, flipH: false, flipV: false }));
      setFitMode(true);
    },
    [items.length]
  );

  useEffect(() => {
    const onFs = () => setFull(document.fullscreenElement === shell.current);
    document.addEventListener("fullscreenchange", onFs);
    return () => document.removeEventListener("fullscreenchange", onFs);
  }, []);

  const toggleFull = () => {
    if (document.fullscreenElement) document.exitFullscreen();
    else shell.current?.requestFullscreen?.().catch(() => undefined);
  };
  const rotate = (d: number) => setView((v) => ({ ...v, rot: (v.rot + d + 360) % 360 }));
  const actual = () => {
    setFitMode(false);
    setView((v) => ({ ...v, zoom: 1, x: 0, y: 0 }));
  };

  const onKey = (e: React.KeyboardEvent) => {
    const k = e.key;
    const map: Record<string, () => void> = {
      ArrowRight: () => go(1),
      ArrowLeft: () => go(-1),
      "+": () => zoomAt(1.25),
      "=": () => zoomAt(1.25),
      "-": () => zoomAt(0.8),
      "0": () => setFitMode(true),
      "1": actual,
      r: () => rotate(90),
      R: () => rotate(-90),
      h: () => setView((v) => ({ ...v, flipH: !v.flipH })),
      v: () => setView((v) => ({ ...v, flipV: !v.flipV })),
      f: toggleFull,
    };
    if (map[k] && !e.ctrlKey && !e.metaKey && !e.altKey) {
      e.preventDefault();
      map[k]();
    }
  };

  const add = async (files: File[]) => {
    const got: Item[] = [];
    const failed: string[] = [];
    for (const f of files) {
      try {
        got.push(await open(f, f.name));
      } catch {
        failed.push(f.name);
      }
    }
    setBad(failed);
    if (got.length) {
      setItems((c) => {
        if (!c.length) setCur(0);
        return [...c, ...got];
      });
      setFitMode(true);
    }
  };

  const sample = async () => {
    const blobs = await Promise.all(
      [sampleCanvas(1600, 1000), sampleCanvas(800, 1200)].map((c) => new Promise<Blob>((r) => c.toBlob((b) => r(b!), "image/png")))
    );
    add(blobs.map((b, i) => new File([b], `sample-${i + 1}.png`, { type: "image/png" })));
  };

  const remove = (id: number) => {
    setItems((c) => {
      const i = c.findIndex((x) => x.id === id);
      if (i < 0) return c;
      URL.revokeObjectURL(c[i].url);
      const n = c.filter((x) => x.id !== id);
      setCur((k) => Math.max(0, Math.min(n.length - 1, k > i ? k - 1 : k)));
      return n;
    });
    setFitMode(true);
  };

  return (
    <div className="space-y-5">
      <ImageDrop multiple accept="image/*,.svg" onFiles={add} onSample={items.length ? undefined : sample} title={items.length ? "Add more images" : "Drop images or click to choose"} subtitle="One or a whole set. They open on this device; nothing is uploaded." />
      {bad.length > 0 && <p role="alert" className="text-label-sm text-error">{`Couldn't open ${bad.length === 1 ? bad[0] : `${bad.length} files`}. HEIC and RAW photos usually can't be opened by browsers.`}</p>}
      {item && (
        <div ref={shell} className={`${CARD} p-2 sm:p-3 space-y-2 ${full ? "!rounded-none flex flex-col h-screen" : ""}`}>
          <div className="flex flex-wrap items-center gap-1.5" role="toolbar" aria-label="Viewer controls">
            <button type="button" className={`${BTN} !px-2`} onClick={() => go(-1)} disabled={items.length < 2} aria-label="Previous image (Left arrow)">
              <Icon name="chevron_left" size={18} />
            </button>
            <span className="text-label-md text-on-surface tabular-nums px-1">
              {cur + 1} / {items.length}
            </span>
            <button type="button" className={`${BTN} !px-2`} onClick={() => go(1)} disabled={items.length < 2} aria-label="Next image (Right arrow)">
              <Icon name="chevron_right" size={18} />
            </button>
            <span className="mx-1 h-6 w-px bg-[var(--line)]" aria-hidden />
            <button type="button" className={`${BTN} !px-2`} onClick={() => zoomAt(0.8)} aria-label="Zoom out (minus)">
              <Icon name="zoom_out" size={18} />
            </button>
            <span className="w-14 text-center text-label-md text-on-surface tabular-nums" aria-live="polite">
              {Math.round(view.zoom * 100)}%
            </span>
            <button type="button" className={`${BTN} !px-2`} onClick={() => zoomAt(1.25)} aria-label="Zoom in (plus)">
              <Icon name="zoom_in" size={18} />
            </button>
            <button type="button" className={BTN} onClick={() => setFitMode(true)} aria-pressed={fitMode}>
              Fit
            </button>
            <button type="button" className={BTN} onClick={actual}>
              100%
            </button>
            <span className="mx-1 h-6 w-px bg-[var(--line)]" aria-hidden />
            <button type="button" className={`${BTN} !px-2`} onClick={() => rotate(-90)} aria-label="Rotate left (Shift+R)">
              <Icon name="rotate_left" size={18} />
            </button>
            <button type="button" className={`${BTN} !px-2`} onClick={() => rotate(90)} aria-label="Rotate right (R)">
              <Icon name="rotate_right" size={18} />
            </button>
            <button type="button" className={`${BTN} !px-2`} onClick={() => setView((v) => ({ ...v, flipH: !v.flipH }))} aria-pressed={view.flipH} aria-label="Flip horizontally (H)">
              <Icon name="flip" size={18} />
            </button>
            <button type="button" className={`${BTN} !px-2`} onClick={() => setView((v) => ({ ...v, flipV: !v.flipV }))} aria-pressed={view.flipV} aria-label="Flip vertically (V)">
              <Icon name="flip" size={18} className="rotate-90" />
            </button>
            <button type="button" className={`${BTN} !px-2`} onClick={() => setChecker((c) => !c)} aria-pressed={checker} aria-label="Checkerboard behind transparent areas">
              <Icon name="grid_on" size={18} />
            </button>
            <button type="button" className={`${BTN} !px-2 ml-auto`} onClick={toggleFull} aria-label={full ? "Exit full screen (F)" : "Full screen (F)"}>
              <Icon name={full ? "fullscreen_exit" : "fullscreen"} size={18} />
            </button>
          </div>
          <div
            ref={stage}
            tabIndex={0}
            role="img"
            aria-label={`${item.name}, ${item.w} by ${item.h} pixels. Arrow keys change image; plus and minus zoom; R rotates; F is full screen.`}
            onKeyDown={onKey}
            onPointerDown={(e) => {
              (e.currentTarget as Element).setPointerCapture(e.pointerId);
              drag.current = { x: e.clientX, y: e.clientY, vx: view.x, vy: view.y };
            }}
            onPointerMove={(e) => {
              const d = drag.current;
              if (!d) return;
              setFitMode(false);
              setView((v) => ({ ...v, x: d.vx + e.clientX - d.x, y: d.vy + e.clientY - d.y }));
            }}
            onPointerUp={() => (drag.current = null)}
            onPointerCancel={() => (drag.current = null)}
            onDoubleClick={() => (fitMode ? actual() : setFitMode(true))}
            className={`relative overflow-hidden rounded-lg bg-surface-container-low touch-none select-none cursor-grab active:cursor-grabbing focus-visible:outline-2 focus-visible:outline-offset-2 ${full ? "flex-1" : "h-[60vh] min-h-[320px] max-h-[760px]"}`}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={item.url}
              alt=""
              draggable={false}
              className="absolute left-1/2 top-1/2 max-w-none"
              style={{
                width: item.w,
                height: item.h,
                transform: `translate(-50%, -50%) translate(${view.x}px, ${view.y}px) rotate(${view.rot}deg) scale(${view.zoom * (view.flipH ? -1 : 1)}, ${view.zoom * (view.flipV ? -1 : 1)})`,
                imageRendering: view.zoom >= 3 ? "pixelated" : "auto",
                ...(checker ? CHECKER_STYLE : {}),
                backgroundSize: `${16 / view.zoom}px ${16 / view.zoom}px`,
              }}
            />
          </div>
          <p className="text-label-sm text-on-surface-variant tabular-nums truncate">
            {item.name} · {item.w} × {item.h} px · {item.type} · {formatBytes(item.bytes)}
          </p>
          {items.length > 1 && (
            <ul className="flex gap-2 overflow-x-auto pb-1" aria-label="All images">
              {items.map((it, i) => (
                <li key={it.id} className="relative shrink-0">
                  <button type="button" onClick={() => (setCur(i), setFitMode(true), setView((v) => ({ ...v, rot: 0, flipH: false, flipV: false })))} aria-label={`Show ${it.name}`} aria-current={i === cur} className={`block h-16 w-16 rounded-lg overflow-hidden bg-surface-container-low ring-2 ${i === cur ? "ring-on-surface" : "ring-transparent"}`}>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={it.url} alt="" className="h-full w-full object-cover" />
                  </button>
                  <button type="button" onClick={() => remove(it.id)} aria-label={`Remove ${it.name}`} className="absolute -top-1 -right-1 h-6 w-6 rounded-full bg-on-surface text-surface inline-flex items-center justify-center">
                    <Icon name="close" size={14} />
                  </button>
                </li>
              ))}
            </ul>
          )}
          <p className="text-label-sm text-on-surface-variant">Drag to move · scroll or pinch-zoom with the trackpad · double-click to switch between fit and 100% · keys: ← → + − 0 1 R H V F</p>
        </div>
      )}
    </div>
  );
}
