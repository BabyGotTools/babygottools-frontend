"use client";

/** Merge a scan of the front sides with a scan of the back sides into one PDF in reading order. */
import { useEffect, useState } from "react";
import type { PdfTool } from "@/data/pdfToolTypes";
import PdfWorkspaceGrid from "../../components/PdfWorkspaceGrid";
import PdfDropzone from "../../components/PdfDropzone";
import FileInspectorCard from "../../components/FileInspectorCard";
import ResultCard from "../../components/ResultCard";
import RunBar from "../../components/RunBar";
import { ToggleRow } from "../../components/PdfControls";
import { usePdfJob } from "../../components/usePdfJob";
import { baseNameOf } from "../../engines/convertShared";
import { getToolkit } from "../../engines/pdfStudio";
import { interleavePdf } from "../../engines/pages";
import { Notice, PANEL, PageStepper, PdfPagePreview, PreviewCard, useOnePdf } from "./shared";

function Side({ label, pdf, subtitle, meta }: { label: string; pdf: ReturnType<typeof useOnePdf>; subtitle: string; meta: string }) {
  return (
    <div className={PANEL}>
      <div className="font-headline-sm text-headline-sm text-on-surface font-bold">{label}</div>
      {pdf.first ? (
        <>
          <FileInspectorCard
            file={pdf.first}
            extra={
              <button type="button" onClick={() => pdf.clearFiles()} className="self-start rounded-full bg-surface-container-low px-3 py-1.5 text-label-sm font-label-sm text-on-surface hover:bg-surface-container">
                Change file
              </button>
            }
          />
          {pdf.first.encrypted && <Notice>This PDF is password-protected. Unlock it first with Unlock PDF.</Notice>}
        </>
      ) : (
        <PdfDropzone compact onFiles={(l) => pdf.addFiles(l)} acceptAttr={pdf.acceptAttr} meta={meta} title={`Drop the ${label.toLowerCase()} PDF`} subtitle={subtitle} />
      )}
      {pdf.notice && <Notice>{pdf.notice}</Notice>}
    </div>
  );
}

export default function InterleaveWorkspace({ tool }: { tool: PdfTool }) {
  const fronts = useOnePdf();
  const backs = useOnePdf();
  const job = usePdfJob();
  const [reversed, setReversed] = useState(true);
  const [output, setOutput] = useState<Uint8Array | null>(null);
  const [view, setView] = useState(0);
  const nf = fronts.first?.pageCount ?? 0;
  const nb = backs.first?.pageCount ?? 0;
  useEffect(() => {
    setOutput(null);
    setView(0);
  }, [fronts.bytes, backs.bytes, reversed]);

  const both = !!fronts.bytes && !!backs.bytes;
  const locked = !!fronts.first?.encrypted || !!backs.first?.encrypted;
  const mismatch = both && nf && nb && nf !== nb ? `The fronts have ${nf} pages and the backs ${nb}. The extra pages go at the end; check that no sheet was skipped.` : null;

  const run = () =>
    job.start(async (report) => {
      if (!fronts.bytes || !backs.bytes) throw new Error("Add both PDFs first");
      report({ phase: "rebuilding", percent: 40, message: "Putting the pages in order…" });
      setOutput(await interleavePdf(await getToolkit(), fronts.bytes, backs.bytes, reversed));
    });

  const order = Array.from({ length: Math.max(nf, nb) }, (_, i) => [i < nf ? `F${i + 1}` : null, i < nb ? `B${reversed ? nb - i : i + 1}` : null]).flat().filter(Boolean);

  return (
    <PdfWorkspaceGrid
      left={
        <>
          <Side label="Fronts" pdf={fronts} subtitle="The scan of the front sides, first sheet on top." meta={tool.dropzoneMeta} />
          <Side label="Backs" pdf={backs} subtitle="The scan of the back sides, from the same stack turned over." meta={tool.dropzoneMeta} />
          {(fronts.first || backs.first) && (
            <div className={PANEL}>
              <ToggleRow checked={reversed} onChange={setReversed} label="Backs were scanned last page first" hint="Usual when you turn the whole stack over. Turn off if the back scan starts with sheet 1." />
              {mismatch && <Notice tone="info">{mismatch}</Notice>}
              <RunBar
                actionLabel="Merge Scans"
                actionIcon="call_merge"
                onRun={run}
                disabled={!both || locked}
                running={job.running}
                progress={job.state.progress}
                message={job.state.message}
                error={job.state.error}
                onReset={() => {
                  fronts.clearFiles();
                  backs.clearFiles();
                  setOutput(null);
                  job.reset();
                }}
                hint="Bookmarks and links from the fronts are kept."
              />
            </div>
          )}
        </>
      }
      right={
        <>
          {both && (
            <PreviewCard title={output ? "Merged Result" : "New Page Order"}>
              <p className="text-body-sm text-on-surface-variant break-words">
                <span className="font-semibold text-on-surface">{order.length} pages: </span>
                {order.slice(0, 40).join(", ")}
                {order.length > 40 ? ", …" : ""}
                <span className="block mt-1 text-label-sm text-outline">F = front scan page, B = back scan page.</span>
              </p>
              {output && (
                <>
                  <PdfPagePreview bytes={output} page={view} label={`Page ${view + 1} of the merged PDF`} maxHeight={480} />
                  <PageStepper page={view} total={order.length} onChange={setView} />
                </>
              )}
            </PreviewCard>
          )}
          <ResultCard title="Merged Scan" fileName={`${fronts.first ? baseNameOf(fronts.first.name) : "scan"}-merged.pdf`} bytes={output} downloadLabel="Download PDF" />
        </>
      }
    />
  );
}
