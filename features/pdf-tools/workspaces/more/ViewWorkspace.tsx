"use client";

/** Viewing tools: a page viewer with search and bookmarks, full-screen presenting, page screenshots and comparison. */
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import type { PDFDocumentProxy } from "pdfjs-dist";
import type { PdfTool } from "@/data/pdfToolTypes";
import Icon from "@/components/common/Icon";
import PdfWorkspaceGrid from "../../components/PdfWorkspaceGrid";
import PdfDropzone from "../../components/PdfDropzone";
import FileInspectorCard from "../../components/FileInspectorCard";
import ResultCard from "../../components/ResultCard";
import { SegmentedControl, SelectField, ToggleRow } from "../../components/PdfControls";
import { baseNameOf } from "../../engines/convertShared";
import { getPdfjs } from "../../engines/pdfRender";
import { diffPx } from "@/features/kit/images/compare";
import * as vw from "../../engines/view";
import { Notice, PANEL, PageStepper, RangeInput, useOnePdf } from "./shared";

/* ---------------------------------- pdf.js ---------------------------------- */

function usePdfjsDoc(bytes: Uint8Array | null) {
  const [doc, setDoc] = useState<PDFDocumentProxy | null>(null);
  const [err, setErr] = useState<string | null>(null);
  useEffect(() => {
    let on = true;
    let opened: PDFDocumentProxy | null = null;
    setDoc(null);
    setErr(null);
    if (!bytes) return;
    (async () => {
      try {
        const pdfjs = await getPdfjs();
        opened = await pdfjs.getDocument({ data: bytes.slice() }).promise;
        if (on) setDoc(opened);
        else opened.destroy();
      } catch (e) {
        if (on) setErr(/password/i.test(String(e)) ? "This PDF is password-protected. Unlock it first with Unlock PDF." : e instanceof Error ? e.message : String(e));
      }
    })();
    return () => {
      on = false;
      opened?.destroy();
    };
  }, [bytes]);
  return { doc, err };
}

/** Render a page into a canvas at `scale` (CSS pixels per point), sharp on high-DPI screens. */
async function renderInto(doc: PDFDocumentProxy, index: number, canvas: HTMLCanvasElement, scale: number) {
  const page = await doc.getPage(index + 1);
  const dpr = window.devicePixelRatio || 1;
  const vp = page.getViewport({ scale: vw.safeScale(page.view[2] - page.view[0], page.view[3] - page.view[1], scale * dpr) });
  canvas.width = Math.floor(vp.width);
  canvas.height = Math.floor(vp.height);
  const css = page.getViewport({ scale });
  canvas.style.width = `${Math.floor(css.width)}px`;
  canvas.style.height = `${Math.floor(css.height)}px`;
  await page.render({ canvasContext: canvas.getContext("2d")!, viewport: vp }).promise;
}

/** Page sizes in points, as displayed (rotation applied). */
function usePageSizes(doc: PDFDocumentProxy | null) {
  const [sizes, setSizes] = useState<{ w: number; h: number }[]>([]);
  useEffect(() => {
    let on = true;
    setSizes([]);
    if (!doc) return;
    (async () => {
      const out: { w: number; h: number }[] = [];
      for (let i = 1; i <= doc.numPages; i++) {
        const vp = (await doc.getPage(i)).getViewport({ scale: 1 });
        out.push({ w: vp.width, h: vp.height });
      }
      if (on) setSizes(out);
    })();
    return () => {
      on = false;
    };
  }, [doc]);
  return sizes;
}

function LazyPage({ doc, index, scale, size, refFor }: { doc: PDFDocumentProxy; index: number; scale: number; size: { w: number; h: number }; refFor: (i: number, el: HTMLDivElement | null) => void }) {
  const box = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => setVisible(e.isIntersecting), { rootMargin: "800px 0px" });
    io.observe(el);
    return () => io.disconnect();
  }, []);
  useEffect(() => {
    if (!visible || !canvas.current) return;
    let on = true;
    const c = canvas.current;
    renderInto(doc, index, c, scale).catch(() => on && undefined);
    return () => {
      on = false;
    };
  }, [visible, doc, index, scale]);
  return (
    <div
      ref={(el) => {
        box.current = el;
        refFor(index, el);
      }}
      data-page={index}
      className="mx-auto bg-white shadow ring-1 ring-outline-variant/40"
      style={{ width: Math.floor(size.w * scale), height: Math.floor(size.h * scale) }}
    >
      {visible && <canvas ref={canvas} role="img" aria-label={`Page ${index + 1}`} className="block" />}
    </div>
  );
}

/* ---------------------------------- slideshow ---------------------------------- */

function Slideshow({ doc, start, onClose }: { doc: PDFDocumentProxy; start: number; onClose: () => void }) {
  const [page, setPage] = useState(start);
  const [started] = useState(() => Date.now());
  const [now, setNow] = useState(Date.now());
  const wrap = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const n = doc.numPages;
  const go = useCallback((d: number) => setPage((p) => Math.min(n - 1, Math.max(0, p + d))), [n]);

  useEffect(() => {
    const el = wrap.current;
    el?.requestFullscreen?.().catch(() => undefined);
    const exit = () => !document.fullscreenElement && onClose();
    document.addEventListener("fullscreenchange", exit);
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => {
      document.removeEventListener("fullscreenchange", exit);
      clearInterval(t);
      if (document.fullscreenElement) document.exitFullscreen().catch(() => undefined);
    };
  }, [onClose]);

  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (["ArrowRight", "ArrowDown", "PageDown", " ", "Enter", "n"].includes(e.key)) go(1);
      else if (["ArrowLeft", "ArrowUp", "PageUp", "Backspace", "p"].includes(e.key)) go(-1);
      else if (e.key === "Home") setPage(0);
      else if (e.key === "End") setPage(n - 1);
      else if (e.key === "Escape") onClose();
      else return;
      e.preventDefault();
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [go, n, onClose]);

  useEffect(() => {
    let on = true;
    (async () => {
      const p = await doc.getPage(page + 1);
      const base = p.getViewport({ scale: 1 });
      const scale = Math.min(window.innerWidth / base.width, window.innerHeight / base.height);
      if (on && canvas.current) await renderInto(doc, page, canvas.current, scale);
      // Warm the next page.
      if (page + 1 < n) doc.getPage(page + 2).catch(() => undefined);
    })();
    return () => {
      on = false;
    };
  }, [doc, page, n]);

  const secs = Math.floor((now - started) / 1000);
  return (
    <div ref={wrap} className="fixed inset-0 z-[100] bg-black flex items-center justify-center select-none" role="dialog" aria-label="Presentation">
      <canvas ref={canvas} className="block" />
      <button type="button" aria-label="Previous slide" className="absolute inset-y-0 left-0 w-1/3 cursor-w-resize" onClick={() => go(-1)} />
      <button type="button" aria-label="Next slide" className="absolute inset-y-0 right-0 w-2/3 cursor-e-resize" onClick={() => go(1)} />
      <div className="absolute bottom-3 left-1/2 -translate-x-1/2 flex items-center gap-3 rounded-full bg-black/60 px-4 py-1.5 text-label-md text-white/90 opacity-40 hover:opacity-100 transition-opacity">
        <span className="tabular-nums">{page + 1} / {n}</span>
        <span className="tabular-nums">{String(Math.floor(secs / 60)).padStart(2, "0")}:{String(secs % 60).padStart(2, "0")}</span>
        <button type="button" onClick={onClose} className="inline-flex items-center gap-1 hover:text-white" aria-label="End presentation">
          <Icon name="close" size={18} />
        </button>
      </div>
    </div>
  );
}

/* ----------------------------------- viewer ----------------------------------- */

interface OutlineItem {
  title: string;
  page: number | null;
  items: OutlineItem[];
}

async function readOutline(doc: PDFDocumentProxy): Promise<OutlineItem[]> {
  const raw = await doc.getOutline();
  if (!raw) return [];
  const map = async (items: typeof raw): Promise<OutlineItem[]> =>
    Promise.all(
      items.map(async (it) => {
        let page: number | null = null;
        try {
          const dest = typeof it.dest === "string" ? await doc.getDestination(it.dest) : it.dest;
          if (dest && dest[0]) page = typeof dest[0] === "number" ? dest[0] : await doc.getPageIndex(dest[0]);
        } catch {
          page = null;
        }
        return { title: it.title, page, items: await map(it.items ?? []) };
      })
    );
  return map(raw);
}

function Outline({ items, onGo, depth = 0 }: { items: OutlineItem[]; onGo: (p: number) => void; depth?: number }) {
  return (
    <ul>
      {items.map((it, i) => (
        <li key={i}>
          <button type="button" disabled={it.page === null} onClick={() => it.page !== null && onGo(it.page)} className="w-full text-left rounded px-2 py-1 text-body-sm text-on-surface hover:bg-surface-container-low disabled:text-outline" style={{ paddingLeft: 8 + depth * 12 }}>
            {it.title}
          </button>
          {it.items.length > 0 && <Outline items={it.items} onGo={onGo} depth={depth + 1} />}
        </li>
      ))}
    </ul>
  );
}

const ICON_BTN = "h-9 w-9 rounded-full inline-flex items-center justify-center text-on-surface hover:bg-surface-container-low disabled:opacity-40";

function Viewer({ doc, name, presentFirst }: { doc: PDFDocumentProxy; name: string; presentFirst?: boolean }) {
  const sizes = usePageSizes(doc);
  const scroller = useRef<HTMLDivElement>(null);
  const pages = useRef(new Map<number, HTMLDivElement>());
  const [zoom, setZoom] = useState<number | "fit">("fit");
  const [width, setWidth] = useState(800);
  const [current, setCurrent] = useState(0);
  const [jump, setJump] = useState("1");
  const [outline, setOutline] = useState<OutlineItem[]>([]);
  const [query, setQuery] = useState("");
  const [texts, setTexts] = useState<string[] | null>(null);
  const [presenting, setPresenting] = useState(false);
  const n = doc.numPages;

  useEffect(() => {
    readOutline(doc).then(setOutline).catch(() => setOutline([]));
  }, [doc]);
  useEffect(() => {
    const el = scroller.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setWidth(el.clientWidth - 32));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const widest = sizes.reduce((m, s) => Math.max(m, s.w), 1);
  const scale = zoom === "fit" ? Math.max(0.2, Math.min(4, width / widest)) : zoom;

  const goTo = (p: number) => {
    const el = pages.current.get(Math.min(n - 1, Math.max(0, p)));
    if (el && scroller.current) scroller.current.scrollTo({ top: el.offsetTop - 12, behavior: "smooth" });
  };
  const onScroll = () => {
    const el = scroller.current;
    if (!el) return;
    const mid = el.scrollTop + el.clientHeight / 3;
    let best = 0;
    pages.current.forEach((p, i) => {
      if (p.offsetTop <= mid) best = Math.max(best, i);
    });
    if (best !== current) {
      setCurrent(best);
      setJump(String(best + 1));
    }
  };

  const debounced = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const [q, setQ] = useState("");
  useEffect(() => {
    clearTimeout(debounced.current);
    debounced.current = setTimeout(() => setQ(query.trim().toLowerCase()), 250);
  }, [query]);
  useEffect(() => {
    if (!q || texts) return;
    let on = true;
    (async () => {
      const out: string[] = [];
      for (let i = 1; i <= n; i++) {
        const tc = await (await doc.getPage(i)).getTextContent();
        out.push(tc.items.map((it) => ("str" in it ? it.str : "")).join(" ").toLowerCase());
      }
      if (on) setTexts(out);
    })();
    return () => {
      on = false;
    };
  }, [q, texts, doc, n]);
  const hits = useMemo(() => (q && texts ? texts.map((t, i) => ({ page: i, count: t.split(q).length - 1 })).filter((h) => h.count) : []), [q, texts]);

  const zoomBy = (f: number) => setZoom(Math.max(0.25, Math.min(4, Math.round(scale * f * 100) / 100)));

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-1.5 rounded-xl bg-surface-container-lowest p-2 shadow-sm">
        <button type="button" className={ICON_BTN} onClick={() => goTo(current - 1)} disabled={current <= 0} aria-label="Previous page"><Icon name="chevron_left" size={20} /></button>
        <label className="flex items-center gap-1 text-label-md text-on-surface">
          <span className="sr-only">Page</span>
          <input value={jump} onChange={(e) => setJump(e.target.value.replace(/\D/g, ""))} onKeyDown={(e) => e.key === "Enter" && goTo(Number(jump) - 1)} onBlur={() => goTo(Number(jump) - 1)} inputMode="numeric" className="w-12 rounded-md bg-surface-container-low px-2 py-1 text-center tabular-nums" aria-label="Page number" />
          <span className="text-on-surface-variant tabular-nums">/ {n}</span>
        </label>
        <button type="button" className={ICON_BTN} onClick={() => goTo(current + 1)} disabled={current >= n - 1} aria-label="Next page"><Icon name="chevron_right" size={20} /></button>
        <span className="mx-1 h-6 w-px bg-outline-variant/50" aria-hidden="true" />
        <button type="button" className={ICON_BTN} onClick={() => zoomBy(1 / 1.2)} aria-label="Zoom out"><Icon name="zoom_out" size={20} /></button>
        <span className="w-12 text-center text-label-md tabular-nums text-on-surface">{Math.round(scale * 100)}%</span>
        <button type="button" className={ICON_BTN} onClick={() => zoomBy(1.2)} aria-label="Zoom in"><Icon name="zoom_in" size={20} /></button>
        <button type="button" className={`${ICON_BTN} ${zoom === "fit" ? "bg-surface-container-high" : ""}`} onClick={() => setZoom("fit")} aria-label="Fit to width" aria-pressed={zoom === "fit"}><Icon name="fit_width" size={20} /></button>
        <span className="mx-1 h-6 w-px bg-outline-variant/50" aria-hidden="true" />
        <label className="flex flex-1 min-w-[160px] items-center gap-1 rounded-full bg-surface-container-low px-3">
          <Icon name="search" size={18} className="text-on-surface-variant" />
          <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search text" className="w-full bg-transparent py-1.5 text-body-sm text-on-surface outline-none" aria-label="Search the PDF" />
        </label>
        <button type="button" onClick={() => setPresenting(true)} className={`inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-label-md font-label-md ${presentFirst ? "bg-primary text-on-primary" : "bg-surface-container-low text-on-surface hover:bg-surface-container"}`}>
          <Icon name="slideshow" size={18} />
          Present
        </button>
      </div>
      {q && (
        <div className="rounded-xl bg-surface-container-lowest p-2 shadow-sm text-body-sm">
          {!texts ? (
            <span className="text-on-surface-variant">Searching…</span>
          ) : hits.length ? (
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-on-surface-variant">{hits.reduce((s, h) => s + h.count, 0)} matches on</span>
              {hits.slice(0, 40).map((h) => (
                <button key={h.page} type="button" onClick={() => goTo(h.page)} className="rounded-full bg-surface-container-low px-2.5 py-0.5 text-label-sm text-on-surface hover:bg-surface-container">
                  p.{h.page + 1}{h.count > 1 ? ` (${h.count})` : ""}
                </button>
              ))}
            </div>
          ) : (
            <span className="text-on-surface-variant">No matches. Scanned pages have no text to search; OCR PDF can add it.</span>
          )}
        </div>
      )}
      <div className="flex gap-3">
        {outline.length > 0 && (
          <nav aria-label="Bookmarks" className="hidden lg:block w-56 shrink-0 max-h-[78vh] overflow-auto rounded-xl bg-surface-container-lowest p-2 shadow-sm">
            <p className="px-2 pb-1 text-label-sm font-semibold uppercase tracking-wider text-on-surface-variant">Bookmarks</p>
            <Outline items={outline} onGo={goTo} />
          </nav>
        )}
        <div ref={scroller} onScroll={onScroll} className="relative flex-1 min-w-0 h-[78vh] overflow-auto rounded-xl bg-surface-container-low p-4" tabIndex={0} aria-label={`${name}, ${n} pages`}>
          <div className="flex flex-col gap-4">
            {sizes.map((s, i) => (
              <LazyPage key={i} doc={doc} index={i} scale={scale} size={s} refFor={(k, el) => (el ? pages.current.set(k, el) : pages.current.delete(k))} />
            ))}
          </div>
        </div>
      </div>
      {presenting && <Slideshow doc={doc} start={current} onClose={() => setPresenting(false)} />}
    </div>
  );
}

function ViewShell({ tool, subtitle, presentFirst }: { tool: PdfTool; subtitle: string; presentFirst?: boolean }) {
  const pdf = useOnePdf();
  const { doc, err } = usePdfjsDoc(pdf.bytes);
  const [presenting, setPresenting] = useState(false);
  return (
    <div className="flex flex-col gap-space-md">
      {!pdf.first ? (
        <PdfDropzone onFiles={(l) => pdf.addFiles(l)} acceptAttr={pdf.acceptAttr} meta={tool.dropzoneMeta} subtitle={subtitle} />
      ) : (
        <div className={`${PANEL} sm:flex-row sm:items-center`}>
          <div className="flex-1 min-w-0">
            <FileInspectorCard file={pdf.first} />
          </div>
          <div className="flex gap-2">
            {presentFirst && doc && (
              <button type="button" onClick={() => setPresenting(true)} className="inline-flex items-center gap-2 rounded-full bg-primary px-5 py-2.5 text-on-primary font-label-md text-label-md">
                <Icon name="slideshow" size={18} />
                Start presentation
              </button>
            )}
            <button type="button" onClick={() => pdf.clearFiles()} className="inline-flex items-center gap-2 rounded-full bg-surface-container-low px-4 py-2.5 text-on-surface font-label-md text-label-md hover:bg-surface-container">
              <Icon name="swap_horiz" size={18} />
              Open another
            </button>
          </div>
        </div>
      )}
      {pdf.notice && <Notice>{pdf.notice}</Notice>}
      {err && <Notice>{err}</Notice>}
      {presentFirst && doc && <p className="text-body-sm text-on-surface-variant">Keys: → or Space for next, ← for back, Home / End for first and last, Esc to stop. Click the right of the screen to advance.</p>}
      {doc && pdf.first && <Viewer doc={doc} name={pdf.first.name} presentFirst={presentFirst} />}
      {presenting && doc && <Slideshow doc={doc} start={0} onClose={() => setPresenting(false)} />}
    </div>
  );
}

export const PdfViewer = ({ tool }: { tool: PdfTool }) => <ViewShell tool={tool} subtitle="Open a PDF to read it here: zoom, search, jump by bookmark, or present it full screen." />;
export const PdfPresentation = ({ tool }: { tool: PdfTool }) => <ViewShell tool={tool} subtitle="Open slides saved as PDF and present them full screen, one page at a time." presentFirst />;

/* --------------------------------- screenshot --------------------------------- */

type ShotFormat = "png" | "jpeg" | "webp";

export function PdfScreenshot({ tool }: { tool: PdfTool }) {
  const pdf = useOnePdf();
  const { doc, err } = usePdfjsDoc(pdf.bytes);
  const [page, setPage] = useState(0);
  const [dpi, setDpi] = useState("200");
  const [format, setFormat] = useState<ShotFormat>("png");
  const [quality, setQuality] = useState(90);
  const [sel, setSel] = useState<vw.Rect | null>(null);
  const [drag, setDrag] = useState<{ x: number; y: number } | null>(null);
  const [output, setOutput] = useState<{ bytes: Uint8Array; w: number; h: number } | null>(null);
  const [busy, setBusy] = useState(false);
  const canvas = useRef<HTMLCanvasElement>(null);
  const overlay = useRef<HTMLDivElement>(null);
  const n = doc?.numPages ?? 0;

  useEffect(() => {
    setSel(null);
    setOutput(null);
  }, [page, doc]);
  useEffect(() => setOutput(null), [sel, dpi, format, quality]);
  useEffect(() => {
    if (!doc || !canvas.current) return;
    const c = canvas.current;
    doc
      .getPage(page + 1)
      .then((p) => {
        const vp = p.getViewport({ scale: 1 });
        return renderInto(doc, page, c, Math.min(1.5, 640 / vp.height, 720 / vp.width));
      })
      .catch(() => undefined);
  }, [doc, page]);

  const point = (e: React.PointerEvent) => {
    const r = overlay.current!.getBoundingClientRect();
    return { x: (e.clientX - r.left) / r.width, y: (e.clientY - r.top) / r.height };
  };

  const capture = async () => {
    if (!doc) return;
    setBusy(true);
    try {
      const p = await doc.getPage(page + 1);
      const base = p.getViewport({ scale: 1 });
      const scale = vw.safeScale(base.width, base.height, Number(dpi) / 72);
      const vp = p.getViewport({ scale });
      const full = document.createElement("canvas");
      full.width = Math.floor(vp.width);
      full.height = Math.floor(vp.height);
      const ctx = full.getContext("2d")!;
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(0, 0, full.width, full.height);
      await p.render({ canvasContext: ctx, viewport: vp }).promise;
      const r = vw.pixelRect(sel ?? { x: 0, y: 0, w: 1, h: 1 }, base.width, base.height, scale * 72);
      const out = document.createElement("canvas");
      out.width = r.w;
      out.height = r.h;
      out.getContext("2d")!.drawImage(full, r.x, r.y, r.w, r.h, 0, 0, r.w, r.h);
      const blob = await new Promise<Blob | null>((res) => out.toBlob(res, `image/${format}`, quality / 100));
      if (!blob) throw new Error("This browser couldn't make that image format");
      setOutput({ bytes: new Uint8Array(await blob.arrayBuffer()), w: r.w, h: r.h });
    } finally {
      setBusy(false);
    }
  };

  return (
    <PdfWorkspaceGrid
      left={
        <>
          <PdfDropzone
            onFiles={(l) => {
              pdf.clearFiles();
              pdf.addFiles(l);
              setPage(0);
            }}
            acceptAttr={pdf.acceptAttr}
            meta={tool.dropzoneMeta}
            subtitle="Save a page, or a part of it, as a sharp image. Drag on the page to pick the area."
          />
          {pdf.notice && <Notice>{pdf.notice}</Notice>}
          {err && <Notice>{err}</Notice>}
          {pdf.first && doc && (
            <div className={PANEL}>
              <FileInspectorCard file={pdf.first} />
              <SelectField label="Resolution" value={dpi} onChange={setDpi} options={[{ value: "96", label: "96 DPI (screen)" }, { value: "150", label: "150 DPI" }, { value: "200", label: "200 DPI (sharp on screens)" }, { value: "300", label: "300 DPI (print)" }, { value: "600", label: "600 DPI (fine detail)" }]} />
              <SegmentedControl<ShotFormat> label="Format" columns={3} value={format} onChange={setFormat} options={[{ value: "png", label: "PNG", hint: "Sharp text" }, { value: "jpeg", label: "JPG", hint: "Smaller photos" }, { value: "webp", label: "WebP", hint: "Small and sharp" }]} />
              {format !== "png" && <RangeInput label="Quality" value={quality} min={40} max={100} suffix="%" onChange={setQuality} />}
              <p className="text-body-sm text-on-surface-variant">{sel ? `Area: ${Math.round(sel.w * 100)}% × ${Math.round(sel.h * 100)}% of the page.` : "Whole page. Drag on the preview to capture only part of it."}</p>
              <div className="flex flex-wrap gap-2">
                <button type="button" onClick={capture} disabled={busy} className="inline-flex items-center gap-2 rounded-full bg-primary px-5 py-2.5 text-on-primary font-label-md text-label-md disabled:opacity-50">
                  <Icon name={busy ? "progress_activity" : "screenshot_region"} size={18} className={busy ? "animate-spin" : ""} />
                  {busy ? "Rendering…" : sel ? "Capture Area" : "Capture Page"}
                </button>
                {sel && (
                  <button type="button" onClick={() => setSel(null)} className="inline-flex items-center gap-2 rounded-full bg-surface-container-low px-4 py-2.5 text-on-surface font-label-md text-label-md hover:bg-surface-container">
                    Whole page
                  </button>
                )}
              </div>
            </div>
          )}
        </>
      }
      right={
        <>
          {doc && (
            <div className={PANEL}>
              <div className="relative mx-auto w-fit max-w-full touch-none">
                <canvas ref={canvas} role="img" aria-label={`Page ${page + 1}`} className="block max-w-full h-auto rounded-md bg-white shadow ring-1 ring-outline-variant/40" style={{ maxHeight: 640 }} />
                <div
                  ref={overlay}
                  className="absolute inset-0 cursor-crosshair"
                  onPointerDown={(e) => {
                    e.currentTarget.setPointerCapture(e.pointerId);
                    const p = point(e);
                    setDrag(p);
                    setSel(null);
                  }}
                  onPointerMove={(e) => drag && setSel(vw.normaliseRect(drag, point(e)))}
                  onPointerUp={(e) => {
                    if (!drag) return;
                    const r = vw.normaliseRect(drag, point(e));
                    setSel(r.w > 0.01 && r.h > 0.01 ? r : null);
                    setDrag(null);
                  }}
                >
                  {sel && <div className="absolute border-2 border-primary bg-primary/10 shadow-[0_0_0_9999px_rgb(0_0_0/0.35)]" style={{ left: `${sel.x * 100}%`, top: `${sel.y * 100}%`, width: `${sel.w * 100}%`, height: `${sel.h * 100}%` }} />}
                </div>
              </div>
              {n > 1 && <PageStepper page={page} total={n} onChange={setPage} />}
            </div>
          )}
          <ResultCard title={output ? `Image · ${output.w} × ${output.h} px` : "Image"} fileName={`${pdf.first ? baseNameOf(pdf.first.name) : "page"}-p${page + 1}.${format === "jpeg" ? "jpg" : format}`} bytes={output?.bytes ?? null} mimeType={`image/${format}`} downloadLabel="Download Image" />
        </>
      }
    />
  );
}

/* ----------------------------------- compare ----------------------------------- */

async function pagePixels(doc: PDFDocumentProxy, index: number, scale: number): Promise<vw.Px> {
  const p = await doc.getPage(index + 1);
  const vp = p.getViewport({ scale });
  const c = document.createElement("canvas");
  c.width = Math.ceil(vp.width);
  c.height = Math.ceil(vp.height);
  const ctx = c.getContext("2d", { willReadFrequently: true })!;
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, c.width, c.height);
  await p.render({ canvasContext: ctx, viewport: vp }).promise;
  const d = ctx.getImageData(0, 0, c.width, c.height);
  return { data: d.data, width: d.width, height: d.height };
}

async function pageText(doc: PDFDocumentProxy, index: number) {
  const tc = await (await doc.getPage(index + 1)).getTextContent();
  return tc.items.map((it) => ("str" in it ? it.str + (it.hasEOL ? "\n" : " ") : "")).join("");
}

interface PairResult {
  a: number | null;
  b: number | null;
  pixels: number;
  added: number;
  removed: number;
}

function PxCanvas({ img, label }: { img: vw.Px | null; label: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = ref.current;
    if (!c || !img) return;
    c.width = img.width;
    c.height = img.height;
    c.getContext("2d")!.putImageData(new ImageData(new Uint8ClampedArray(img.data), img.width, img.height), 0, 0);
  }, [img]);
  if (!img) return <div className="aspect-[3/4] w-full rounded-md bg-surface-container-low flex items-center justify-center text-body-sm text-on-surface-variant">No page</div>;
  return <canvas ref={ref} role="img" aria-label={label} className="block w-full h-auto rounded-md bg-white ring-1 ring-outline-variant/40" />;
}

function Side({ label, pdf, meta }: { label: string; pdf: ReturnType<typeof useOnePdf>; meta: string }) {
  return (
    <div className={PANEL}>
      <div className="font-headline-sm text-headline-sm text-on-surface font-bold">{label}</div>
      {pdf.first ? (
        <FileInspectorCard file={pdf.first} extra={<button type="button" onClick={() => pdf.clearFiles()} className="self-start rounded-full bg-surface-container-low px-3 py-1.5 text-label-sm font-label-sm text-on-surface hover:bg-surface-container">Change file</button>} />
      ) : (
        <PdfDropzone compact onFiles={(l) => pdf.addFiles(l)} acceptAttr={pdf.acceptAttr} meta={meta} title={`Drop the ${label.toLowerCase()}`} />
      )}
      {pdf.notice && <Notice>{pdf.notice}</Notice>}
    </div>
  );
}

type CompareView = "side" | "diff" | "text";

export function ComparePdf({ tool }: { tool: PdfTool }) {
  const A = useOnePdf();
  const B = useOnePdf();
  const da = usePdfjsDoc(A.bytes);
  const db = usePdfjsDoc(B.bytes);
  const [results, setResults] = useState<PairResult[] | null>(null);
  const [progress, setProgress] = useState(0);
  const [pick, setPick] = useState(0);
  const [view, setView] = useState<CompareView>("diff");
  const [tolerance, setTolerance] = useState(24);
  const [onlyChanged, setOnlyChanged] = useState(true);
  const [detail, setDetail] = useState<{ a: vw.Px | null; b: vw.Px | null; diff: vw.Px | null; text: vw.TextChange[] } | null>(null);
  const both = da.doc && db.doc;

  // Overview of every page pair at low resolution.
  useEffect(() => {
    let on = true;
    setResults(null);
    setPick(0);
    if (!da.doc || !db.doc) return;
    (async () => {
      const pairs = vw.pagePairs(da.doc!.numPages, db.doc!.numPages);
      const out: PairResult[] = [];
      for (const [i, [a, b]] of pairs.entries()) {
        if (!on) return;
        if (a === null || b === null) out.push({ a, b, pixels: 1, added: 0, removed: 0 });
        else {
          const [pa, pb, ta, tb] = await Promise.all([pagePixels(da.doc!, a, 0.5), pagePixels(db.doc!, b, 0.5), pageText(da.doc!, a), pageText(db.doc!, b)]);
          const W = Math.max(pa.width, pb.width);
          const H = Math.max(pa.height, pb.height);
          const d = diffPx(vw.padTo(pa, W, H), vw.padTo(pb, W, H), tolerance);
          const t = vw.textChanges(ta, tb);
          out.push({ a, b, pixels: d.changed / d.total, added: t.added, removed: t.removed });
        }
        setProgress((i + 1) / pairs.length);
      }
      if (on) setResults(out);
    })().catch(() => on && setResults([]));
    return () => {
      on = false;
    };
  }, [da.doc, db.doc, tolerance]);

  const changed = (r: PairResult) => r.pixels > 0.0005 || r.added + r.removed > 0;
  const list = (results ?? []).map((r, i) => ({ r, i })).filter(({ r }) => !onlyChanged || changed(r));
  const current = results?.[pick];

  useEffect(() => {
    let on = true;
    setDetail(null);
    if (!da.doc || !db.doc || !current) return;
    (async () => {
      const [pa, pb] = await Promise.all([current.a !== null ? pagePixels(da.doc!, current.a, 1.5) : null, current.b !== null ? pagePixels(db.doc!, current.b, 1.5) : null]);
      const [ta, tb] = await Promise.all([current.a !== null ? pageText(da.doc!, current.a) : "", current.b !== null ? pageText(db.doc!, current.b) : ""]);
      let diff: vw.Px | null = null;
      if (pa && pb) {
        const W = Math.max(pa.width, pb.width);
        const H = Math.max(pa.height, pb.height);
        diff = diffPx(vw.padTo(pa, W, H), vw.padTo(pb, W, H), tolerance).image;
      }
      if (on) setDetail({ a: pa, b: pb, diff, text: vw.textChanges(ta, tb).parts });
    })();
    return () => {
      on = false;
    };
  }, [current, da.doc, db.doc, tolerance]);

  const summary: ReactNode = results && (
    <p className="text-body-sm text-on-surface">
      {results.filter(changed).length === 0 ? "No visible or text differences found." : `${results.filter(changed).length} of ${results.length} pages differ.`}
      {da.doc && db.doc && da.doc.numPages !== db.doc.numPages && ` The original has ${da.doc.numPages} pages and the changed version ${db.doc.numPages}.`}
    </p>
  );

  return (
    <PdfWorkspaceGrid
      left={
        <>
          <Side label="Original" pdf={A} meta={tool.dropzoneMeta} />
          <Side label="Changed version" pdf={B} meta={tool.dropzoneMeta} />
          {(da.err || db.err) && <Notice>{da.err || db.err}</Notice>}
          {both && (
            <div className={PANEL}>
              <RangeInput label="Ignore tiny differences" value={tolerance} min={0} max={128} onChange={setTolerance} />
              <ToggleRow checked={onlyChanged} onChange={setOnlyChanged} label="List only pages that differ" />
              {!results ? <p className="text-body-sm text-on-surface-variant">Comparing pages… {Math.round(progress * 100)}%</p> : summary}
              {results && (
                <ul className="flex flex-col gap-1 max-h-72 overflow-auto">
                  {list.map(({ r, i }) => (
                    <li key={i}>
                      <button type="button" onClick={() => setPick(i)} className={`w-full flex items-center justify-between gap-2 rounded-md px-2.5 py-1.5 text-left text-body-sm ${pick === i ? "bg-primary-container/40 text-on-surface" : "hover:bg-surface-container-low text-on-surface"}`}>
                        <span>Page {i + 1}{r.a === null ? " (only in changed)" : r.b === null ? " (only in original)" : ""}</span>
                        <span className="text-label-sm text-on-surface-variant tabular-nums">{changed(r) ? `${(r.pixels * 100).toFixed(1)}% · +${r.added} −${r.removed} words` : "same"}</span>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}
        </>
      }
      right={
        both &&
        results &&
        current && (
          <div className={PANEL}>
            <SegmentedControl<CompareView> columns={3} value={view} onChange={setView} options={[{ value: "diff", label: "Highlight" }, { value: "side", label: "Side by side" }, { value: "text", label: "Text changes" }]} />
            {!detail ? (
              <p className="text-body-sm text-on-surface-variant">Rendering page {pick + 1}…</p>
            ) : view === "side" ? (
              <div className="grid grid-cols-2 gap-2">
                <PxCanvas img={detail.a} label={`Original page ${pick + 1}`} />
                <PxCanvas img={detail.b} label={`Changed page ${pick + 1}`} />
              </div>
            ) : view === "diff" ? (
              detail.diff ? <PxCanvas img={detail.diff} label={`Differences on page ${pick + 1}`} /> : <Notice tone="info">This page exists in only one file.</Notice>
            ) : (
              <div className="max-h-[640px] overflow-auto rounded-md bg-surface-container-lowest p-3 text-body-sm leading-relaxed whitespace-pre-wrap text-on-surface">
                {detail.text.every((p) => p.kind === "same") && <p className="mb-2 text-on-surface-variant">The text on this page is the same.</p>}
                {detail.text.map((p, i) => (p.kind === "same" ? <span key={i}>{p.text}</span> : p.kind === "added" ? <ins key={i} className="bg-primary/15 text-primary no-underline rounded px-0.5">{p.text}</ins> : <del key={i} className="bg-error/15 text-error rounded px-0.5">{p.text}</del>))}
              </div>
            )}
            <p className="text-label-sm text-outline">{view === "diff" ? "Changed areas are marked in pink over a faded copy of the original." : view === "text" ? "Added words are green, removed words red and struck through." : "Original on the left, changed version on the right."}</p>
            <PageStepper page={pick} total={results.length} onChange={setPick} />
          </div>
        )
      }
    />
  );
}
