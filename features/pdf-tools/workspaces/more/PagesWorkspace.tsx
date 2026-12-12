"use client";

/** Page-geometry tools: margins, resize, crop, booklet, duplicate and reverse. Each previews its real output. */
import { useRef, useState } from "react";
import type { PdfTool } from "@/data/pdfToolTypes";
import { NumberField, SegmentedControl, SelectField, ToggleRow } from "../../components/PdfControls";
import { PAPER_SIZES } from "../../engines/pageMath";
import { getPdfjs } from "../../engines/pdfRender";
import { getToolkit } from "../../engines/pdfStudio";
import * as pg from "../../engines/pages";
import OnePdfTool from "./OnePdfTool";
import { PagesField, pagesFrom, useOnePdf } from "./shared";

/* ---------------------------------- units ---------------------------------- */

type Unit = "mm" | "in" | "pt";
const PT: Record<Unit, number> = { mm: 72 / 25.4, in: 72, pt: 1 };
const STEP: Record<Unit, number> = { mm: 1, in: 0.05, pt: 1 };
const toPt = (v: number, u: Unit) => v * PT[u];
const fromPt = (v: number, u: Unit) => Math.round((v / PT[u]) * 100) / 100;

function UnitPicker({ value, onChange }: { value: Unit; onChange: (u: Unit) => void }) {
  return <SegmentedControl<Unit> label="Units" columns={3} value={value} onChange={onChange} options={[{ value: "mm", label: "mm" }, { value: "in", label: "inches" }, { value: "pt", label: "points" }]} />;
}

/** Four side fields, or one when "same on every side" is on. Values are in `unit`. */
function SidesFields({ sides, onChange, unit, same, onSame, max }: { sides: pg.Sides; onChange: (s: pg.Sides) => void; unit: Unit; same: boolean; onSame: (v: boolean) => void; max: number }) {
  const field = (k: keyof pg.Sides, label: string) => <NumberField key={k} label={label} value={sides[k]} min={0} max={max} step={STEP[unit]} suffix={unit} onChange={(v) => onChange(same ? { top: v, right: v, bottom: v, left: v } : { ...sides, [k]: v })} />;
  return (
    <>
      <ToggleRow checked={same} onChange={(v) => { onSame(v); if (v) onChange({ top: sides.top, right: sides.top, bottom: sides.top, left: sides.top }); }} label="Same on every side" />
      <div className="grid gap-3 grid-cols-2">{same ? field("top", "Every side") : [field("top", "Top"), field("bottom", "Bottom"), field("left", "Left"), field("right", "Right")]}</div>
    </>
  );
}

const sidesToPt = (s: pg.Sides, u: Unit): pg.Sides => ({ top: toPt(s.top, u), right: toPt(s.right, u), bottom: toPt(s.bottom, u), left: toPt(s.left, u) });
const convertSides = (s: pg.Sides, from: Unit, to: Unit): pg.Sides => ({ top: fromPt(toPt(s.top, from), to), right: fromPt(toPt(s.right, from), to), bottom: fromPt(toPt(s.bottom, from), to), left: fromPt(toPt(s.left, from), to) });

function useUnitSides(initialMm: number) {
  const [unit, setUnitRaw] = useState<Unit>("mm");
  const [sides, setSides] = useState<pg.Sides>({ top: initialMm, right: initialMm, bottom: initialMm, left: initialMm });
  const [same, setSame] = useState(true);
  const setUnit = (u: Unit) => {
    setSides((s) => convertSides(s, unit, u));
    setUnitRaw(u);
  };
  return { unit, setUnit, sides, setSides, same, setSame };
}

/* --------------------------------- margins --------------------------------- */

export function AddMargins({ tool }: { tool: PdfTool }) {
  const pdf = useOnePdf();
  const s = useUnitSides(15);
  const [range, setRange] = useState("");
  const total = pdf.first?.pageCount ?? 0;
  const pages = pagesFrom(range, total);
  const margins = sidesToPt(s.sides, s.unit);
  return (
    <OnePdfTool
      tool={tool}
      pdf={pdf}
      subtitle="White space is added around each page. The content keeps its size; the page gets bigger."
      settings={{ margins, pages }}
      build={(b) => pg.addMargins(b, margins, pages)}
      blocker={pages && !pages.length ? "No valid pages in the page range" : !Object.values(margins).some((v) => v > 0) ? "Set a margin above zero" : null}
      controls={
        <>
          <UnitPicker value={s.unit} onChange={s.setUnit} />
          <SidesFields sides={s.sides} onChange={s.setSides} unit={s.unit} same={s.same} onSame={s.setSame} max={fromPt(1440, s.unit)} />
          <PagesField value={range} onChange={setRange} total={total} />
        </>
      }
      actionLabel="Add Margins"
      actionIcon="padding"
      hint="Margins are measured on the page as you see it, so rotated pages get them on the right sides."
      suffix="margins"
      resultTitle="PDF With Margins"
    />
  );
}

/* --------------------------------- resize --------------------------------- */

const SIZES: Record<string, { width: number; height: number; label: string }> = {
  ...PAPER_SIZES,
  a5: { width: 419.53, height: 595.28, label: "A5" },
  tabloid: { width: 792, height: 1224, label: "Tabloid" },
};

export function ResizePdf({ tool }: { tool: PdfTool }) {
  const pdf = useOnePdf();
  const [paper, setPaper] = useState("a4");
  const [unit, setUnit] = useState<Unit>("mm");
  const [custom, setCustom] = useState({ width: 210, height: 297 });
  const [fit, setFit] = useState<pg.FitMode>("fit");
  const [match, setMatch] = useState(true);
  const [range, setRange] = useState("");
  const total = pdf.first?.pageCount ?? 0;
  const pages = pagesFrom(range, total);
  const size = paper === "custom" ? { width: toPt(custom.width, unit), height: toPt(custom.height, unit) } : SIZES[paper];
  const opts: pg.ResizeOptions = { width: size.width, height: size.height, fit, matchOrientation: match, pages };
  return (
    <OnePdfTool
      tool={tool}
      pdf={pdf}
      subtitle="Every page is put on the paper size you pick. The content is scaled, not cut, unless you choose Fill."
      settings={opts}
      build={(b) => pg.resizePdf(b, opts)}
      blocker={pages && !pages.length ? "No valid pages in the page range" : size.width < 36 || size.height < 36 ? "The page must be at least half an inch on each side" : null}
      controls={
        <>
          <SelectField label="Paper size" value={paper} onChange={setPaper} options={[...Object.entries(SIZES).map(([value, v]) => ({ value, label: `${v.label} (${Math.round(v.width / PT.mm)} × ${Math.round(v.height / PT.mm)} mm)` })), { value: "custom", label: "Custom size" }]} />
          {paper === "custom" && (
            <>
              <UnitPicker
                value={unit}
                onChange={(u) => {
                  setCustom((c) => ({ width: fromPt(toPt(c.width, unit), u), height: fromPt(toPt(c.height, unit), u) }));
                  setUnit(u);
                }}
              />
              <div className="grid gap-3 grid-cols-2">
                <NumberField label="Width" value={custom.width} min={1} step={STEP[unit]} suffix={unit} onChange={(width) => setCustom((c) => ({ ...c, width }))} />
                <NumberField label="Height" value={custom.height} min={1} step={STEP[unit]} suffix={unit} onChange={(height) => setCustom((c) => ({ ...c, height }))} />
              </div>
            </>
          )}
          <SegmentedControl<pg.FitMode>
            label="Content"
            columns={3}
            value={fit}
            onChange={setFit}
            options={[
              { value: "fit", label: "Fit", hint: "Whole page shown, may leave white bands" },
              { value: "fill", label: "Fill", hint: "Covers the sheet, may trim the edges" },
              { value: "stretch", label: "Stretch", hint: "Fills exactly, may distort" },
            ]}
          />
          <ToggleRow checked={match} onChange={setMatch} label="Keep each page's orientation" hint="Landscape pages get a landscape sheet" />
          <PagesField value={range} onChange={setRange} total={total} />
        </>
      }
      actionLabel="Resize Pages"
      actionIcon="aspect_ratio"
      hint="Text stays text and images keep their full resolution: the page is scaled, not re-rendered."
      suffix="resized"
      resultTitle="Resized PDF"
    />
  );
}

/* ----------------------------------- crop ----------------------------------- */

type CropMode = "auto" | "manual";

/** Visible margins (in points) around the ink on each page, found by rendering at a low resolution. */
async function findInk(bytes: Uint8Array, pages: number[] | undefined, tolerance: number): Promise<(pg.Sides | null)[]> {
  const pdfjs = await getPdfjs();
  const doc = await pdfjs.getDocument({ data: bytes.slice() }).promise;
  const out: (pg.Sides | null)[] = [];
  const canvas = document.createElement("canvas");
  const ctx = canvas.getContext("2d", { willReadFrequently: true })!;
  try {
    for (let i = 0; i < doc.numPages; i++) {
      if (pages && !pages.includes(i)) {
        out.push(null);
        continue;
      }
      const page = await doc.getPage(i + 1);
      const base = page.getViewport({ scale: 1 });
      const scale = Math.min(2, 1200 / Math.max(base.width, base.height));
      const vp = page.getViewport({ scale });
      canvas.width = Math.ceil(vp.width);
      canvas.height = Math.ceil(vp.height);
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      await page.render({ canvasContext: ctx, viewport: vp }).promise;
      const m = pg.inkMargins(ctx.getImageData(0, 0, canvas.width, canvas.height).data, canvas.width, canvas.height, tolerance);
      out.push(m && { top: m.top / scale, right: m.right / scale, bottom: m.bottom / scale, left: m.left / scale });
    }
  } finally {
    await doc.destroy();
  }
  return out;
}

export function CropPdf({ tool }: { tool: PdfTool }) {
  const pdf = useOnePdf();
  const [mode, setMode] = useState<CropMode>("auto");
  const [padding, setPadding] = useState(6);
  const [sensitivity, setSensitivity] = useState("16");
  const s = useUnitSides(10);
  const [range, setRange] = useState("");
  const total = pdf.first?.pageCount ?? 0;
  const pages = pagesFrom(range, total);
  const cache = useRef<{ key: string; ink: Promise<(pg.Sides | null)[]> } | null>(null);
  const margins = sidesToPt(s.sides, s.unit);
  const pad = toPt(padding, "mm");

  const build = async (b: Uint8Array) => {
    if (mode === "manual") return pg.cropPdf(b, margins, pages);
    const key = `${b.byteLength}:${JSON.stringify(pages)}:${sensitivity}`;
    if (!cache.current || cache.current.key !== key) cache.current = { key, ink: findInk(b, pages, Number(sensitivity)) };
    const ink = await cache.current.ink;
    if (ink.every((m) => !m)) throw new Error("These pages look blank, so there is no white space to trim.");
    return pg.cropPdf(b, (i) => {
      const m = ink[i];
      return m && { top: Math.max(0, m.top - pad), right: Math.max(0, m.right - pad), bottom: Math.max(0, m.bottom - pad), left: Math.max(0, m.left - pad) };
    });
  };

  return (
    <OnePdfTool
      tool={tool}
      pdf={pdf}
      subtitle="Trim the white space around the content automatically, or cut the same amount from each edge."
      settings={{ mode, padding, sensitivity, margins: mode === "manual" ? margins : null, pages }}
      build={build}
      blocker={pages && !pages.length ? "No valid pages in the page range" : mode === "manual" && !Object.values(margins).some((v) => v > 0) ? "Set how much to cut from at least one edge" : null}
      controls={
        <>
          <SegmentedControl<CropMode> label="Crop" columns={2} value={mode} onChange={setMode} options={[{ value: "auto", label: "Trim white space", hint: "Finds the content on each page" }, { value: "manual", label: "Set margins", hint: "Cut the same from every page" }]} />
          {mode === "auto" ? (
            <div className="grid gap-3 grid-cols-2">
              <NumberField label="Keep around content" value={padding} min={0} max={50} suffix="mm" onChange={setPadding} />
              <SelectField label="Treat as white" value={sensitivity} onChange={setSensitivity} options={[{ value: "4", label: "Pure white only" }, { value: "16", label: "Near-white (scans)" }, { value: "48", label: "Light grey too" }]} />
            </div>
          ) : (
            <>
              <UnitPicker value={s.unit} onChange={s.setUnit} />
              <SidesFields sides={s.sides} onChange={s.setSides} unit={s.unit} same={s.same} onSame={s.setSame} max={fromPt(1440, s.unit)} />
            </>
          )}
          <PagesField value={range} onChange={setRange} total={total} />
        </>
      }
      actionLabel="Crop PDF"
      actionIcon="crop"
      hint="Cropping hides the cut-off part; it is still inside the file. To remove hidden text for good, use Redact PDF."
      suffix="cropped"
      resultTitle="Cropped PDF"
    />
  );
}

/* ---------------------------------- booklet ---------------------------------- */

export function Booklet({ tool }: { tool: PdfTool }) {
  const pdf = useOnePdf();
  const [sheet, setSheet] = useState("a4");
  const [rtl, setRtl] = useState(false);
  const [gutter, setGutter] = useState(0);
  const opts: pg.BookletOptions = { sheet: sheet === "same" ? null : SIZES[sheet], rightToLeft: rtl, gutter: toPt(gutter, "mm") };
  const total = pdf.first?.pageCount ?? 0;
  const padded = Math.max(4, Math.ceil(total / 4) * 4);
  return (
    <OnePdfTool
      tool={tool}
      pdf={pdf}
      subtitle="Pages are put two to a sheet in the order a folded booklet needs. Print double-sided, fold in half, staple."
      settings={opts}
      build={(b) => pg.bookletPdf(b, opts)}
      controls={
        <>
          <SelectField label="Sheet size" value={sheet} onChange={setSheet} options={[{ value: "a4", label: "A4 (two A5 pages per side)" }, { value: "letter", label: "Letter (two half-letter pages)" }, { value: "a3", label: "A3 (two A4 pages per side)" }, { value: "tabloid", label: "Tabloid (two Letter pages)" }, { value: "same", label: "Twice the page width" }]} />
          <SegmentedControl<string> label="Binding" columns={2} value={rtl ? "right" : "left"} onChange={(v) => setRtl(v === "right")} options={[{ value: "left", label: "Left edge", hint: "Most languages" }, { value: "right", label: "Right edge", hint: "Arabic, Hebrew, manga" }]} />
          <NumberField label="Space at the fold" value={gutter} min={0} max={30} suffix="mm" onChange={setGutter} />
        </>
      }
      actionLabel="Make Booklet"
      actionIcon="menu_book"
      hint="Print on both sides and choose “flip on short edge”, then fold the stack in half."
      suffix="booklet"
      resultTitle="Booklet PDF"
      previewFooter={() =>
        total > 0 && (
          <p className="text-body-sm text-on-surface-variant text-center">
            {total} pages → {padded / 4} sheet{padded > 4 ? "s" : ""} ({padded / 2} printed sides){padded > total ? `, with ${padded - total} blank page${padded - total > 1 ? "s" : ""} at the end` : ""}.
          </p>
        )
      }
    />
  );
}

/* --------------------------------- duplicate --------------------------------- */

function OrderSummary({ order }: { order: number[] }) {
  const shown = order.slice(0, 60).map((i) => i + 1);
  return (
    <p className="text-body-sm text-on-surface-variant break-words">
      <span className="font-semibold text-on-surface">{order.length} pages: </span>
      {shown.join(", ")}
      {order.length > shown.length ? `, … (${order.length - shown.length} more)` : ""}
    </p>
  );
}

export function DuplicatePages({ tool }: { tool: PdfTool }) {
  const pdf = useOnePdf();
  const [copies, setCopies] = useState(1);
  const [mode, setMode] = useState<pg.DuplicateMode>("each");
  const [range, setRange] = useState("");
  const total = pdf.first?.pageCount ?? 0;
  const pages = pagesFrom(range, total);
  const order = pg.duplicateOrder(total, copies, mode, pages);
  return (
    <OnePdfTool
      tool={tool}
      pdf={pdf}
      subtitle="Repeat pages inside the same PDF: each page next to itself, or the whole set again at the end."
      settings={order}
      build={(b) => pg.duplicatePages(b, order)}
      livePreview={false}
      blocker={pages && !pages.length ? "No valid pages in the page range" : order.length > 5000 ? "That would make more than 5,000 pages. Use fewer copies." : null}
      controls={
        <>
          <SegmentedControl<pg.DuplicateMode> label="Copies go" columns={2} value={mode} onChange={setMode} options={[{ value: "each", label: "After each page", hint: "1, 1, 2, 2, 3, 3" }, { value: "whole", label: "At the end", hint: "1, 2, 3, 1, 2, 3" }]} />
          <NumberField label="Extra copies" value={copies} min={1} max={50} onChange={setCopies} />
          <PagesField value={range} onChange={setRange} total={total} label="Pages to copy" />
        </>
      }
      actionLabel="Duplicate Pages"
      actionIcon="content_copy"
      suffix="duplicated"
      resultTitle="PDF With Copies"
      previewFooter={() => <OrderSummary order={order} />}
    />
  );
}

/* ---------------------------------- reverse ---------------------------------- */

export function ReversePdf({ tool }: { tool: PdfTool }) {
  const pdf = useOnePdf();
  const total = pdf.first?.pageCount ?? 0;
  return (
    <OnePdfTool
      tool={tool}
      pdf={pdf}
      subtitle="The last page becomes the first. Bookmarks, links and form fields are kept."
      settings={null}
      build={async (b) => pg.reversePdf(await getToolkit(), b)}
      livePreview={false}
      controls={null}
      actionLabel="Reverse Pages"
      actionIcon="swap_vert"
      hint="Handy for scans fed in the wrong order. To merge separate front and back scans, use Merge Front & Back Scans."
      suffix="reversed"
      resultTitle="Reversed PDF"
      previewFooter={() => <OrderSummary order={Array.from({ length: total }, (_, i) => total - 1 - i)} />}
    />
  );
}
