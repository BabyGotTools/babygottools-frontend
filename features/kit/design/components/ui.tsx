"use client";

/** Small shared controls for the Design components, matching FormWorkspace's look (same classes and tokens). */
import { useState, type ReactNode } from "react";
import Icon from "@/components/common/Icon";
import CopyButton from "@/components/tools/CopyButton";

export const CARD = "rounded-[18px] bg-surface-container-lowest shadow-sm";
export const INPUT =
  "w-full h-11 rounded-xl bg-surface-container-low px-3 text-body-md text-on-surface shadow-[inset_0_0_0_1px_var(--line)] focus:shadow-[inset_0_0_0_2px_var(--c-on-surface)] outline-none";
export const BTN =
  "inline-flex items-center gap-1.5 h-9 px-3 rounded-full text-body-sm bg-surface-container hover:bg-surface-container-high text-on-surface transition-colors disabled:opacity-40";
export const BTN_PRIMARY = "inline-flex items-center gap-1.5 h-9 px-4 rounded-full text-body-sm bg-on-surface text-surface font-medium disabled:opacity-40";

export function Label({ htmlFor, children }: { htmlFor: string; children: ReactNode }) {
  return (
    <label htmlFor={htmlFor} className="block mb-1.5 text-label-md font-medium text-on-surface">
      {children}
    </label>
  );
}

export function Hint({ children }: { children: ReactNode }) {
  return <p className="mt-1 text-label-sm text-tx-faint">{children}</p>;
}

export function Slider({ id, label, value, min, max, step = 1, suffix, onChange, hint }: { id: string; label: string; value: number; min: number; max: number; step?: number; suffix?: string; onChange: (v: number) => void; hint?: string }) {
  return (
    <div>
      <Label htmlFor={id}>{label}</Label>
      <div className="flex items-center gap-3">
        <input type="range" aria-label={`${label}: slider`} className="min-w-0 flex-1 h-11 accent-[var(--c-on-surface)] cursor-pointer" min={min} max={max} step={step} value={value} onChange={(e) => onChange(Number(e.target.value))} />
        <div className="relative w-24 shrink-0">
          <input id={id} type="number" inputMode="decimal" className={`${INPUT} ${suffix ? "pr-9" : ""}`} min={min} max={max} step={step} value={Number.isFinite(value) ? value : ""} onChange={(e) => onChange(Number(e.target.value))} />
          {suffix && <span className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-body-sm text-tx-faint">{suffix}</span>}
        </div>
      </div>
      {hint && <Hint>{hint}</Hint>}
    </div>
  );
}

export function Select({ id, label, value, options, onChange, hint }: { id: string; label: string; value: string; options: { value: string; label: string }[]; onChange: (v: string) => void; hint?: string }) {
  return (
    <div>
      <Label htmlFor={id}>{label}</Label>
      <select id={id} className={INPUT} value={value} onChange={(e) => onChange(e.target.value)}>
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
      {hint && <Hint>{hint}</Hint>}
    </div>
  );
}

export function Toggle({ id, label, checked, onChange }: { id: string; label: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <label htmlFor={id} className="flex items-center gap-2.5 min-h-[44px] cursor-pointer select-none text-body-md text-on-surface">
      <input id={id} type="checkbox" className="h-4 w-4 accent-[var(--c-primary)]" checked={checked} onChange={(e) => onChange(e.target.checked)} />
      {label}
    </label>
  );
}

/** Hex colour with a native picker; the text box accepts what the picker can show (#rrggbb). */
export function ColorField({ id, label, value, onChange }: { id: string; label: string; value: string; onChange: (v: string) => void }) {
  const hex = /^#[0-9a-f]{6}$/i.test(value) ? value : "#000000";
  return (
    <div>
      <Label htmlFor={id}>{label}</Label>
      <div className="flex gap-2">
        <input type="color" aria-label={`${label}: picker`} className="h-11 w-12 shrink-0 cursor-pointer rounded-xl bg-surface-container-low p-1 shadow-[inset_0_0_0_1px_var(--line)]" value={hex} onChange={(e) => onChange(e.target.value)} />
        <input id={id} type="text" className={`${INPUT} font-mono`} value={value} spellCheck={false} autoComplete="off" onChange={(e) => onChange(e.target.value)} />
      </div>
    </div>
  );
}

export function CodeBlock({ label, text }: { label: string; text: string }) {
  return (
    <div>
      <div className="flex items-center justify-between gap-2 mb-2">
        <span className="text-label-md font-medium text-on-surface">{label}</span>
        <CopyButton value={text} className={BTN} iconSize={16} label="Copy" />
      </div>
      <pre tabIndex={0} aria-label={label} className="max-h-[420px] overflow-auto rounded-xl bg-surface-container-low p-4 font-mono text-[13px] leading-relaxed text-on-surface whitespace-pre focus-visible:outline-2 focus-visible:outline-offset-2">
        {text}
      </pre>
    </div>
  );
}

/** File picker with drag and drop. */
export function FileDrop({ accept, onFile, title, subtitle, icon = "upload_file" }: { accept: string; onFile: (f: File) => void; title: string; subtitle: string; icon?: string }) {
  const [over, setOver] = useState(false);
  return (
    <label
      onDragOver={(e) => {
        e.preventDefault();
        setOver(true);
      }}
      onDragLeave={() => setOver(false)}
      onDrop={(e) => {
        e.preventDefault();
        setOver(false);
        if (e.dataTransfer.files[0]) onFile(e.dataTransfer.files[0]);
      }}
      className={`${CARD} flex flex-col sm:flex-row items-center gap-4 p-5 cursor-pointer border-2 border-dashed transition-colors ${over ? "border-on-surface" : "border-transparent"}`}
    >
      <span className="h-14 w-14 shrink-0 rounded-xl bg-surface-container-low inline-flex items-center justify-center">
        <Icon name={icon} size={26} className="text-on-surface-variant" />
      </span>
      <span className="text-center sm:text-left min-w-0">
        <span className="block text-body-lg text-on-surface break-words">{title}</span>
        <span className="block text-body-sm text-on-surface-variant">{subtitle}</span>
      </span>
      <input
        type="file"
        accept={accept}
        className="sr-only"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) onFile(f);
          e.target.value = "";
        }}
      />
    </label>
  );
}

export function ErrorNote({ children }: { children: ReactNode }) {
  return (
    <p role="alert" className="rounded-xl bg-error-container text-on-error-container px-4 py-3 text-body-md">
      {children}
    </p>
  );
}

/** Draw an SVG string onto a canvas of the given size and return it as a PNG blob. */
export async function svgToPng(svg: string, width: number, height: number, background?: string): Promise<Blob> {
  const url = URL.createObjectURL(new Blob([svg], { type: "image/svg+xml" }));
  try {
    const img = new Image();
    img.decoding = "async";
    await new Promise<void>((res, rej) => {
      img.onload = () => res();
      img.onerror = () => rej(new Error("The SVG couldn't be drawn. It may use features browsers can't render as an image."));
      img.src = url;
    });
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(width));
    canvas.height = Math.max(1, Math.round(height));
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Your browser couldn't create a drawing surface.");
    if (background) {
      ctx.fillStyle = background;
      ctx.fillRect(0, 0, canvas.width, canvas.height);
    }
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    return await new Promise<Blob>((res, rej) => canvas.toBlob((b) => (b ? res(b) : rej(new Error("The image is too large for this browser. Try a smaller size."))), "image/png"));
  } finally {
    URL.revokeObjectURL(url);
  }
}

export function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
