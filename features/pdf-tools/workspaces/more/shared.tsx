"use client";

/** Building blocks for the PDF tools added in Phase 2: inputs in the PDF control style, a live page preview, file loading. */
import { useEffect, useRef, useState, type ReactNode } from "react";
import Icon from "@/components/common/Icon";
import { usePdfFiles } from "../../components/usePdfFiles";
import { getPdfjs } from "../../engines/pdfRender";
import { loadFontBytes } from "../../engines/pdfFonts";
import { parsePageRanges } from "../../engines/pageMath";

export const PANEL = "bg-surface-container-lowest rounded-xl p-space-md shadow-sm flex flex-col gap-space-md";
const LABEL = "font-label-sm text-label-sm text-on-surface-variant uppercase tracking-wider font-semibold";
const FIELD = "bg-surface-container-lowest rounded-md px-2.5 py-1.5 text-label-sm font-label-sm text-on-surface focus:outline-none focus:ring-1 focus:ring-primary shadow-sm disabled:opacity-50";

export function TextField({ label, value, onChange, placeholder, disabled, hint, type = "text", autoComplete }: { label: string; value: string; onChange: (v: string) => void; placeholder?: string; disabled?: boolean; hint?: string; type?: string; autoComplete?: string }) {
  return (
    <label className="flex flex-col gap-1 min-w-0">
      <span className={LABEL}>{label}</span>
      <input type={type} autoComplete={autoComplete} value={value} placeholder={placeholder} disabled={disabled} onChange={(e) => onChange(e.target.value)} className={`${FIELD} min-h-[34px]`} />
      {hint && <span className="text-label-sm font-label-sm text-outline">{hint}</span>}
    </label>
  );
}

export function ColorInput({ label, value, onChange, disabled }: { label: string; value: string; onChange: (v: string) => void; disabled?: boolean }) {
  return (
    <label className="flex flex-col gap-1 min-w-0">
      <span className={LABEL}>{label}</span>
      <span className="flex items-center gap-2">
        <input type="color" value={/^#[0-9a-f]{6}$/i.test(value) ? value : "#000000"} disabled={disabled} onChange={(e) => onChange(e.target.value)} className="h-[34px] w-11 shrink-0 cursor-pointer rounded-md bg-surface-container-lowest p-1 shadow-sm" aria-label={`${label} picker`} />
        <input value={value} disabled={disabled} onChange={(e) => onChange(e.target.value)} className={`${FIELD} w-full min-h-[34px] font-mono`} aria-label={`${label} hex`} />
      </span>
    </label>
  );
}

export function RangeInput({ label, value, min, max, step = 1, suffix = "", onChange, disabled }: { label: string; value: number; min: number; max: number; step?: number; suffix?: string; onChange: (v: number) => void; disabled?: boolean }) {
  return (
    <label className="flex flex-col gap-1 min-w-0">
      <span className={`${LABEL} flex justify-between gap-2`}>
        <span>{label}</span>
        <span className="tabular-nums normal-case tracking-normal">
          {value}
          {suffix}
        </span>
      </span>
      <input type="range" value={value} min={min} max={max} step={step} disabled={disabled} onChange={(e) => onChange(Number(e.target.value))} className="w-full accent-[var(--c-primary)] h-6" />
    </label>
  );
}

/** "All pages" or a range like "1-3, 7". Returns zero-based indexes, or undefined for every page. */
export function PagesField({ value, onChange, total, disabled, label = "Pages" }: { value: string; onChange: (v: string) => void; total: number; disabled?: boolean; label?: string }) {
  const parsed = value.trim() ? parsePageRanges(value, total) : null;
  return (
    <TextField
      label={label}
      value={value}
      onChange={onChange}
      disabled={disabled}
      placeholder="All pages"
      hint={parsed === null ? `All ${total} pages. Or type pages like 1-3, 7.` : parsed.length ? `${parsed.length} of ${total} pages` : "No valid pages: use numbers like 2-5, 8"}
    />
  );
}

export const pagesFrom = (value: string, total: number): number[] | undefined => (value.trim() ? parsePageRanges(value, total) : undefined);

/** One PDF with its bytes read once. */
export function useOnePdf() {
  const files = usePdfFiles({ kind: "pdf", maxFiles: 1 });
  const first = files.files[0];
  const [bytes, setBytes] = useState<Uint8Array | null>(null);
  useEffect(() => {
    let live = true;
    setBytes(null);
    if (first) first.file.arrayBuffer().then((b) => live && setBytes(new Uint8Array(b)));
    return () => {
      live = false;
    };
  }, [first]);
  return { ...files, first, bytes };
}

export type FontChoice = "sans" | "sans-bold" | "serif" | "mono";
export const FONT_CHOICES: { value: FontChoice; label: string }[] = [
  { value: "sans", label: "Sans (Arimo)" },
  { value: "sans-bold", label: "Sans bold" },
  { value: "serif", label: "Serif (Tinos)" },
  { value: "mono", label: "Mono (Cousine)" },
];
const FONT_PATH: Record<FontChoice, string> = { sans: "/fonts/Arimo-Regular.ttf", "sans-bold": "/fonts/Arimo-Bold.ttf", serif: "/fonts/Tinos-Regular.ttf", mono: "/fonts/Cousine-Regular.ttf" };
export const fontBytes = (f: FontChoice) => loadFontBytes(FONT_PATH[f]);

/** Value that settles `ms` after the last change. */
export function useDebounced<T>(value: T, ms = 300): T {
  const [v, setV] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => setV(value), ms);
    return () => clearTimeout(t);
  }, [value, ms]);
  return v;
}

/** Render one page of a PDF (given as bytes) to fit the box; shows the real output, not an imitation. */
export function PdfPagePreview({ bytes, page, label, busy, maxHeight = 560, overlay }: { bytes: Uint8Array | null; page: number; label: string; busy?: boolean; maxHeight?: number; overlay?: ReactNode }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const [err, setErr] = useState<string | null>(null);
  useEffect(() => {
    let live = true;
    if (!bytes || !ref.current) return;
    (async () => {
      try {
        const pdfjs = await getPdfjs();
        const doc = await pdfjs.getDocument({ data: bytes.slice() }).promise;
        const p = await doc.getPage(Math.min(doc.numPages, page + 1));
        const base = p.getViewport({ scale: 1 });
        const scale = Math.min(2, (maxHeight * (window.devicePixelRatio || 1)) / base.height);
        const vp = p.getViewport({ scale });
        const c = ref.current;
        if (!live || !c) return;
        c.width = Math.floor(vp.width);
        c.height = Math.floor(vp.height);
        await p.render({ canvasContext: c.getContext("2d")!, viewport: vp }).promise;
        await doc.destroy();
        if (live) setErr(null);
      } catch (e) {
        if (live) setErr(e instanceof Error ? e.message : String(e));
      }
    })();
    return () => {
      live = false;
    };
  }, [bytes, page, maxHeight]);
  return (
    <div className="relative mx-auto w-fit max-w-full">
      <canvas ref={ref} role="img" aria-label={label} className={`block max-w-full h-auto rounded-md bg-white shadow ring-1 ring-outline-variant/40 transition-opacity ${busy ? "opacity-60" : ""}`} style={{ maxHeight }} />
      {overlay}
      {err && <p className="mt-2 text-label-sm text-error">Preview failed: {err}</p>}
    </div>
  );
}

/** Previous / next page buttons for a preview. */
export function PageStepper({ page, total, onChange }: { page: number; total: number; onChange: (p: number) => void }) {
  return (
    <div className="flex items-center justify-center gap-2">
      <button type="button" className="h-8 w-8 rounded-full bg-surface-container-low inline-flex items-center justify-center disabled:opacity-40" onClick={() => onChange(page - 1)} disabled={page <= 0} aria-label="Previous page">
        <Icon name="chevron_left" size={18} />
      </button>
      <span className="text-label-md font-label-md text-on-surface tabular-nums">
        Page {page + 1} of {total}
      </span>
      <button type="button" className="h-8 w-8 rounded-full bg-surface-container-low inline-flex items-center justify-center disabled:opacity-40" onClick={() => onChange(page + 1)} disabled={page >= total - 1} aria-label="Next page">
        <Icon name="chevron_right" size={18} />
      </button>
    </div>
  );
}

export function PreviewCard({ title = "Live Preview", children }: { title?: string; children: ReactNode }) {
  return (
    <div className={PANEL}>
      <div className="flex items-center gap-2 font-headline-sm text-headline-sm text-on-surface font-bold">
        <Icon name="visibility" size={20} className="text-primary" />
        {title}
      </div>
      {children}
    </div>
  );
}

export function Notice({ children, tone = "error" }: { children: ReactNode; tone?: "error" | "info" }) {
  return <div className={`p-2.5 rounded-lg font-body-sm text-body-sm ${tone === "error" ? "bg-error-container/30 text-error" : "bg-surface-container-low text-on-surface-variant"}`}>{children}</div>;
}

export const todayISO = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};
