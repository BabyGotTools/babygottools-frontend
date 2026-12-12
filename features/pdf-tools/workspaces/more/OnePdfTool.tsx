"use client";

/**
 * Shell for a one-PDF tool whose output is a PDF: drop a file, set options, see the real output page by page,
 * download. The preview is the actual output (built after the options settle), and the download reuses it when
 * nothing changed since.
 */
import { useEffect, useRef, useState, type ReactNode } from "react";
import type { PdfTool } from "@/data/pdfToolTypes";
import PdfWorkspaceGrid from "../../components/PdfWorkspaceGrid";
import PdfDropzone from "../../components/PdfDropzone";
import FileInspectorCard from "../../components/FileInspectorCard";
import ResultCard from "../../components/ResultCard";
import RunBar from "../../components/RunBar";
import { usePdfJob } from "../../components/usePdfJob";
import { baseNameOf } from "../../engines/convertShared";
import { Notice, PANEL, PageStepper, PdfPagePreview, PreviewCard, useDebounced, useOnePdf } from "./shared";

export interface OnePdfToolProps {
  tool: PdfTool;
  pdf: ReturnType<typeof useOnePdf>;
  subtitle: string;
  /** Settings the output depends on; a change rebuilds the preview after a short pause. */
  settings: unknown;
  /** Build the output from the input bytes with the current settings. */
  build: (bytes: Uint8Array) => Promise<Uint8Array>;
  /** Why the tool can't run yet (shown under the controls), or null. */
  blocker?: string | null;
  controls: ReactNode;
  actionLabel: string;
  actionIcon: string;
  hint?: string;
  suffix: string;
  resultTitle: string;
  /** Extra lines under the preview, e.g. a summary of the new page order. */
  previewFooter?: (output: Uint8Array | null, pages: number) => ReactNode;
  /** Show the live preview (off for tools where only the order changes). */
  livePreview?: boolean;
}

async function countPages(bytes: Uint8Array) {
  const { PDFDocument } = await import("pdf-lib");
  return (await PDFDocument.load(bytes, { updateMetadata: false })).getPageCount();
}

export default function OnePdfTool(p: OnePdfToolProps) {
  const { pdf } = p;
  const job = usePdfJob();
  const [output, setOutput] = useState<Uint8Array | null>(null);
  const [preview, setPreview] = useState<{ key: string; bytes: Uint8Array; pages: number } | null>(null);
  const [busy, setBusy] = useState(false);
  const [previewErr, setPreviewErr] = useState<string | null>(null);
  const [view, setView] = useState(0);
  const key = JSON.stringify(p.settings);
  const settled = useDebounced(key, 350);
  const build = useRef(p.build);
  build.current = p.build;
  const live = p.livePreview !== false;

  useEffect(() => setOutput(null), [key, pdf.bytes]);
  useEffect(() => setView(0), [pdf.bytes]);

  useEffect(() => {
    let on = true;
    if (!pdf.bytes || !live || p.blocker || pdf.first?.encrypted) {
      setPreview(null);
      return;
    }
    setBusy(true);
    (async () => {
      try {
        const bytes = await build.current(pdf.bytes!);
        const pages = await countPages(bytes);
        if (on) {
          setPreview({ key: settled, bytes, pages });
          setPreviewErr(null);
        }
      } catch (e) {
        if (on) {
          setPreview(null);
          setPreviewErr(e instanceof Error ? e.message : String(e));
        }
      } finally {
        if (on) setBusy(false);
      }
    })();
    return () => {
      on = false;
    };
  }, [settled, pdf.bytes, live, p.blocker, pdf.first?.encrypted]);

  const run = () =>
    job.start(async (report) => {
      if (!pdf.bytes) throw new Error("Add a PDF first");
      if (p.blocker) throw new Error(p.blocker);
      if (preview && preview.key === key) {
        setOutput(preview.bytes);
        return;
      }
      report({ phase: "rebuilding", percent: 30, message: "Working on the pages…" });
      setOutput(await build.current(pdf.bytes));
    });

  const pages = preview?.pages ?? pdf.first?.pageCount ?? 0;
  const shown = Math.min(view, Math.max(0, pages - 1));

  return (
    <PdfWorkspaceGrid
      left={
        <>
          <PdfDropzone
            onFiles={(list) => {
              pdf.clearFiles();
              pdf.addFiles(list);
            }}
            acceptAttr={pdf.acceptAttr}
            meta={p.tool.dropzoneMeta}
            subtitle={p.subtitle}
          />
          {pdf.notice && <Notice>{pdf.notice}</Notice>}
          {pdf.first && (
            <div className={PANEL}>
              <FileInspectorCard file={pdf.first} />
              {pdf.first.encrypted && <Notice>This PDF is password-protected. Unlock it first with Unlock PDF.</Notice>}
              {p.controls}
              {p.blocker && <Notice tone="info">{p.blocker}</Notice>}
              <RunBar
                actionLabel={p.actionLabel}
                actionIcon={p.actionIcon}
                onRun={run}
                disabled={!pdf.bytes || !!p.blocker || !!pdf.first.encrypted}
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
                hint={p.hint}
              />
            </div>
          )}
        </>
      }
      right={
        <>
          {pdf.first && live && (
            <PreviewCard>
              {previewErr ? (
                <Notice>{previewErr}</Notice>
              ) : (
                <>
                  <PdfPagePreview bytes={preview?.bytes ?? null} page={shown} busy={busy} label={`Page ${shown + 1} of the result`} />
                  {!preview && busy && <p className="text-center text-body-sm text-on-surface-variant">Building the preview…</p>}
                  {pages > 1 && <PageStepper page={shown} total={pages} onChange={setView} />}
                </>
              )}
              {p.previewFooter?.(preview?.bytes ?? null, pages)}
            </PreviewCard>
          )}
          {pdf.first && !live && p.previewFooter && <PreviewCard title="New Page Order">{p.previewFooter(null, pages)}</PreviewCard>}
          <ResultCard title={p.resultTitle} fileName={`${pdf.first ? baseNameOf(pdf.first.name) : "document"}-${p.suffix}.pdf`} bytes={output} downloadLabel="Download PDF" />
        </>
      }
    />
  );
}
