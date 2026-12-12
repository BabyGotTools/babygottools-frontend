"use client";

/** Read-only reports: structure, fonts, colour spaces, version, page sizes, file size and word count. */
import { useEffect, useMemo, useState, type ReactNode } from "react";
import type { PDFDocument } from "pdf-lib";
import type { PdfTool } from "@/data/pdfToolTypes";
import Icon from "@/components/common/Icon";
import PdfWorkspaceGrid from "../../components/PdfWorkspaceGrid";
import PdfDropzone from "../../components/PdfDropzone";
import FileInspectorCard from "../../components/FileInspectorCard";
import { SegmentedControl } from "../../components/PdfControls";
import { formatBytes } from "../../engines/convertFrom/convertFromUtils";
import { getPdfjs } from "../../engines/pdfRender";
import * as ins from "../../engines/inspect";
import { Notice, PANEL, useOnePdf } from "./shared";

/* ------------------------------- shared pieces ------------------------------- */

type Ctx = { doc: PDFDocument; bytes: Uint8Array; name: string };

function useInspected(bytes: Uint8Array | null) {
  const [doc, setDoc] = useState<PDFDocument | null>(null);
  const [err, setErr] = useState<string | null>(null);
  useEffect(() => {
    let on = true;
    setDoc(null);
    setErr(null);
    if (!bytes) return;
    ins
      .openForInspect(bytes)
      .then((d) => on && setDoc(d))
      .catch((e) => on && setErr(e instanceof Error ? e.message : String(e)));
    return () => {
      on = false;
    };
  }, [bytes]);
  return { doc, err };
}

const H = "font-headline-sm text-headline-sm text-on-surface font-bold flex items-center gap-2";

export function Card({ title, icon, children, action }: { title: string; icon: string; children: ReactNode; action?: ReactNode }) {
  return (
    <section className={PANEL}>
      <div className="flex items-center justify-between gap-2">
        <h2 className={H}>
          <Icon name={icon} size={20} className="text-primary" />
          {title}
        </h2>
        {action}
      </div>
      {children}
    </section>
  );
}

export function Stats({ items }: { items: [string, ReactNode][] }) {
  return (
    <dl className="grid grid-cols-2 sm:grid-cols-3 gap-2">
      {items.map(([k, v]) => (
        <div key={k} className="rounded-lg bg-surface-container-low px-3 py-2 min-w-0">
          <dt className="text-label-sm font-label-sm text-on-surface-variant">{k}</dt>
          <dd className="text-body-md font-semibold text-on-surface break-words">{v}</dd>
        </div>
      ))}
    </dl>
  );
}

export function Table({ head, rows, empty = "Nothing found." }: { head: string[]; rows: ReactNode[][]; empty?: string }) {
  if (!rows.length) return <p className="text-body-sm text-on-surface-variant">{empty}</p>;
  return (
    <div className="overflow-x-auto -mx-1">
      <table className="w-full text-body-sm text-left border-collapse">
        <thead>
          <tr className="text-label-sm text-on-surface-variant">
            {head.map((h) => (
              <th key={h} className="px-2 py-1.5 font-semibold whitespace-nowrap border-b border-outline-variant/40">
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={i} className="border-b border-outline-variant/20 align-top">
              {r.map((c, j) => (
                <td key={j} className="px-2 py-1.5 text-on-surface">
                  {c}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export const Yes = ({ ok, yes = "Yes", no = "No" }: { ok: boolean; yes?: string; no?: string }) => (
  <span className={`inline-flex items-center gap-1 whitespace-nowrap ${ok ? "text-primary" : "text-error"}`}>
    <Icon name={ok ? "check_circle" : "cancel"} size={16} />
    {ok ? yes : no}
  </span>
);

/** Page list "1-3, 7" from page numbers. */
export function pageList(pages: number[]): string {
  const s = [...pages].sort((a, b) => a - b);
  const out: string[] = [];
  for (let i = 0; i < s.length; i++) {
    let j = i;
    while (j + 1 < s.length && s[j + 1] === s[j] + 1) j++;
    out.push(j > i ? `${s[i]}-${s[j]}` : `${s[i]}`);
    i = j;
  }
  return out.length > 12 ? `${out.slice(0, 12).join(", ")}, …` : out.join(", ");
}

function CopyButton({ text }: { text: () => string }) {
  const [done, setDone] = useState(false);
  return (
    <button
      type="button"
      className="inline-flex items-center gap-1.5 rounded-full bg-surface-container-low px-3 py-1.5 text-label-sm font-label-sm text-on-surface hover:bg-surface-container"
      onClick={async () => {
        await navigator.clipboard.writeText(text());
        setDone(true);
        setTimeout(() => setDone(false), 1500);
      }}
    >
      <Icon name={done ? "check" : "content_copy"} size={16} />
      {done ? "Copied" : "Copy report"}
    </button>
  );
}

/** Dropzone + file card on the left, the report on the right. */
function InspectShell({ tool, subtitle, render, left }: { tool: PdfTool; subtitle: string; render: (c: Ctx) => ReactNode; left?: (c: Ctx) => ReactNode }) {
  const pdf = useOnePdf();
  const { doc, err } = useInspected(pdf.bytes);
  const ctx = doc && pdf.bytes && pdf.first ? { doc, bytes: pdf.bytes, name: pdf.first.name } : null;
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
            meta={tool.dropzoneMeta}
            subtitle={subtitle}
          />
          {pdf.notice && <Notice>{pdf.notice}</Notice>}
          {pdf.first && (
            <div className={PANEL}>
              <FileInspectorCard file={pdf.first} />
              {err && <Notice>This PDF couldn&apos;t be read: {err}</Notice>}
              {!ctx && !err && <p className="text-body-sm text-on-surface-variant">Reading the file…</p>}
              {ctx && left?.(ctx)}
            </div>
          )}
        </>
      }
      right={ctx ? <div className="flex flex-col gap-space-md">{render(ctx)}</div> : null}
    />
  );
}

/* --------------------------------- structure --------------------------------- */

function TreeRow({ doc, path, node, depth }: { doc: PDFDocument; path: string[]; node: ins.TreeNode; depth: number }) {
  const [open, setOpen] = useState(depth === 0 && node.key === "Root");
  const here = [...path, node.key];
  const canOpen = node.childCount > 0 && depth < 40;
  const preview = open && node.kind === "stream" ? ins.streamPreview(doc, here) : null;
  return (
    <li>
      <button
        type="button"
        disabled={!canOpen}
        onClick={() => setOpen((v) => !v)}
        className="w-full flex items-start gap-1 rounded px-1 py-0.5 text-left hover:bg-surface-container-low disabled:hover:bg-transparent"
        style={{ paddingLeft: 4 + depth * 14 }}
        aria-expanded={canOpen ? open : undefined}
      >
        <Icon name={canOpen ? (open ? "expand_more" : "chevron_right") : "remove"} size={16} className={`mt-0.5 shrink-0 ${canOpen ? "text-on-surface-variant" : "text-outline-variant"}`} />
        <span className="font-mono text-label-sm min-w-0 break-all">
          <span className="text-primary font-semibold">/{node.key}</span> <span className="text-on-surface-variant">{node.summary}</span>
        </span>
      </button>
      {open && (
        <>
          <ul>
            {ins.childrenAt(doc, here).map((c) => (
              <TreeRow key={c.key} doc={doc} path={here} node={c} depth={depth + 1} />
            ))}
          </ul>
          {preview && (
            <pre className="ml-6 my-1 max-h-64 overflow-auto rounded-md bg-surface-container-low p-2 text-label-sm font-mono text-on-surface whitespace-pre-wrap break-all" style={{ marginLeft: 18 + depth * 14 }}>
              {preview}
            </pre>
          )}
        </>
      )}
    </li>
  );
}

export function StructureInspector({ tool }: { tool: PdfTool }) {
  return (
    <InspectShell
      tool={tool}
      subtitle="See the objects inside a PDF: catalog, pages, fonts, images and streams, as a tree you can open."
      render={({ doc, bytes }) => {
        const f = ins.docFacts(doc, bytes);
        const tally = ins.objectTally(doc);
        return (
          <>
            <Card title="Overview" icon="account_tree">
              <Stats items={[["PDF version", f.version], ["Pages", f.pages], ["Objects", f.objects.toLocaleString()], ["Object streams", f.objectStreams ? "Yes" : "No"], ["Saved incrementally", f.updates ? `${f.updates} time${f.updates > 1 ? "s" : ""}` : "No"], ["Fast web view", f.linearized ? "Yes" : "No"]]} />
              <div className="flex flex-wrap gap-1.5">
                {tally.slice(0, 18).map((t) => (
                  <span key={t.type} className="rounded-full bg-surface-container-low px-2.5 py-1 text-label-sm text-on-surface">
                    {t.type} <span className="text-on-surface-variant tabular-nums">× {t.count}</span>
                  </span>
                ))}
              </div>
            </Card>
            <Card title="Object Tree" icon="data_object">
              <p className="text-body-sm text-on-surface-variant">Start at the trailer. Open Root for the document catalog; streams show their decoded text when it is readable.</p>
              <ul className="max-h-[640px] overflow-auto rounded-md bg-surface-container-lowest">
                {ins.childrenAt(doc, []).map((n) => (
                  <TreeRow key={n.key} doc={doc} path={[]} node={n} depth={0} />
                ))}
              </ul>
            </Card>
          </>
        );
      }}
    />
  );
}

/* ----------------------------------- fonts ----------------------------------- */

export function FontInspector({ tool }: { tool: PdfTool }) {
  return (
    <InspectShell
      tool={tool}
      subtitle="List every font in a PDF, whether it is embedded, and the pages it is used on."
      render={({ doc }) => {
        const fonts = ins.listFonts(doc);
        const missing = fonts.filter((f) => !f.embedded && !/^(Times|Helvetica|Courier|Symbol|ZapfDingbats)/.test(f.family));
        const noUnicode = fonts.filter((f) => !f.unicode && (f.type.startsWith("Type 0") || f.type === "Type3"));
        const report = () => fonts.map((f) => `${f.family}\t${f.type}\t${f.embedded ? "embedded" : "not embedded"}${f.subset ? " (subset)" : ""}\t${f.encoding}\tpages ${pageList(f.pages)}`).join("\n");
        return (
          <>
            <Card title="Summary" icon="font_download" action={fonts.length > 0 && <CopyButton text={report} />}>
              <Stats items={[["Fonts", fonts.length], ["Embedded", fonts.filter((f) => f.embedded).length], ["Not embedded", fonts.length - fonts.filter((f) => f.embedded).length], ["Subsets", fonts.filter((f) => f.subset).length]]} />
              {missing.length > 0 && <Notice tone="info">{missing.length} font{missing.length > 1 ? "s are" : " is"} not embedded ({missing.slice(0, 3).map((f) => f.family).join(", ")}{missing.length > 3 ? "…" : ""}). Other computers will swap in a lookalike, so text can shift. Print shops and PDF/A need every font embedded.</Notice>}
              {noUnicode.length > 0 && <Notice tone="info">{noUnicode.length} font{noUnicode.length > 1 ? "s have" : " has"} no Unicode map, so copied or searched text may come out as gibberish.</Notice>}
              {!fonts.length && <p className="text-body-sm text-on-surface-variant">This PDF has no fonts. It may be scanned pages or pure images; OCR PDF can add a text layer.</p>}
            </Card>
            {fonts.length > 0 && (
              <Card title="Fonts" icon="text_fields">
                <Table head={["Font", "Type", "Embedded", "Encoding", "Copyable text", "Pages"]} rows={fonts.map((f) => [<span key="n" className="font-semibold break-words">{f.family}{f.subset && <span className="ml-1 rounded bg-surface-container-high px-1.5 text-label-sm text-on-surface-variant font-normal">subset</span>}</span>, f.type, <Yes key="e" ok={f.embedded} />, f.encoding, <Yes key="u" ok={f.unicode || (!f.type.startsWith("Type 0") && f.type !== "Type3")} />, pageList(f.pages)])} />
              </Card>
            )}
          </>
        );
      }}
    />
  );
}

/* ------------------------------- colour spaces ------------------------------- */

const FAMILY_NOTE: Partial<Record<ins.ColorFamily, string>> = {
  RGB: "Screen colours. A print shop converts them to CMYK, which can dull bright greens, blues and oranges.",
  CMYK: "Print colours, ready for a four-colour press.",
  Gray: "Black and shades of grey.",
  Spot: "Named inks, such as Pantone, printed as an extra plate.",
  Lab: "Device-independent colour.",
  Indexed: "Images with a fixed palette, such as GIF-style graphics.",
};

export function ColorSpaceInspector({ tool }: { tool: PdfTool }) {
  return (
    <InspectShell
      tool={tool}
      subtitle="Check whether a PDF uses RGB, CMYK, greyscale or spot colours, page by page, before sending it to print."
      render={({ doc }) => {
        const r = ins.colorReport(doc);
        const mixed = r.families.includes("RGB") && r.families.includes("CMYK");
        return (
          <>
            <Card title="Colour Summary" icon="palette">
              <div className="flex flex-wrap gap-2">
                {r.families.map((f) => (
                  <span key={f} className="rounded-full bg-surface-container-low px-3 py-1 text-label-md font-label-md text-on-surface">{f}</span>
                ))}
                {!r.families.length && <span className="text-body-sm text-on-surface-variant">No colour found (only black drawing defaults).</span>}
              </div>
              <ul className="flex flex-col gap-1.5">
                {r.families.filter((f) => FAMILY_NOTE[f]).map((f) => (
                  <li key={f} className="text-body-sm text-on-surface-variant"><span className="font-semibold text-on-surface">{f}:</span> {FAMILY_NOTE[f]}</li>
                ))}
              </ul>
              {mixed && <Notice tone="info">This file mixes RGB and CMYK. For print, ask your printer whether they convert RGB for you or need everything in CMYK.</Notice>}
              {r.spots.length > 0 && <Stats items={[["Spot colours", r.spots.join(", ")]]} />}
              <Stats items={[["Output intent", r.outputIntents.join("; ") || "None (no print profile set)"]]} />
            </Card>
            <Card title="Where Each Is Used" icon="find_in_page">
              <Table head={["Colour space", "Type", "Used in", "Pages"]} rows={r.uses.map((u) => [<span key="l" className="font-semibold">{u.label}</span>, u.family, u.where, pageList(u.pages)])} />
            </Card>
          </>
        );
      }}
    />
  );
}

/* ---------------------------------- version ---------------------------------- */

export function VersionChecker({ tool }: { tool: PdfTool }) {
  return (
    <InspectShell
      tool={tool}
      subtitle="Find out which PDF version a file is, what it needs, and which standards it claims."
      render={({ doc, bytes }) => {
        const f = ins.docFacts(doc, bytes);
        const higher = Number(f.needed) > Number(f.version);
        return (
          <>
            <Card title="Version" icon="history_edu">
              <div className="flex items-baseline gap-3">
                <span className="font-headline-lg text-headline-lg font-bold text-on-surface">PDF {f.version}</span>
                {f.catalogVersion && <span className="text-body-sm text-on-surface-variant">(header says {f.headerVersion}, raised to {f.catalogVersion} by the catalog)</span>}
              </div>
              <Stats items={[["Features need at least", `PDF ${f.needed}`], ["Standards claimed", f.standards.join(", ") || "None"], ["Encryption", f.encrypted ?? "None"], ["Fast web view", f.linearized ? "Yes" : "No"], ["Tagged (accessible)", f.tagged ? "Yes" : "No"], ["Producer", f.info.Producer ?? "Not set"]]} />
              {higher && <Notice tone="info">The file says PDF {f.version} but uses features from PDF {f.needed}. Most apps open it anyway; strict checkers may flag it.</Notice>}
              {f.standards.length > 0 && <p className="text-body-sm text-on-surface-variant">Standards are what the file claims in its metadata. A validator such as veraPDF confirms whether it really complies.</p>}
            </Card>
            <Card title="Features Found" icon="checklist">
              <Table head={["Feature", "Needs PDF"]} rows={f.features.map((x) => [x.feature, x.needs])} empty="Only basic features: readable by any PDF app since PDF 1.0." />
            </Card>
          </>
        );
      }}
    />
  );
}

/* --------------------------------- page sizes --------------------------------- */

type SizeUnit = "mm" | "in" | "pt";
const fmt = (pt: number, u: SizeUnit) => (u === "mm" ? (pt / (72 / 25.4)).toFixed(1) : u === "in" ? (pt / 72).toFixed(2) : pt.toFixed(1).replace(/\.0$/, ""));

export function PageSizeChecker({ tool }: { tool: PdfTool }) {
  const [unit, setUnit] = useState<SizeUnit>("mm");
  return (
    <InspectShell
      tool={tool}
      subtitle="Count the pages and see each page's size, paper name and orientation."
      left={() => <SegmentedControl<SizeUnit> label="Units" columns={3} value={unit} onChange={setUnit} options={[{ value: "mm", label: "mm" }, { value: "in", label: "inches" }, { value: "pt", label: "points" }]} />}
      render={({ doc }) => {
        const sizes = ins.pageSizes(doc);
        const groups = ins.sizeGroups(sizes);
        return (
          <>
            <Card title="Pages" icon="description" action={<CopyButton text={() => sizes.map((s) => `Page ${s.page}: ${fmt(s.width, unit)} × ${fmt(s.height, unit)} ${unit} ${s.paper ?? ""} ${s.orientation}`).join("\n")} />}>
              <Stats items={[["Page count", sizes.length], ["Different sizes", groups.length], ["Rotated pages", sizes.filter((s) => s.rotation).length]]} />
              <ul className="flex flex-col gap-1">
                {groups.map((g) => (
                  <li key={g.label} className="text-body-sm text-on-surface"><span className="font-semibold tabular-nums">{g.count} ×</span> {g.label} <span className="text-on-surface-variant">(pages {pageList(g.pages)})</span></li>
                ))}
              </ul>
            </Card>
            <Card title="Every Page" icon="straighten">
              <Table
                head={["Page", `Size (${unit})`, "Paper", "Orientation", "Rotation", "Other boxes"]}
                rows={sizes.slice(0, 2000).map((s) => [s.page, `${fmt(s.width, unit)} × ${fmt(s.height, unit)}`, s.paper ?? "Custom", s.orientation, s.rotation ? `${s.rotation}°` : "–", s.boxes.filter((b) => b.name !== "Media" || s.mediaDiffers).filter((b) => b.name !== "Crop" || s.mediaDiffers).map((b) => `${b.name} ${fmt(b.width, unit)} × ${fmt(b.height, unit)}`).join(", ") || "–"])}
              />
            </Card>
          </>
        );
      }}
    />
  );
}

/* -------------------------------- size analyzer -------------------------------- */

const BAR = ["bg-primary", "bg-secondary", "bg-tertiary", "bg-error", "bg-primary/60", "bg-secondary/60", "bg-tertiary/60", "bg-outline", "bg-outline-variant"];

export function SizeAnalyzer({ tool }: { tool: PdfTool }) {
  return (
    <InspectShell
      tool={tool}
      subtitle="See what makes a PDF big: images, fonts, page content or attachments, with the largest items listed."
      render={({ doc, bytes }) => {
        const r = ins.sizeReport(doc, bytes.length);
        const total = r.items.reduce((s, i) => s + i.bytes, 0) || 1;
        const top = r.items[0];
        const imagesShare = (r.items.find((i) => i.category === "Images")?.bytes ?? 0) / total;
        const fontShare = (r.items.find((i) => i.category === "Fonts")?.bytes ?? 0) / total;
        return (
          <>
            <Card title="What Takes Up Space" icon="pie_chart">
              <Stats items={[["File size", formatBytes(r.fileBytes)], ["Biggest part", top ? `${top.category} (${Math.round((top.bytes / total) * 100)}%)` : "–"], ["Objects", doc.context.enumerateIndirectObjects().length.toLocaleString()]]} />
              <div className="flex h-4 w-full overflow-hidden rounded-full bg-surface-container-high" role="img" aria-label={r.items.map((i) => `${i.category} ${Math.round((i.bytes / total) * 100)}%`).join(", ")}>
                {r.items.map((i, k) => (
                  <span key={i.category} className={BAR[k % BAR.length]} style={{ width: `${(i.bytes / total) * 100}%` }} />
                ))}
              </div>
              <Table
                head={["Part", "Size", "Share", "Items"]}
                rows={r.items.map((i, k) => [
                  <span key="c" className="inline-flex items-center gap-2"><span className={`h-2.5 w-2.5 rounded-full ${BAR[k % BAR.length]}`} />{i.category}</span>,
                  formatBytes(i.bytes),
                  `${((i.bytes / total) * 100).toFixed(1)}%`,
                  i.count.toLocaleString(),
                ])}
              />
              <p className="text-label-sm text-outline">Sizes are the stored (compressed) data of each part. Structure is measured uncompressed, so shares are close estimates.</p>
              {imagesShare > 0.5 && <Notice tone="info">Images are most of this file. Compress PDF can shrink them, usually by half or more.</Notice>}
              {fontShare > 0.4 && <Notice tone="info">Fonts take a lot of room: some may be embedded in full instead of as subsets.</Notice>}
            </Card>
            <Card title="Largest Items" icon="format_list_numbered">
              <Table head={["Item", "Kind", "Size"]} rows={r.largest.map((b) => [<span key="l" className="break-words">{b.label}</span>, b.category, formatBytes(b.bytes)])} />
            </Card>
          </>
        );
      }}
    />
  );
}

/* --------------------------------- word count --------------------------------- */

async function pageTexts(bytes: Uint8Array, onProgress: (n: number, total: number) => void): Promise<string[]> {
  const pdfjs = await getPdfjs();
  const doc = await pdfjs.getDocument({ data: bytes.slice() }).promise;
  const out: string[] = [];
  try {
    for (let i = 1; i <= doc.numPages; i++) {
      const tc = await (await doc.getPage(i)).getTextContent();
      out.push(tc.items.map((it) => ("str" in it ? it.str + (it.hasEOL ? "\n" : " ") : "")).join(""));
      onProgress(i, doc.numPages);
    }
  } finally {
    await doc.destroy();
  }
  return out;
}

function WordReport({ bytes }: { bytes: Uint8Array }) {
  const [texts, setTexts] = useState<string[] | null>(null);
  const [progress, setProgress] = useState<[number, number]>([0, 0]);
  const [err, setErr] = useState<string | null>(null);
  useEffect(() => {
    let on = true;
    setTexts(null);
    pageTexts(bytes, (n, t) => on && setProgress([n, t]))
      .then((t) => on && setTexts(t))
      .catch((e) => on && setErr(e instanceof Error ? e.message : String(e)));
    return () => {
      on = false;
    };
  }, [bytes]);
  const s = useMemo(() => (texts ? ins.textStats(texts) : null), [texts]);
  if (err) return <Notice>{err}</Notice>;
  if (!s) return <Card title="Counting" icon="hourglass_top"><p className="text-body-sm text-on-surface-variant">Reading page {progress[0]} of {progress[1] || "…"}</p></Card>;
  const max = Math.max(1, ...s.perPage.map((p) => p.words));
  const mins = (m: number) => (m < 1 ? "under a minute" : `${Math.round(m)} min`);
  return (
    <>
      <Card title="Counts" icon="tag" action={<CopyButton text={() => `Words: ${s.words}\nCharacters: ${s.characters}\nCharacters without spaces: ${s.charactersNoSpaces}\nSentences: ${s.sentences}\nPages: ${s.perPage.length}`} />}>
        <Stats items={[["Words", s.words.toLocaleString()], ["Characters", s.characters.toLocaleString()], ["Without spaces", s.charactersNoSpaces.toLocaleString()], ["Sentences", s.sentences.toLocaleString()], ["Reading time", mins(s.readingMinutes)], ["Speaking time", mins(s.speakingMinutes)]]} />
        {s.words === 0 && <Notice tone="info">No text found. The pages are probably scanned images: run OCR PDF first, then count.</Notice>}
        {s.words > 0 && s.emptyPages.length > 0 && <p className="text-body-sm text-on-surface-variant">Pages without text: {pageList(s.emptyPages)}. They may be images or scans.</p>}
      </Card>
      {s.words > 0 && (
        <Card title="Words per Page" icon="bar_chart">
          <ul className="flex flex-col gap-1 max-h-80 overflow-auto">
            {s.perPage.map((p) => (
              <li key={p.page} className="grid grid-cols-[3.5rem_1fr_4rem] items-center gap-2 text-label-sm">
                <span className="text-on-surface-variant">Page {p.page}</span>
                <span className="h-2.5 rounded-full bg-surface-container-high overflow-hidden"><span className="block h-full bg-primary" style={{ width: `${(p.words / max) * 100}%` }} /></span>
                <span className="text-right tabular-nums text-on-surface">{p.words.toLocaleString()}</span>
              </li>
            ))}
          </ul>
        </Card>
      )}
      {s.topWords.length > 0 && (
        <Card title="Most Used Words" icon="sort">
          <div className="flex flex-wrap gap-1.5">
            {s.topWords.map((w) => (
              <span key={w.word} className="rounded-full bg-surface-container-low px-2.5 py-1 text-label-sm text-on-surface">{w.word} <span className="text-on-surface-variant tabular-nums">× {w.count}</span></span>
            ))}
          </div>
          <p className="text-label-sm text-outline">Common words like &quot;the&quot; and &quot;and&quot; are left out.</p>
        </Card>
      )}
    </>
  );
}

export function WordCounter({ tool }: { tool: PdfTool }) {
  return <InspectShell tool={tool} subtitle="Count the words, characters and sentences in a PDF, page by page." render={({ bytes }) => <WordReport bytes={bytes} />} />;
}
