"use client";

/** Tools that lay several images out on one canvas: combine/stitch, contact sheet and sprite sheet. */
import { useEffect, useMemo, useState, type ReactNode } from "react";
import Icon from "@/components/common/Icon";
import { BTN, BTN_PRIMARY, CARD, CodeBlock, ColorField, ErrorNote, Hint, INPUT, Label, Select, Slider, Toggle, downloadBlob } from "../../design/components/ui";
import { combineLayout, contactLayout, cssName, packSprites, spriteCss, spriteJson, uniqueNames, type Align, type Direction, type SpriteLayout } from "../geometry";
import { ImageListView, useImageList, type ListImage } from "./ImageList";
import { CanvasView, ExportBar, ImageDrop } from "./shared";

/** Canvases over ~50 megapixels fail in some browsers. */
const MAX_AREA = 50_000_000;
const PREVIEW = 1400;

function Shell({ list, controls, preview, note, info }: { list: ReturnType<typeof useImageList>; controls: ReactNode; preview: HTMLCanvasElement | null; note?: string; info?: ReactNode }) {
  return (
    <div className="space-y-5">
      <ImageDrop multiple onFiles={list.add} onSample={() => list.samples(4)} title="Drop images or click to choose" subtitle="Add as many as you need; they stay on this device." />
      {list.busy && <p className="text-body-md text-on-surface-variant">Opening images…</p>}
      {list.error && <ErrorNote>{list.error}</ErrorNote>}
      <div className="grid gap-5 lg:grid-cols-[minmax(0,340px)_minmax(0,1fr)] lg:items-start">
        <section className={`${CARD} p-5 space-y-4`} aria-label="Settings">
          {controls}
        </section>
        <section className={`${CARD} p-3 sm:p-5 space-y-4 min-w-0`} aria-label="Result">
          {list.items.length ? (
            <>
              {preview && <CanvasView canvas={preview} label="Preview of the result" />}
              {info}
              {note && <Hint>{note}</Hint>}
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-body-md font-medium text-on-surface">Order</h3>
                <button type="button" className={BTN} onClick={list.clear}>
                  <Icon name="delete_sweep" size={16} />
                  Clear
                </button>
              </div>
              <ImageListView list={list} />
            </>
          ) : (
            <p className="text-body-md text-on-surface-variant">Add images (or the samples) to see the result.</p>
          )}
        </section>
      </div>
    </div>
  );
}

/** Scale factor that keeps a W×H canvas under the memory limit. */
const fitArea = (w: number, h: number) => Math.min(1, Math.sqrt(MAX_AREA / Math.max(1, w * h)));

function sizeNote(w: number, h: number) {
  const k = fitArea(w, h);
  return k < 1 ? `The full result would be ${w} × ${h} px, too big for a browser, so it's saved at ${Math.floor(w * k)} × ${Math.floor(h * k)} px.` : `Result: ${w} × ${h} px.`;
}

/* ------------------------------------- combine ------------------------------------- */

export function ImageCombine() {
  const list = useImageList();
  const [direction, setDirection] = useState<Direction>("horizontal");
  const [gap, setGap] = useState(0);
  const [padding, setPadding] = useState(0);
  const [match, setMatch] = useState(true);
  const [align, setAlign] = useState<Align>("center");
  const [columns, setColumns] = useState(2);
  const [bgOn, setBgOn] = useState(true);
  const [bg, setBg] = useState("#ffffff");

  const layout = useMemo(() => combineLayout(list.items.map((i) => [i.width, i.height]), { direction, gap, padding, match, align, columns }), [list.items, direction, gap, padding, match, align, columns]);
  const draw = (k: number) => {
    const c = document.createElement("canvas");
    c.width = Math.max(1, Math.floor(layout.width * k));
    c.height = Math.max(1, Math.floor(layout.height * k));
    const g = c.getContext("2d")!;
    if (bgOn) {
      g.fillStyle = bg;
      g.fillRect(0, 0, c.width, c.height);
    }
    g.imageSmoothingQuality = "high";
    for (const p of layout.items) g.drawImage(list.items[p.index].bitmap, p.x * k, p.y * k, p.w * k, p.h * k);
    return c;
  };
  const [preview, setPreview] = useState<HTMLCanvasElement | null>(null);
  useEffect(() => {
    setPreview(list.items.length ? draw(Math.min(1, PREVIEW / Math.max(layout.width, layout.height))) : null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [layout, bgOn, bg]);

  return (
    <Shell
      list={list}
      preview={preview}
      note={list.items.length ? sizeNote(layout.width, layout.height) : undefined}
      controls={
        <>
          <Select id="cb-dir" label="Layout" value={direction} onChange={(v) => setDirection(v as Direction)} options={[{ value: "horizontal", label: "Side by side (left to right)" }, { value: "vertical", label: "Stacked (top to bottom)" }, { value: "grid", label: "Grid" }]} />
          {direction === "grid" && <Slider id="cb-cols" label="Columns" value={columns} min={1} max={10} onChange={setColumns} />}
          <Toggle id="cb-match" label={direction === "horizontal" ? "Make them the same height" : direction === "vertical" ? "Make them the same width" : "Fit each image to the same cell"} checked={match} onChange={setMatch} />
          {(!match || direction === "grid") && <Select id="cb-align" label="Align" value={align} onChange={(v) => setAlign(v as Align)} options={[{ value: "start", label: direction === "horizontal" ? "Top" : "Left / top" }, { value: "center", label: "Centre" }, { value: "end", label: direction === "horizontal" ? "Bottom" : "Right / bottom" }]} />}
          <Slider id="cb-gap" label="Gap between images" value={gap} min={0} max={200} suffix="px" onChange={setGap} />
          <Slider id="cb-pad" label="Outer border" value={padding} min={0} max={200} suffix="px" onChange={setPadding} />
          <Toggle id="cb-bgon" label="Background colour (off = transparent)" checked={bgOn} onChange={setBgOn} />
          {bgOn && <ColorField id="cb-bg" label="Background" value={bg} onChange={setBg} />}
          <ExportBar name={direction === "vertical" ? "stitched-vertical" : direction === "horizontal" ? "stitched-horizontal" : "combined-grid"} defaultFormat={bgOn ? "jpeg" : "png"} disabled={!list.items.length} render={() => draw(fitArea(layout.width, layout.height))} />
        </>
      }
    />
  );
}

/* ----------------------------------- contact sheet ----------------------------------- */

const ellipsize = (g: CanvasRenderingContext2D, text: string, max: number) => {
  if (g.measureText(text).width <= max) return text;
  let lo = 0, hi = text.length;
  while (lo < hi) {
    const mid = Math.ceil((lo + hi) / 2);
    if (g.measureText(text.slice(0, mid) + "…").width <= max) lo = mid;
    else hi = mid - 1;
  }
  return text.slice(0, lo) + "…";
};

export function ContactSheet() {
  const list = useImageList();
  const [columns, setColumns] = useState(4);
  const [cell, setCell] = useState(400);
  const [ratio, setRatio] = useState("0.75");
  const [gap, setGap] = useState(24);
  const [margin, setMargin] = useState(48);
  const [captions, setCaptions] = useState(true);
  const [numbers, setNumbers] = useState(false);
  const [title, setTitle] = useState("Contact sheet");
  const [bg, setBg] = useState("#ffffff");
  const [ink, setInk] = useState("#1f2937");

  const font = Math.max(12, Math.round(cell * 0.045));
  const titleSize = Math.max(20, Math.round(cell * 0.09));
  const layout = useMemo(
    () => contactLayout(list.items.map((i) => [i.width, i.height]), { columns, cell, cellRatio: Number(ratio), gap, margin, caption: captions ? Math.round(font * 2) : 0, title: title.trim() ? Math.round(titleSize * 2) : 0 }),
    [list.items, columns, cell, ratio, gap, margin, captions, font, title, titleSize]
  );
  const draw = (k: number) => {
    const c = document.createElement("canvas");
    c.width = Math.max(1, Math.floor(layout.width * k));
    c.height = Math.max(1, Math.floor(layout.height * k));
    const g = c.getContext("2d")!;
    g.fillStyle = bg;
    g.fillRect(0, 0, c.width, c.height);
    g.imageSmoothingQuality = "high";
    if (title.trim()) {
      g.fillStyle = ink;
      g.font = `600 ${titleSize * k}px Arial, Helvetica, sans-serif`;
      g.textBaseline = "middle";
      g.fillText(ellipsize(g, title.trim(), (layout.width - margin * 2) * k), margin * k, (margin + titleSize * 0.8) * k);
    }
    g.font = `${font * k}px Arial, Helvetica, sans-serif`;
    g.textBaseline = "middle";
    g.textAlign = "center";
    layout.cells.forEach((cl, i) => {
      const it: ListImage = list.items[i];
      g.drawImage(it.bitmap, cl.image.x * k, cl.image.y * k, cl.image.w * k, cl.image.h * k);
      if (captions) {
        const label = numbers ? `${i + 1}. ${it.name}` : it.name;
        g.fillStyle = ink;
        g.fillText(ellipsize(g, label, cl.w * k), (cl.x + cl.w / 2) * k, (cl.y + cl.h - font) * k);
      }
    });
    return c;
  };
  const [preview, setPreview] = useState<HTMLCanvasElement | null>(null);
  useEffect(() => {
    setPreview(list.items.length ? draw(Math.min(1, PREVIEW / Math.max(layout.width, layout.height))) : null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [layout, bg, ink, numbers]);

  return (
    <Shell
      list={list}
      preview={preview}
      note={list.items.length ? sizeNote(layout.width, layout.height) : undefined}
      controls={
        <>
          <div>
            <Label htmlFor="cs-title">Title (leave empty for none)</Label>
            <input id="cs-title" className={INPUT} value={title} onChange={(e) => setTitle(e.target.value)} />
          </div>
          <Slider id="cs-cols" label="Columns" value={columns} min={1} max={12} onChange={setColumns} />
          <Slider id="cs-cell" label="Thumbnail width" value={cell} min={80} max={1200} step={10} suffix="px" onChange={setCell} />
          <Select id="cs-ratio" label="Thumbnail shape" value={ratio} onChange={setRatio} options={[{ value: "0.75", label: "Landscape 4:3" }, { value: "1", label: "Square" }, { value: "1.333", label: "Portrait 3:4" }, { value: "0.5625", label: "Wide 16:9" }]} />
          <Slider id="cs-gap" label="Gap" value={gap} min={0} max={120} suffix="px" onChange={setGap} />
          <Slider id="cs-margin" label="Margin" value={margin} min={0} max={200} suffix="px" onChange={setMargin} />
          <Toggle id="cs-cap" label="File names under each image" checked={captions} onChange={setCaptions} />
          {captions && <Toggle id="cs-num" label="Number them" checked={numbers} onChange={setNumbers} />}
          <ColorField id="cs-bg" label="Background" value={bg} onChange={setBg} />
          <ColorField id="cs-ink" label="Text colour" value={ink} onChange={setInk} />
          <ExportBar name="contact-sheet" defaultFormat="jpeg" disabled={!list.items.length} render={() => draw(fitArea(layout.width, layout.height))} />
        </>
      }
    />
  );
}

/* ------------------------------------ sprite sheet ------------------------------------ */

export function SpriteSheet() {
  const list = useImageList();
  const [layoutId, setLayoutId] = useState<SpriteLayout>("packed");
  const [padding, setPadding] = useState(2);
  const [prefix, setPrefix] = useState("icon");
  const [retina, setRetina] = useState(false);
  const [file, setFile] = useState("sprites.png");

  const files = list.items.map((i) => i.name);
  const names = uniqueNames(files.map(cssName));
  const sheet = useMemo(() => packSprites(list.items.map((i) => [i.width, i.height]), layoutId, padding), [list.items, layoutId, padding]);
  const safePrefix = cssName(prefix || "icon");
  const css = list.items.length ? spriteCss(names, sheet.frames, sheet, safePrefix, file, retina) : "";
  const json = list.items.length ? spriteJson(names, files, sheet.frames, sheet, file) : "";

  const draw = () => {
    const c = document.createElement("canvas");
    c.width = Math.max(1, sheet.width);
    c.height = Math.max(1, sheet.height);
    const g = c.getContext("2d")!;
    for (const f of sheet.frames) g.drawImage(list.items[f.index].bitmap, f.x, f.y, f.w, f.h);
    return c;
  };
  const preview = useMemo(() => (list.items.length ? draw() : null), [sheet, list.items]); // eslint-disable-line react-hooks/exhaustive-deps

  const zipAll = async () => {
    const { zipSync, strToU8 } = await import("fflate");
    const png = await new Promise<Blob>((ok, bad) => draw().toBlob((b) => (b ? ok(b) : bad(new Error("The sheet is too large to save."))), "image/png"));
    const base = file.replace(/\.png$/i, "");
    const z = zipSync({ [file]: [new Uint8Array(await png.arrayBuffer()), { level: 0 }], [`${base}.css`]: strToU8(css), [`${base}.json`]: strToU8(json) });
    downloadBlob(new Blob([z.slice().buffer], { type: "application/zip" }), `${base}.zip`);
  };
  const tooBig = sheet.width * sheet.height > MAX_AREA;

  return (
    <Shell
      list={list}
      preview={preview}
      note={list.items.length ? (tooBig ? "This sheet is too large for a browser to save. Use fewer or smaller images." : `Sheet: ${sheet.width} × ${sheet.height} px, ${list.items.length} sprites.`) : undefined}
      info={
        list.items.length ? (
          <div className="space-y-4">
            <CodeBlock label="CSS" text={css} />
            <CodeBlock label="JSON (frame data for game engines)" text={json} />
          </div>
        ) : undefined
      }
      controls={
        <>
          <Select id="sp-layout" label="Layout" value={layoutId} onChange={(v) => setLayoutId(v as SpriteLayout)} options={[{ value: "packed", label: "Packed (smallest sheet)" }, { value: "grid", label: "Grid (animation frames)" }, { value: "row", label: "One row" }, { value: "column", label: "One column" }]} />
          <Slider id="sp-pad" label="Space between sprites" value={padding} min={0} max={32} suffix="px" onChange={setPadding} hint="1–2 px stops neighbours bleeding in when scaled." />
          <div>
            <Label htmlFor="sp-prefix">CSS class prefix</Label>
            <input id="sp-prefix" className={INPUT} value={prefix} onChange={(e) => setPrefix(e.target.value)} />
          </div>
          <div>
            <Label htmlFor="sp-file">Sheet file name</Label>
            <input id="sp-file" className={INPUT} value={file} onChange={(e) => setFile(e.target.value.replace(/[^\w.-]/g, "") || "sprites.png")} />
          </div>
          <Toggle id="sp-retina" label="Images are @2x (halve sizes in the CSS)" checked={retina} onChange={setRetina} />
          <button type="button" className={`${BTN_PRIMARY} h-11 w-full justify-center`} disabled={!list.items.length || tooBig} onClick={zipAll}>
            <Icon name="folder_zip" size={18} />
            Download PNG, CSS and JSON (ZIP)
          </button>
          <button
            type="button"
            className={`${BTN} w-full justify-center`}
            disabled={!list.items.length || tooBig}
            onClick={() => draw().toBlob((b) => b && downloadBlob(b, file))}
          >
            <Icon name="download" size={16} />
            Download the sheet only (PNG)
          </button>
        </>
      }
    />
  );
}
