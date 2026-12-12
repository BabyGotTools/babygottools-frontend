"use client";

/**
 * Page numbers, Bates numbers, headers & footers and dates: one stamping workspace with a preset per page.
 * The preview is the real output for the page shown (stamped with the same engine, rendered with pdf.js).
 */
import { useEffect, useMemo, useState } from "react";
import type { PdfTool } from "@/data/pdfToolTypes";
import PdfWorkspaceGrid from "../../components/PdfWorkspaceGrid";
import PdfDropzone from "../../components/PdfDropzone";
import FileInspectorCard from "../../components/FileInspectorCard";
import ResultCard from "../../components/ResultCard";
import RunBar from "../../components/RunBar";
import { Accordion, NumberField, SelectField, ToggleRow } from "../../components/PdfControls";
import { usePdfJob } from "../../components/usePdfJob";
import { baseNameOf } from "../../engines/convertShared";
import { SLOTS, stampPdf, type NumberStyle, type Slot, type StampItem, type StampOptions } from "../../engines/stamp";
import { ColorInput, FONT_CHOICES, Notice, PANEL, PageStepper, PagesField, PdfPagePreview, PreviewCard, TextField, fontBytes, pagesFrom, todayISO, useDebounced, useOnePdf, type FontChoice } from "./shared";

export type StampPreset = "numbers" | "bates" | "header-footer" | "date";

const SLOT_LABEL: Record<Slot, string> = {
  "top-left": "Top left",
  "top-center": "Top centre",
  "top-right": "Top right",
  "bottom-left": "Bottom left",
  "bottom-center": "Bottom centre",
  "bottom-right": "Bottom right",
};

const NUMBER_FORMATS: { value: string; label: string }[] = [
  { value: "{page}", label: "1" },
  { value: "Page {page}", label: "Page 1" },
  { value: "Page {page} of {total}", label: "Page 1 of 10" },
  { value: "{page} / {total}", label: "1 / 10" },
  { value: "- {page} -", label: "- 1 -" },
];

const DATE_FORMATS: { value: string; label: string; fmt: (d: Date) => string }[] = [
  { value: "long", label: "12 December 2026", fmt: (d) => d.toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" }) },
  { value: "us-long", label: "December 12, 2026", fmt: (d) => d.toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" }) },
  { value: "iso", label: "2026-12-12", fmt: (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}` },
  { value: "dmy", label: "12/12/2026 (day first)", fmt: (d) => `${String(d.getDate()).padStart(2, "0")}/${String(d.getMonth() + 1).padStart(2, "0")}/${d.getFullYear()}` },
  { value: "mdy", label: "12/12/2026 (month first)", fmt: (d) => `${String(d.getMonth() + 1).padStart(2, "0")}/${String(d.getDate()).padStart(2, "0")}/${d.getFullYear()}` },
  { value: "short", label: "12 Dec 2026", fmt: (d) => d.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" }) },
];

const SUFFIX: Record<StampPreset, string> = { numbers: "numbered", bates: "bates", "header-footer": "header-footer", date: "dated" };

export function StampWorkspace({ tool, preset }: { tool: PdfTool; preset: StampPreset }) {
  const pdf = useOnePdf();
  const job = usePdfJob();
  const [output, setOutput] = useState<Uint8Array | null>(null);

  // Shared appearance.
  const [font, setFont] = useState<FontChoice>("sans");
  const [size, setSize] = useState(preset === "bates" ? 10 : preset === "header-footer" ? 9 : 11);
  const [color, setColor] = useState(preset === "bates" ? "#000000" : "#333333");
  const [margin, setMargin] = useState(28);
  const [opacity, setOpacity] = useState(100);
  const [background, setBackground] = useState(false);
  const [range, setRange] = useState("");

  // Page numbers.
  const [slot, setSlot] = useState<Slot>(preset === "bates" ? "bottom-right" : preset === "date" ? "top-right" : "bottom-center");
  const [format, setFormat] = useState("Page {page} of {total}");
  const [style, setStyle] = useState<NumberStyle>("arabic");
  const [startAt, setStartAt] = useState(1);
  // Bates.
  const [prefix, setPrefix] = useState("ABC");
  const [digits, setDigits] = useState(6);
  const [batesStart, setBatesStart] = useState(1);
  const [batesSuffix, setBatesSuffix] = useState("");
  // Header & footer.
  const [hf, setHf] = useState<Record<Slot, string>>({ "top-left": "{file}", "top-center": "", "top-right": "{date}", "bottom-left": "", "bottom-center": "", "bottom-right": "Page {page} of {total}" });
  // Date.
  const [date, setDate] = useState(todayISO());
  const [dateFmt, setDateFmt] = useState("long");
  const [datePrefix, setDatePrefix] = useState("Date: ");
  const [firstOnly, setFirstOnly] = useState(false);

  const [view, setView] = useState(0);
  const [preview, setPreview] = useState<Uint8Array | null>(null);
  const [previewBusy, setPreviewBusy] = useState(false);
  const total = pdf.first?.pageCount ?? 0;

  const dateText = useMemo(() => {
    const d = new Date(`${date}T12:00:00`);
    if (Number.isNaN(d.getTime())) return date;
    return (DATE_FORMATS.find((f) => f.value === dateFmt) ?? DATE_FORMATS[0]).fmt(d);
  }, [date, dateFmt]);

  const items: StampItem[] = useMemo(() => {
    if (preset === "numbers") return [{ slot, template: format }];
    if (preset === "bates") return [{ slot, template: "{bates}" }];
    if (preset === "date") return [{ slot, template: `${datePrefix}{date}` }];
    return SLOTS.filter((s) => hf[s].trim()).map((s) => ({ slot: s, template: hf[s] }));
  }, [preset, slot, format, datePrefix, hf]);

  const options = useMemo((): StampOptions | null => {
    if (!pdf.first) return null;
    const pages = preset === "date" && firstOnly ? [0] : pagesFrom(range, total);
    return {
      items,
      fontSize: size,
      color,
      margin,
      opacity: opacity / 100,
      pages,
      startAt,
      numberStyle: preset === "numbers" || preset === "header-footer" ? style : "arabic",
      date: dateText,
      file: pdf.first.name,
      bates: preset === "bates" ? { prefix, suffix: batesSuffix, start: batesStart, digits } : undefined,
      background,
    };
  }, [pdf.first, preset, firstOnly, range, total, items, size, color, margin, opacity, startAt, style, dateText, prefix, batesSuffix, batesStart, digits, background]);

  const settled = useDebounced(options, 350);
  useEffect(() => setOutput(null), [options]);
  useEffect(() => {
    let live = true;
    if (!settled || !pdf.bytes) return;
    setPreviewBusy(true);
    (async () => {
      try {
        const out = await stampPdf(pdf.bytes!, { ...settled, drawOnly: view }, await fontBytes(font));
        if (live) setPreview(out);
      } catch {
        if (live) setPreview(pdf.bytes);
      } finally {
        if (live) setPreviewBusy(false);
      }
    })();
    return () => {
      live = false;
    };
  }, [settled, pdf.bytes, view, font]);

  const run = () =>
    job.start(async (report) => {
      if (!pdf.bytes || !options) throw new Error("Add a PDF first");
      if (options.pages && options.pages.length === 0) throw new Error("No valid pages in the page range");
      if (!items.length) throw new Error("Type some text to stamp");
      report({ phase: "rebuilding", percent: 30, message: "Stamping pages…" });
      setOutput(await stampPdf(pdf.bytes, options, await fontBytes(font)));
    });

  const encrypted = pdf.first?.encrypted;
  const firstBates = `${prefix}${String(batesStart).padStart(digits, "0")}${batesSuffix}`;
  const lastBates = `${prefix}${String(batesStart + Math.max(0, (options?.pages?.length ?? total) - 1)).padStart(digits, "0")}${batesSuffix}`;

  return (
    <PdfWorkspaceGrid
      left={
        <>
          <PdfDropzone
            onFiles={(list) => {
              pdf.clearFiles();
              pdf.addFiles(list);
              setView(0);
              setOutput(null);
            }}
            acceptAttr={pdf.acceptAttr}
            meta={tool.dropzoneMeta}
            subtitle="The text is added as real, selectable text. Everything else in the file stays as it was."
          />
          {pdf.notice && <Notice>{pdf.notice}</Notice>}
          {pdf.first && (
            <div className={PANEL}>
              <FileInspectorCard file={pdf.first} />
              {encrypted && <Notice>This PDF is password-protected. Unlock it first with Unlock PDF.</Notice>}

              {preset === "numbers" && (
                <div className="grid gap-3 sm:grid-cols-2">
                  <SelectField label="Position" value={slot} onChange={(v) => setSlot(v as Slot)} options={SLOTS.map((s) => ({ value: s, label: SLOT_LABEL[s] }))} />
                  <SelectField label="Format" value={format} onChange={setFormat} options={NUMBER_FORMATS} />
                  <SelectField label="Numbers" value={style} onChange={(v) => setStyle(v as NumberStyle)} options={[{ value: "arabic", label: "1, 2, 3" }, { value: "roman", label: "i, ii, iii" }, { value: "ROMAN", label: "I, II, III" }, { value: "alpha", label: "a, b, c" }, { value: "ALPHA", label: "A, B, C" }]} />
                  <NumberField label="First number" value={startAt} min={0} max={99999} onChange={setStartAt} />
                </div>
              )}

              {preset === "bates" && (
                <>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <TextField label="Prefix" value={prefix} onChange={setPrefix} placeholder="ACME-" />
                    <TextField label="Suffix" value={batesSuffix} onChange={setBatesSuffix} placeholder="(optional)" />
                    <NumberField label="Start number" value={batesStart} min={0} max={999999999} onChange={setBatesStart} />
                    <NumberField label="Digits" value={digits} min={1} max={12} onChange={setDigits} />
                    <SelectField label="Position" value={slot} onChange={(v) => setSlot(v as Slot)} options={SLOTS.map((s) => ({ value: s, label: SLOT_LABEL[s] }))} />
                  </div>
                  <p className="text-body-sm text-on-surface-variant tabular-nums">
                    This document: <strong className="text-on-surface">{firstBates}</strong> to <strong className="text-on-surface">{lastBates}</strong>. For the next document, start at {batesStart + (options?.pages?.length ?? total)}.
                  </p>
                </>
              )}

              {preset === "header-footer" && (
                <>
                  <div className="grid gap-3 sm:grid-cols-3">
                    {SLOTS.map((s) => (
                      <TextField key={s} label={SLOT_LABEL[s]} value={hf[s]} onChange={(v) => setHf((c) => ({ ...c, [s]: v }))} />
                    ))}
                  </div>
                  <p className="text-label-sm font-label-sm text-on-surface-variant">
                    Use {"{page}"}, {"{total}"}, {"{date}"} and {"{file}"} for the page number, page count, date and file name. Leave a box empty to skip it.
                  </p>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <TextField label="Date" type="date" value={date} onChange={setDate} />
                    <SelectField label="Date format" value={dateFmt} onChange={setDateFmt} options={DATE_FORMATS} />
                    <SelectField label="Numbers" value={style} onChange={(v) => setStyle(v as NumberStyle)} options={[{ value: "arabic", label: "1, 2, 3" }, { value: "roman", label: "i, ii, iii" }, { value: "ROMAN", label: "I, II, III" }]} />
                    <NumberField label="First page number" value={startAt} min={0} max={99999} onChange={setStartAt} />
                  </div>
                </>
              )}

              {preset === "date" && (
                <>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <TextField label="Date" type="date" value={date} onChange={setDate} />
                    <SelectField label="Format" value={dateFmt} onChange={setDateFmt} options={DATE_FORMATS} />
                    <TextField label="Text before the date" value={datePrefix} onChange={setDatePrefix} placeholder="Date: " />
                    <SelectField label="Position" value={slot} onChange={(v) => setSlot(v as Slot)} options={SLOTS.map((s) => ({ value: s, label: SLOT_LABEL[s] }))} />
                  </div>
                  <ToggleRow checked={firstOnly} onChange={setFirstOnly} label="First page only" />
                </>
              )}

              {!(preset === "date" && firstOnly) && <PagesField value={range} onChange={setRange} total={total} label={preset === "date" ? "Pages" : "Pages to stamp"} />}

              <Accordion title="Appearance">
                <div className="grid gap-3 sm:grid-cols-2">
                  <SelectField label="Font" value={font} onChange={(v) => setFont(v as FontChoice)} options={FONT_CHOICES} />
                  <NumberField label="Text size" value={size} min={5} max={72} suffix="pt" onChange={setSize} />
                  <ColorInput label="Colour" value={color} onChange={setColor} />
                  <NumberField label="Distance from edge" value={margin} min={0} max={200} suffix="pt" onChange={setMargin} />
                  <NumberField label="Opacity" value={opacity} min={10} max={100} suffix="%" onChange={setOpacity} />
                </div>
                <ToggleRow checked={background} onChange={setBackground} label="White box behind the text" hint="Covers anything already printed in that spot" />
              </Accordion>

              <RunBar
                actionLabel={preset === "numbers" ? "Add Page Numbers" : preset === "bates" ? "Apply Bates Numbers" : preset === "date" ? "Add the Date" : "Add Header & Footer"}
                actionIcon={preset === "date" ? "event" : preset === "header-footer" ? "vertical_align_top" : "format_list_numbered"}
                onRun={run}
                disabled={!pdf.bytes || !!encrypted}
                running={job.running}
                progress={job.state.progress}
                message={job.state.message}
                error={job.state.error}
                onReset={() => {
                  pdf.clearFiles();
                  setOutput(null);
                  setPreview(null);
                  job.reset();
                }}
                hint="The preview shows the exact result for the page on screen."
              />
            </div>
          )}
        </>
      }
      right={
        <>
          {pdf.first && (
            <PreviewCard>
              <PdfPagePreview bytes={preview ?? pdf.bytes} page={view} busy={previewBusy} label={`Page ${view + 1} with the stamp applied`} />
              {total > 1 && <PageStepper page={view} total={total} onChange={setView} />}
            </PreviewCard>
          )}
          <ResultCard title="Stamped Output" fileName={`${pdf.first ? baseNameOf(pdf.first.name) : "document"}-${SUFFIX[preset]}.pdf`} bytes={output} downloadLabel="Download PDF" />
        </>
      }
    />
  );
}

export const AddPageNumbers = ({ tool }: { tool: PdfTool }) => <StampWorkspace tool={tool} preset="numbers" />;
export const BatesNumbering = ({ tool }: { tool: PdfTool }) => <StampWorkspace tool={tool} preset="bates" />;
export const HeaderFooter = ({ tool }: { tool: PdfTool }) => <StampWorkspace tool={tool} preset="header-footer" />;
export const AddDate = ({ tool }: { tool: PdfTool }) => <StampWorkspace tool={tool} preset="date" />;
