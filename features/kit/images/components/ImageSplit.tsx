"use client";

import { useMemo, useState } from "react";
import Icon from "@/components/common/Icon";
import { BTN, BTN_PRIMARY, CARD, ErrorNote, Hint, Select, Slider, downloadBlob } from "../../design/components/ui";
import { splitGrid } from "../geometry";
import { CHECKER_STYLE, ImageDrop, PxView, SizeNote, canvasFromPx, encode, useSingleImage, type ExportFormat } from "./shared";

const PRESETS: { id: string; label: string; rows: number; cols: number }[] = [
  { id: "custom", label: "Custom", rows: 2, cols: 2 },
  { id: "carousel3", label: "Swipe carousel, 3 slides (1 × 3)", rows: 1, cols: 3 },
  { id: "grid3", label: "Profile grid 3 × 3", rows: 3, cols: 3 },
  { id: "grid32", label: "Profile grid 2 × 3", rows: 2, cols: 3 },
  { id: "halves", label: "Two halves (1 × 2)", rows: 1, cols: 2 },
  { id: "print4", label: "Four quarters (2 × 2)", rows: 2, cols: 2 },
];

/** Cut an image into a grid of tiles and download them as a ZIP. */
export default function ImageSplit() {
  const { img, error, busy, load, sample, clear } = useSingleImage();
  const [preset, setPreset] = useState("carousel3");
  const [rows, setRows] = useState(1);
  const [cols, setCols] = useState(3);
  const [format, setFormat] = useState<ExportFormat>("png");
  const [working, setWorking] = useState(false);

  const tiles = useMemo(() => (img ? splitGrid(img.full.width, img.full.height, rows, cols) : []), [img, rows, cols]);
  const pick = (id: string) => {
    setPreset(id);
    const p = PRESETS.find((x) => x.id === id);
    if (p && id !== "custom") {
      setRows(p.rows);
      setCols(p.cols);
    }
  };

  const download = async () => {
    if (!img) return;
    setWorking(true);
    try {
      const { zipSync } = await import("fflate");
      const src = canvasFromPx(img.full);
      const base = img.name.replace(/\.[^.]+$/, "") || "image";
      const data: Record<string, [Uint8Array, { level: 0 }]> = {};
      let n = 0;
      for (const t of tiles) {
        n++;
        const c = document.createElement("canvas");
        c.width = t.w;
        c.height = t.h;
        c.getContext("2d")!.drawImage(src, t.x, t.y, t.w, t.h, 0, 0, t.w, t.h);
        const blob = await encode(c, format, 0.92);
        const num = String(n).padStart(String(tiles.length).length, "0");
        data[`${base}-${num}-r${t.row}c${t.col}.${format === "jpeg" ? "jpg" : format}`] = [new Uint8Array(await blob.arrayBuffer()), { level: 0 }];
      }
      downloadBlob(new Blob([zipSync(data).slice().buffer], { type: "application/zip" }), `${base}-tiles.zip`);
    } finally {
      setWorking(false);
    }
  };

  const t0 = tiles[0];
  return (
    <div className="space-y-5">
      {!img && <ImageDrop onFile={load} onSample={sample} />}
      {busy && <p className="text-body-md text-on-surface-variant">Opening the image…</p>}
      {error && <ErrorNote>{error}</ErrorNote>}
      {img && (
        <div className="grid gap-5 lg:grid-cols-[minmax(0,320px)_minmax(0,1fr)] lg:items-start">
          <section className={`${CARD} p-5 space-y-4`} aria-label="Split settings">
            <Select id="sp-preset" label="Split into" value={preset} onChange={pick} options={PRESETS.map((p) => ({ value: p.id, label: p.label }))} />
            <Slider id="sp-rows" label="Rows" value={rows} min={1} max={20} onChange={(v) => (setRows(v), setPreset("custom"))} />
            <Slider id="sp-cols" label="Columns" value={cols} min={1} max={20} onChange={(v) => (setCols(v), setPreset("custom"))} />
            <p className="text-body-md text-on-surface tabular-nums">
              {tiles.length} tile{tiles.length === 1 ? "" : "s"}, each about {t0?.w} × {t0?.h} px
            </p>
            <Select id="sp-format" label="Save tiles as" value={format} onChange={(v) => setFormat(v as ExportFormat)} options={[{ value: "png", label: "PNG" }, { value: "jpeg", label: "JPG" }, { value: "webp", label: "WebP" }]} />
            <button type="button" className={`${BTN_PRIMARY} h-11 w-full justify-center`} disabled={working} onClick={download}>
              <Icon name="folder_zip" size={18} />
              {working ? "Cutting…" : `Download ${tiles.length} tiles (ZIP)`}
            </button>
            <Hint>Tiles are numbered left to right, top to bottom, so they upload in the right order.</Hint>
          </section>
          <section className={`${CARD} p-3 sm:p-5 space-y-3 min-w-0`} aria-label="Preview">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <SizeNote img={img} />
              <button type="button" className={BTN} onClick={clear}>
                <Icon name="swap_horiz" size={16} />
                Change image
              </button>
            </div>
            <div className="relative w-fit max-w-full mx-auto" style={CHECKER_STYLE}>
              <PxView px={img.preview} label="Image with the cut lines" />
              <div aria-hidden className="pointer-events-none absolute inset-0">
                {tiles.map((t, i) => (
                  <span
                    key={i}
                    className="absolute border border-white/90 shadow-[inset_0_0_0_1px_rgba(0,0,0,0.35)] flex items-start justify-start"
                    style={{ left: `${(t.x / img.full.width) * 100}%`, top: `${(t.y / img.full.height) * 100}%`, width: `${(t.w / img.full.width) * 100}%`, height: `${(t.h / img.full.height) * 100}%` }}
                  >
                    {tiles.length <= 64 && <span className="m-1 rounded bg-black/60 px-1 text-[11px] leading-4 text-white tabular-nums">{i + 1}</span>}
                  </span>
                ))}
              </div>
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
