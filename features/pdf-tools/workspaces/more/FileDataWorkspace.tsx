"use client";

/** Tools that read and change what's stored alongside the pages: properties, attached files and images. */
import { useEffect, useMemo, useState } from "react";
import type { PdfTool } from "@/data/pdfToolTypes";
import Icon from "@/components/common/Icon";
import PdfWorkspaceGrid from "../../components/PdfWorkspaceGrid";
import PdfDropzone from "../../components/PdfDropzone";
import FileInspectorCard from "../../components/FileInspectorCard";
import ResultCard from "../../components/ResultCard";
import RunBar from "../../components/RunBar";
import { ToggleRow } from "../../components/PdfControls";
import { usePdfJob } from "../../components/usePdfJob";
import { baseNameOf } from "../../engines/convertShared";
import { formatBytes } from "../../engines/convertFrom/convertFromUtils";
import { getToolkit } from "../../engines/pdfStudio";
import { bundleZip } from "../../engines/zip";
import * as ins from "../../engines/inspect";
import { Notice, PANEL, TextField, useOnePdf } from "./shared";
import { CHECKER_STYLE } from "@/features/kit/images/components/shared";
import { Card, Stats, pageList } from "./InspectWorkspace";

const save = (bytes: Uint8Array | Blob, name: string, type = "application/octet-stream") => {
  const url = URL.createObjectURL(bytes instanceof Blob ? bytes : new Blob([bytes.slice()], { type }));
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
};

function Left({ tool, pdf, subtitle, children }: { tool: PdfTool; pdf: ReturnType<typeof useOnePdf>; subtitle: string; children?: React.ReactNode }) {
  return (
    <>
      <PdfDropzone
        onFiles={(list) => {
          pdf.clearFiles();
          pdf.addFiles(list);
        }}
        acceptAttr={pdf.acceptAttr}
        meta={tool.dropzoneMeta}
        subtitle={subtitle}
      />
      {pdf.notice && <Notice>{pdf.notice}</Notice>}
      {pdf.first && (
        <div className={PANEL}>
          <FileInspectorCard file={pdf.first} />
          {pdf.first.encrypted && <Notice>This PDF is password-protected. Unlock it first with Unlock PDF.</Notice>}
          {children}
        </div>
      )}
    </>
  );
}

/* --------------------------------- metadata --------------------------------- */

const FIELDS: [keyof ins.Metadata, string, string?][] = [
  ["title", "Title", "Shown in the browser tab and in search results"],
  ["author", "Author"],
  ["subject", "Subject"],
  ["keywords", "Keywords", "Separate with commas"],
  ["creator", "Created with", "The app that made the original document"],
  ["producer", "PDF producer", "The app that wrote the PDF"],
];

export function MetadataEditor({ tool }: { tool: PdfTool }) {
  const pdf = useOnePdf();
  const job = usePdfJob();
  const [orig, setOrig] = useState<ins.Metadata | null>(null);
  const [m, setM] = useState<ins.Metadata | null>(null);
  const [standards, setStandards] = useState<string[]>([]);
  const [hasXmp, setHasXmp] = useState(false);
  const [dropXmp, setDropXmp] = useState(true);
  const [stripAll, setStripAll] = useState(false);
  const [output, setOutput] = useState<Uint8Array | null>(null);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    let on = true;
    setM(null);
    setOrig(null);
    setOutput(null);
    setErr(null);
    if (!pdf.bytes || pdf.first?.encrypted) return;
    ins
      .openForInspect(pdf.bytes)
      .then((d) => {
        if (!on) return;
        const meta = ins.readMetadata(d);
        const xmp = ins.xmpText(d);
        const std = ins.standardsFromXmp(xmp);
        setOrig(meta);
        setM(meta);
        setHasXmp(!!xmp);
        setStandards(std);
        setDropXmp(!std.some((s) => s.startsWith("PDF/A")));
      })
      .catch((e) => on && setErr(e instanceof Error ? e.message : String(e)));
    return () => {
      on = false;
    };
  }, [pdf.bytes, pdf.first?.encrypted]);
  useEffect(() => setOutput(null), [m, dropXmp, stripAll]);

  const changed = !!m && !!orig && (stripAll || JSON.stringify(m) !== JSON.stringify(orig) || (hasXmp && dropXmp));
  const set = (k: keyof ins.Metadata, v: string) => setM((x) => (x ? { ...x, [k]: v } : x));

  return (
    <PdfWorkspaceGrid
      left={
        <Left tool={tool} pdf={pdf} subtitle="Edit the title, author, subject and keywords stored in a PDF, or wipe them all.">
          {err && <Notice>{err}</Notice>}
          {m && (
            <>
              <ToggleRow checked={stripAll} onChange={setStripAll} label="Remove all properties" hint="Clears every field below, including the dates and app names" />
              <div className={`grid gap-3 sm:grid-cols-2 ${stripAll ? "opacity-50 pointer-events-none" : ""}`}>
                {FIELDS.map(([k, label, hint]) => (
                  <TextField key={k} label={label} value={m[k]} onChange={(v) => set(k, v)} hint={hint} disabled={stripAll} />
                ))}
                <TextField type="datetime-local" label="Created" value={m.created} onChange={(v) => set("created", v)} disabled={stripAll} />
                <TextField type="datetime-local" label="Modified" value={m.modified} onChange={(v) => set("modified", v)} disabled={stripAll} />
              </div>
              {hasXmp && (
                <ToggleRow
                  checked={dropXmp || stripAll}
                  disabled={stripAll}
                  onChange={setDropXmp}
                  label="Also remove the XMP copy"
                  hint={standards.some((s) => s.startsWith("PDF/A")) ? `This file claims ${standards.join(", ")}, which needs XMP. Keep it on only if you don't need PDF/A.` : "Some apps read this second copy first and would keep showing the old values"}
                />
              )}
              <RunBar
                actionLabel="Save Properties"
                actionIcon="save"
                disabled={!changed}
                onRun={() =>
                  job.start(async (report) => {
                    if (!pdf.bytes || !m) throw new Error("Add a PDF first");
                    report({ phase: "rebuilding", percent: 40, message: "Saving…" });
                    setOutput(await ins.writeMetadata(pdf.bytes, m, { dropXmp, stripAll }));
                  })
                }
                running={job.running}
                progress={job.state.progress}
                message={job.state.message}
                error={job.state.error}
                onReset={() => {
                  pdf.clearFiles();
                  job.reset();
                }}
                hint="Only the properties change. Pages, fonts and images are written back as they were."
              />
            </>
          )}
        </Left>
      }
      right={
        <>
          {orig && (
            <Card title="Stored Now" icon="info">
              <Stats items={[...FIELDS.map(([k, l]) => [l, orig[k] || "–"] as [string, string]), ["Created", orig.created.replace("T", " ") || "–"], ["Modified", orig.modified.replace("T", " ") || "–"], ["XMP metadata", hasXmp ? `Yes${standards.length ? ` (${standards.join(", ")})` : ""}` : "No"]]} />
            </Card>
          )}
          <ResultCard title="Updated PDF" fileName={`${pdf.first ? baseNameOf(pdf.first.name) : "document"}${stripAll ? "-clean" : ""}.pdf`} bytes={output} downloadLabel="Download PDF" />
        </>
      }
    />
  );
}

/* -------------------------------- attachments -------------------------------- */

interface Att {
  name: string;
  filename?: string;
  description?: string;
}

export function Attachments({ tool }: { tool: PdfTool }) {
  const pdf = useOnePdf();
  const job = usePdfJob();
  const [list, setList] = useState<Att[] | null>(null);
  const [removed, setRemoved] = useState<Set<string>>(new Set());
  const [added, setAdded] = useState<File[]>([]);
  const [output, setOutput] = useState<Uint8Array | null>(null);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    let on = true;
    setList(null);
    setRemoved(new Set());
    setAdded([]);
    setErr(null);
    if (!pdf.bytes || pdf.first?.encrypted) return;
    getToolkit()
      .then((tk) => tk.listAttachments(pdf.bytes!))
      .then((l) => on && setList(l))
      .catch((e) => on && setErr(e instanceof Error ? e.message : String(e)));
    return () => {
      on = false;
    };
  }, [pdf.bytes, pdf.first?.encrypted]);
  useEffect(() => setOutput(null), [removed, added]);

  const download = async (a: Att) => {
    const tk = await getToolkit();
    save(await tk.getAttachment(pdf.bytes!, { name: a.name }), a.filename || a.name);
  };
  const downloadAll = async () => {
    const tk = await getToolkit();
    const entries = await Promise.all((list ?? []).map(async (a) => ({ name: a.filename || a.name, bytes: await tk.getAttachment(pdf.bytes!, { name: a.name }) })));
    save(bundleZip(entries), `${baseNameOf(pdf.first!.name)}-attachments.zip`, "application/zip");
  };
  const changed = removed.size > 0 || added.length > 0;
  const names = new Set((list ?? []).filter((a) => !removed.has(a.name)).map((a) => a.name));

  return (
    <PdfWorkspaceGrid
      left={
        <Left tool={tool} pdf={pdf} subtitle="See the files attached inside a PDF, save them, remove them or attach new ones.">
          {err && <Notice>{err}</Notice>}
          {list && (
            <>
              <label className="flex flex-col gap-1">
                <span className="font-label-sm text-label-sm text-on-surface-variant uppercase tracking-wider font-semibold">Attach files</span>
                <input
                  type="file"
                  multiple
                  className="text-body-sm text-on-surface file:mr-3 file:rounded-full file:border-0 file:bg-surface-container-high file:px-3 file:py-1.5 file:text-on-surface"
                  onChange={(e) => {
                    const files = Array.from(e.target.files ?? []);
                    e.target.value = "";
                    setAdded((a) => [...a, ...files.filter((f) => !a.some((x) => x.name === f.name))]);
                  }}
                />
                <span className="text-label-sm text-outline">Any file type: spreadsheets, source files, images. A file with the same name as an existing attachment replaces it.</span>
              </label>
              {added.length > 0 && (
                <ul className="flex flex-col gap-1">
                  {added.map((f) => (
                    <li key={f.name} className="flex items-center justify-between gap-2 rounded-md bg-surface-container-low px-2.5 py-1.5 text-body-sm">
                      <span className="min-w-0 break-all">
                        <Icon name="add" size={16} className="text-primary align-middle mr-1" />
                        {f.name} <span className="text-on-surface-variant">({formatBytes(f.size)})</span>
                      </span>
                      <button type="button" className="h-8 w-8 shrink-0 rounded-full inline-flex items-center justify-center hover:bg-surface-container" aria-label={`Don't attach ${f.name}`} onClick={() => setAdded((a) => a.filter((x) => x !== f))}>
                        <Icon name="close" size={16} />
                      </button>
                    </li>
                  ))}
                </ul>
              )}
              <RunBar
                actionLabel="Save Changes"
                actionIcon="attach_file"
                disabled={!changed}
                onRun={() =>
                  job.start(async (report) => {
                    if (!pdf.bytes) throw new Error("Add a PDF first");
                    const tk = await getToolkit();
                    let out = pdf.bytes;
                    for (const n of removed) out = await tk.removeAttachment(out, { name: n });
                    for (const [i, f] of added.entries()) {
                      report({ phase: "rebuilding", percent: 20 + (60 * i) / added.length, message: `Attaching ${f.name}…` });
                      if (names.has(f.name)) out = await tk.removeAttachment(out, { name: f.name });
                      out = await tk.addAttachment(out, { name: f.name, data: new Uint8Array(await f.arrayBuffer()), mimeType: f.type || undefined });
                    }
                    setOutput(out);
                  })
                }
                running={job.running}
                progress={job.state.progress}
                message={job.state.message}
                error={job.state.error}
                onReset={() => {
                  pdf.clearFiles();
                  job.reset();
                }}
                hint="Attachments travel inside the PDF. Most PDF readers show them in a paperclip panel."
              />
            </>
          )}
        </Left>
      }
      right={
        <>
          {list && (
            <Card title={`Attached Files (${list.length})`} icon="attach_file" action={list.length > 1 && <button type="button" onClick={downloadAll} className="inline-flex items-center gap-1.5 rounded-full bg-surface-container-low px-3 py-1.5 text-label-sm font-label-sm text-on-surface hover:bg-surface-container"><Icon name="folder_zip" size={16} />Save all (ZIP)</button>}>
              {!list.length && <p className="text-body-sm text-on-surface-variant">This PDF has no attached files.</p>}
              <ul className="flex flex-col gap-1.5">
                {list.map((a) => {
                  const gone = removed.has(a.name);
                  return (
                    <li key={a.name} className={`flex items-center gap-2 rounded-md bg-surface-container-low px-2.5 py-2 ${gone ? "opacity-50" : ""}`}>
                      <Icon name="draft" size={20} className="text-on-surface-variant shrink-0" />
                      <span className="flex-1 min-w-0">
                        <span className={`block text-body-sm text-on-surface break-all ${gone ? "line-through" : ""}`}>{a.filename || a.name}</span>
                        {a.description && <span className="block text-label-sm text-on-surface-variant">{a.description}</span>}
                      </span>
                      <button type="button" onClick={() => download(a)} disabled={gone} className="h-8 w-8 rounded-full inline-flex items-center justify-center hover:bg-surface-container disabled:opacity-40" aria-label={`Save ${a.filename || a.name}`}>
                        <Icon name="download" size={18} />
                      </button>
                      <button
                        type="button"
                        onClick={() => setRemoved((s) => { const n = new Set(s); if (gone) n.delete(a.name); else n.add(a.name); return n; })}
                        className="h-8 w-8 rounded-full inline-flex items-center justify-center hover:bg-surface-container"
                        aria-label={gone ? `Keep ${a.filename || a.name}` : `Remove ${a.filename || a.name}`}
                      >
                        <Icon name={gone ? "undo" : "delete"} size={18} />
                      </button>
                    </li>
                  );
                })}
              </ul>
            </Card>
          )}
          <ResultCard title="Updated PDF" fileName={`${pdf.first ? baseNameOf(pdf.first.name) : "document"}-attachments.pdf`} bytes={output} downloadLabel="Download PDF" />
        </>
      }
    />
  );
}

/* ------------------------------- extract images ------------------------------- */

interface Shown {
  info: ins.ImageInfo;
  /** Blob to save, and its extension. */
  blob: Blob | null;
  ext: string;
  url: string | null;
  note?: string;
}

async function toBlob(x: ins.Extracted): Promise<{ blob: Blob | null; ext: string; previewable: boolean; note?: string }> {
  if (x.kind === "jpeg") return { blob: new Blob([x.bytes.slice()], { type: "image/jpeg" }), ext: "jpg", previewable: true };
  if (x.kind === "jp2") return { blob: new Blob([x.bytes.slice()], { type: "image/jp2" }), ext: "jp2", previewable: false, note: "JPEG 2000: saved as-is, browsers can't preview it" };
  if (x.kind === "unsupported") return { blob: null, ext: "", previewable: false, note: x.reason };
  const c = document.createElement("canvas");
  c.width = x.width;
  c.height = x.height;
  c.getContext("2d")!.putImageData(new ImageData(new Uint8ClampedArray(x.data), x.width, x.height), 0, 0);
  const blob = await new Promise<Blob | null>((r) => c.toBlob(r, "image/png"));
  return { blob, ext: "png", previewable: true };
}

export function ExtractImages({ tool }: { tool: PdfTool }) {
  const pdf = useOnePdf();
  const [shown, setShown] = useState<Shown[] | null>(null);
  const [minSize, setMinSize] = useState(true);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    let on = true;
    const urls: string[] = [];
    setShown(null);
    setErr(null);
    if (!pdf.bytes || pdf.first?.encrypted) return;
    (async () => {
      try {
        const doc = await ins.openForInspect(pdf.bytes!);
        const list = ins.listImages(doc).sort((a, b) => a.pages[0] - b.pages[0]);
        const out: Shown[] = [];
        for (const info of list) {
          const b = await toBlob(ins.extractImage(doc, info.ref));
          const url = b.blob && b.previewable ? URL.createObjectURL(b.blob) : null;
          if (url) urls.push(url);
          out.push({ info, blob: b.blob, ext: b.ext, url, note: b.note });
          if (!on) return;
        }
        setShown(out);
      } catch (e) {
        if (on) setErr(e instanceof Error ? e.message : String(e));
      }
    })();
    return () => {
      on = false;
      urls.forEach((u) => URL.revokeObjectURL(u));
    };
  }, [pdf.bytes, pdf.first?.encrypted]);

  const visible = useMemo(() => (shown ?? []).filter((s) => !minSize || s.info.width * s.info.height >= 64 * 64), [shown, minSize]);
  const base = pdf.first ? baseNameOf(pdf.first.name) : "pdf";
  const fileName = (s: Shown, i: number) => `${base}-p${s.info.pages[0]}-${i + 1}.${s.ext}`;
  const saveAll = async () => {
    const entries = await Promise.all(visible.filter((s) => s.blob).map(async (s, i) => ({ name: fileName(s, i), bytes: new Uint8Array(await s.blob!.arrayBuffer()) })));
    save(bundleZip(entries, { level: 0 }), `${base}-images.zip`, "application/zip");
  };

  return (
    <PdfWorkspaceGrid
      left={
        <Left tool={tool} pdf={pdf} subtitle="Pull out every picture in a PDF at its original quality: JPEGs exactly as stored, others as PNG.">
          {err && <Notice>{err}</Notice>}
          {!shown && pdf.bytes && !err && !pdf.first?.encrypted && <p className="text-body-sm text-on-surface-variant">Finding images…</p>}
          {shown && (
            <>
              <Stats items={[["Images found", shown.length], ["Shown", visible.length], ["Total size", formatBytes(visible.reduce((s, x) => s + x.info.bytes, 0))]]} />
              <ToggleRow checked={minSize} onChange={setMinSize} label="Hide tiny images" hint="Skips icons, bullets and lines under 64 × 64 px" />
              <button type="button" onClick={saveAll} disabled={!visible.some((s) => s.blob)} className="self-start inline-flex items-center gap-2 rounded-full bg-primary px-5 py-2.5 text-on-primary font-label-md text-label-md disabled:opacity-40">
                <Icon name="folder_zip" size={18} />
                Download all ({visible.filter((s) => s.blob).length}) as ZIP
              </button>
              <p className="text-label-sm text-outline">Images are taken from the file, not screenshotted, so they keep their real resolution. A picture used on several pages is listed once.</p>
            </>
          )}
        </Left>
      }
      right={
        shown && (
          <Card title="Images" icon="image">
            {!visible.length && <p className="text-body-sm text-on-surface-variant">{shown.length ? "Only tiny images; turn off “Hide tiny images” to see them." : "No images in this PDF. If the pages are scans, each page is usually one image: try PDF to JPG instead."}</p>}
            <ul className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              {visible.map((s, i) => (
                <li key={s.info.ref} className="flex flex-col gap-1.5 rounded-lg bg-surface-container-low p-2 min-w-0">
                  <div className="aspect-square rounded-md flex items-center justify-center overflow-hidden" style={CHECKER_STYLE}>
                    {s.url ? <img src={s.url} alt={`Image ${i + 1} from page ${s.info.pages[0]}`} className="max-h-full max-w-full object-contain" /> : <Icon name="hide_image" size={32} className="text-outline" />}
                  </div>
                  <span className="text-label-sm text-on-surface tabular-nums">{s.info.width} × {s.info.height} · {s.ext ? s.ext.toUpperCase() : "—"}</span>
                  <span className="text-label-sm text-on-surface-variant">Page {pageList(s.info.pages)} · {formatBytes(s.info.bytes)}</span>
                  {s.note && <span className="text-label-sm text-outline">{s.note}</span>}
                  {s.blob && (
                    <button type="button" onClick={() => save(s.blob!, fileName(s, i))} className="mt-auto inline-flex items-center justify-center gap-1 rounded-full bg-surface-container-high px-3 py-1.5 text-label-sm font-label-sm text-on-surface hover:bg-surface-container-highest">
                      <Icon name="download" size={16} />
                      Save
                    </button>
                  )}
                </li>
              ))}
            </ul>
          </Card>
        )
      }
    />
  );
}

