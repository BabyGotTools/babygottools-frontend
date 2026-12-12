"use client";

/** Text or image watermark across PDF pages, centred or tiled, with a live preview of the real output. */
import { useEffect, useMemo, useState } from "react";
import type { PdfTool } from "@/data/pdfToolTypes";
import PdfWorkspaceGrid from "../../components/PdfWorkspaceGrid";
import PdfDropzone from "../../components/PdfDropzone";
import FileInspectorCard from "../../components/FileInspectorCard";
import ResultCard from "../../components/ResultCard";
import RunBar from "../../components/RunBar";
import { NumberField, SegmentedControl, SelectField, ToggleRow } from "../../components/PdfControls";
import { usePdfJob } from "../../components/usePdfJob";
import { baseNameOf } from "../../engines/convertShared";
import { watermarkPdf, type WatermarkOptions } from "../../engines/stamp";
import { ColorInput, FONT_CHOICES, Notice, PANEL, PageStepper, PagesField, PdfPagePreview, PreviewCard, RangeInput, TextField, fontBytes, pagesFrom, useDebounced, useOnePdf, type FontChoice } from "./shared";

type Kind = "text" | "image";

/** Turn any image into PNG bytes (keeps transparency); JPEGs are passed through. */
async function imageBytes(f: File): Promise<{ bytes: Uint8Array; type: "png" | "jpg" }> {
  if (f.type === "image/jpeg") return { bytes: new Uint8Array(await f.arrayBuffer()), type: "jpg" };
  const bmp = await createImageBitmap(f);
  const c = document.createElement("canvas");
  c.width = bmp.width;
  c.height = bmp.height;
  c.getContext("2d")!.drawImage(bmp, 0, 0);
  bmp.close();
  const blob = await new Promise<Blob>((r, j) => c.toBlob((b) => (b ? r(b) : j(new Error("Couldn't read the image"))), "image/png"));
  return { bytes: new Uint8Array(await blob.arrayBuffer()), type: "png" };
}

export default function WatermarkWorkspace({ tool }: { tool: PdfTool }) {
  const pdf = useOnePdf();
  const job = usePdfJob();
  const [output, setOutput] = useState<Uint8Array | null>(null);
  const [kind, setKind] = useState<Kind>("text");
  const [text, setText] = useState("CONFIDENTIAL");
  const [font, setFont] = useState<FontChoice>("sans-bold");
  const [size, setSize] = useState(64);
  const [color, setColor] = useState("#dc2626");
  const [opacity, setOpacity] = useState(25);
  const [angle, setAngle] = useState(45);
  const [tiled, setTiled] = useState(false);
  const [scale, setScale] = useState(50);
  const [image, setImage] = useState<{ bytes: Uint8Array; type: "png" | "jpg"; name: string } | null>(null);
  const [imgErr, setImgErr] = useState<string | null>(null);
  const [range, setRange] = useState("");
  const [view, setView] = useState(0);
  const [preview, setPreview] = useState<Uint8Array | null>(null);
  const [busy, setBusy] = useState(false);
  const total = pdf.first?.pageCount ?? 0;

  const options = useMemo((): WatermarkOptions => ({ kind, text, fontSize: size, color, opacity: opacity / 100, angle, tiled, imageScale: scale / 100, pages: pagesFrom(range, total) }), [kind, text, size, color, opacity, angle, tiled, scale, range, total]);
  const settled = useDebounced(options, 300);
  const ready = kind === "text" ? !!text.trim() : !!image;
  useEffect(() => setOutput(null), [options, image, font]);

  useEffect(() => {
    let live = true;
    if (!pdf.bytes) return;
    if (!(settled.kind === "text" ? settled.text.trim() : image)) {
      setPreview(pdf.bytes);
      return;
    }
    setBusy(true);
    (async () => {
      try {
        const out = await watermarkPdf(pdf.bytes!, { ...settled, pages: settled.pages && !settled.pages.includes(view) ? [] : [view] }, settled.kind === "text" ? await fontBytes(font) : null, image ?? undefined);
        if (live) setPreview(out);
      } catch {
        if (live) setPreview(pdf.bytes);
      } finally {
        if (live) setBusy(false);
      }
    })();
    return () => {
      live = false;
    };
  }, [settled, pdf.bytes, view, image, font]);

  const run = () =>
    job.start(async (report) => {
      if (!pdf.bytes) throw new Error("Add a PDF first");
      if (options.pages && !options.pages.length) throw new Error("No valid pages in the page range");
      if (!ready) throw new Error(kind === "text" ? "Type the watermark text" : "Choose an image");
      report({ phase: "rebuilding", percent: 30, message: "Adding the watermark…" });
      setOutput(await watermarkPdf(pdf.bytes, options, kind === "text" ? await fontBytes(font) : null, image ?? undefined));
    });

  return (
    <PdfWorkspaceGrid
      left={
        <>
          <PdfDropzone
            onFiles={(list) => {
              pdf.clearFiles();
              pdf.addFiles(list);
              setView(0);
            }}
            acceptAttr={pdf.acceptAttr}
            meta={tool.dropzoneMeta}
            subtitle="The watermark is drawn over each page. The rest of the document stays as it was."
          />
          {pdf.notice && <Notice>{pdf.notice}</Notice>}
          {pdf.first && (
            <div className={PANEL}>
              <FileInspectorCard file={pdf.first} />
              {pdf.first.encrypted && <Notice>This PDF is password-protected. Unlock it first with Unlock PDF.</Notice>}
              <SegmentedControl<Kind> label="Watermark" columns={2} value={kind} onChange={setKind} options={[{ value: "text", label: "Text", hint: "Words such as DRAFT or CONFIDENTIAL" }, { value: "image", label: "Image", hint: "A logo or stamp (PNG keeps transparency)" }]} />
              {kind === "text" ? (
                <div className="grid gap-3 sm:grid-cols-2">
                  <TextField label="Text" value={text} onChange={setText} />
                  <SelectField label="Font" value={font} onChange={(v) => setFont(v as FontChoice)} options={FONT_CHOICES} />
                  <NumberField label="Text size" value={size} min={8} max={300} suffix="pt" onChange={setSize} />
                  <ColorInput label="Colour" value={color} onChange={setColor} />
                </div>
              ) : (
                <div className="flex flex-col gap-3">
                  <label className="flex flex-col gap-1">
                    <span className="font-label-sm text-label-sm text-on-surface-variant uppercase tracking-wider font-semibold">Image</span>
                    <input
                      type="file"
                      accept="image/png,image/jpeg,image/webp,image/gif"
                      className="text-body-sm text-on-surface file:mr-3 file:rounded-full file:border-0 file:bg-surface-container-high file:px-3 file:py-1.5 file:text-on-surface"
                      onChange={async (e) => {
                        const f = e.target.files?.[0];
                        e.target.value = "";
                        if (!f) return;
                        try {
                          setImgErr(null);
                          setImage({ ...(await imageBytes(f)), name: f.name });
                        } catch (err) {
                          setImgErr(err instanceof Error ? err.message : String(err));
                        }
                      }}
                    />
                    {image && <span className="text-label-sm text-outline">{image.name}</span>}
                  </label>
                  {imgErr && <Notice>{imgErr}</Notice>}
                  <RangeInput label="Width" value={scale} min={5} max={100} suffix="% of page" onChange={setScale} />
                </div>
              )}
              <div className="grid gap-3 sm:grid-cols-2">
                <RangeInput label="Opacity" value={opacity} min={5} max={100} suffix="%" onChange={setOpacity} />
                <RangeInput label="Angle" value={angle} min={-90} max={90} suffix="°" onChange={setAngle} />
              </div>
              <ToggleRow checked={tiled} onChange={setTiled} label="Repeat across the whole page" />
              <PagesField value={range} onChange={setRange} total={total} />
              <RunBar
                actionLabel="Add Watermark"
                actionIcon="branding_watermark"
                onRun={run}
                disabled={!pdf.bytes || !ready || !!pdf.first.encrypted}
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
                hint="A watermark can be removed by someone with a PDF editor. For a lasting mark, flatten or print to PDF afterwards."
              />
            </div>
          )}
        </>
      }
      right={
        <>
          {pdf.first && (
            <PreviewCard>
              <PdfPagePreview bytes={preview ?? pdf.bytes} page={view} busy={busy} label={`Page ${view + 1} with the watermark`} />
              {total > 1 && <PageStepper page={view} total={total} onChange={setView} />}
            </PreviewCard>
          )}
          <ResultCard title="Watermarked Output" fileName={`${pdf.first ? baseNameOf(pdf.first.name) : "document"}-watermarked.pdf`} bytes={output} downloadLabel="Download PDF" />
        </>
      }
    />
  );
}
