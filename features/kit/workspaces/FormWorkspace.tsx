"use client";

import { useDeferredValue, useEffect, useRef, useState } from "react";
import Icon from "@/components/common/Icon";
import CopyButton from "@/components/tools/CopyButton";
import DownloadButton from "@/components/tools/DownloadButton";
import type { FormField, FormResult, FormToolSpec, OptionValues } from "../types";
import { previewDoc } from "./previewDoc";
import { useClipboard } from "@/hooks/useClipboard";

const CARD = "rounded-[18px] bg-surface-container-lowest shadow-sm";
const INPUT =
  "w-full h-11 rounded-xl bg-surface-container-low px-3 text-body-md text-on-surface shadow-[inset_0_0_0_1px_var(--line)] focus:shadow-[inset_0_0_0_2px_var(--c-on-surface)] outline-none";
const BTN =
  "inline-flex items-center gap-1.5 h-9 px-3 rounded-full text-body-sm bg-surface-container hover:bg-surface-container-high text-on-surface transition-colors disabled:opacity-40";

const pad = (n: number) => String(n).padStart(2, "0");
const localDate = (d = new Date()) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const localDateTime = (d = new Date()) => `${localDate(d)}T${pad(d.getHours())}:${pad(d.getMinutes())}`;

/** Resolve "today" / "now" defaults in the visitor's own time zone. */
function initialValues(fields: FormField[]): OptionValues {
  return Object.fromEntries(
    fields.map((f) => {
      if (f.default === "today") return [f.id, localDate()];
      if (f.default === "now") return [f.id, f.type === "time" ? localDateTime().slice(11) : localDateTime()];
      return [f.id, f.default];
    })
  );
}

/** The browser's own colour parser: any CSS colour → #rrggbb for the native picker (null if it can't say). */
function toPickerHex(value: string): string | null {
  if (typeof document === "undefined") return null;
  const ctx = document.createElement("canvas").getContext("2d");
  if (!ctx) return null;
  ctx.fillStyle = "#010203";
  ctx.fillStyle = value.trim();
  const out = String(ctx.fillStyle);
  if (out === "#010203" && value.trim().toLowerCase() !== "#010203") return null;
  if (/^#[0-9a-f]{6}$/i.test(out)) return out;
  const m = out.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)/);
  return m ? "#" + m.slice(1, 4).map((n) => Number(n).toString(16).padStart(2, "0")).join("") : null;
}

const failure = (e: unknown): FormResult => ({ note: e instanceof Error ? e.message : String(e), error: true });

function Field({ f, value, onChange }: { f: FormField; value: string | number | boolean; onChange: (v: string | number | boolean) => void }) {
  const id = `fld-${f.id}`;
  const hint = "hint" in f && f.hint ? <p className="mt-1 text-label-sm text-tx-faint">{f.hint}</p> : null;

  if (f.type === "toggle") {
    return (
      <label htmlFor={id} className="flex items-center gap-2.5 min-h-[44px] cursor-pointer select-none text-body-md sm:col-span-2">
        <input id={id} type="checkbox" className="h-4 w-4 accent-[var(--c-primary)]" checked={Boolean(value)} onChange={(e) => onChange(e.target.checked)} />
        {f.label}
      </label>
    );
  }

  let control;
  if (f.type === "colorText") {
    const hex = toPickerHex(String(value)) ?? "#000000";
    control = (
      <div className="flex gap-2">
        <input
          type="color"
          aria-label={`${f.label}: picker`}
          className="h-11 w-12 shrink-0 cursor-pointer rounded-xl bg-surface-container-low p-1 shadow-[inset_0_0_0_1px_var(--line)]"
          value={hex}
          onChange={(e) => onChange(e.target.value)}
        />
        <input
          id={id}
          type="text"
          className={`${INPUT} font-mono`}
          value={String(value)}
          autoComplete="off"
          spellCheck={false}
          onChange={(e) => onChange(e.target.value)}
        />
      </div>
    );
  } else if (f.type === "number" && "slider" in f && f.slider) {
    const num = typeof value === "number" ? value : Number(value) || 0;
    control = (
      <div className="flex items-center gap-3">
        <input
          type="range"
          aria-label={`${f.label}: slider`}
          className="min-w-0 flex-1 h-11 accent-[var(--c-on-surface)] cursor-pointer"
          min={f.min ?? 0}
          max={f.max ?? 100}
          step={f.step ?? 1}
          value={num}
          onChange={(e) => onChange(Number(e.target.value))}
        />
        <div className="relative w-24 shrink-0">
          <input
            id={id}
            type="number"
            inputMode="decimal"
            className={`${INPUT} ${f.suffix ? "pr-9" : ""}`}
            value={String(value)}
            min={f.min}
            max={f.max}
            step={f.step ?? "any"}
            onChange={(e) => onChange(e.target.value === "" ? "" : Number(e.target.value))}
          />
          {f.suffix && <span className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-body-sm text-tx-faint">{f.suffix}</span>}
        </div>
      </div>
    );
  } else if (f.type === "select") {
    control = (
      <select id={id} className={INPUT} value={String(value)} onChange={(e) => onChange(e.target.value)}>
        {f.options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    );
  } else if (f.type === "textarea") {
    control = (
      <textarea
        id={id}
        rows={f.rows ?? 5}
        className={`${INPUT} h-auto py-2.5 resize-y`}
        value={String(value)}
        placeholder={f.placeholder}
        spellCheck={false}
        onChange={(e) => onChange(e.target.value)}
      />
    );
  } else {
    const type =
      f.type === "number" ? "number" : f.type === "datetime" ? "datetime-local" : f.type === "text" ? "text" : f.type;
    const suffix = "suffix" in f ? f.suffix : undefined;
    control = (
      <div className="relative">
        <input
          id={id}
          type={type}
          inputMode={f.type === "number" ? "decimal" : undefined}
          className={`${INPUT} ${suffix ? "pr-14" : ""} ${f.type === "color" ? "p-1 cursor-pointer" : ""}`}
          value={String(value)}
          min={f.type === "number" ? f.min : undefined}
          max={f.type === "number" ? f.max : undefined}
          step={f.type === "number" ? (f.step ?? "any") : undefined}
          placeholder={f.type === "text" ? f.placeholder : undefined}
          autoComplete="off"
          spellCheck={false}
          onChange={(e) => onChange(f.type === "number" ? (e.target.value === "" ? "" : Number(e.target.value)) : e.target.value)}
        />
        {suffix && (
          <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-body-sm text-tx-faint">{suffix}</span>
        )}
      </div>
    );
  }

  return (
    <div className={f.type === "textarea" ? "sm:col-span-2" : ""}>
      <label htmlFor={id} className="block mb-1.5 text-label-md font-medium text-on-surface">
        {f.label}
      </label>
      {control}
      {hint}
    </div>
  );
}

/** One colour chip; clicking copies its value. The chip colour is user content, so it is set inline. */
function Swatch({ color, label, value }: { color: string; label?: string; value?: string }) {
  const { copied, copy } = useClipboard();
  const text = value ?? color;
  return (
    <li className="min-w-0">
      <button
        type="button"
        onClick={() => void copy(text)}
        title={`Copy ${text}`}
        aria-label={`Copy ${label ? `${label} ` : ""}${text}`}
        className="relative block w-full h-16 rounded-xl shadow-[inset_0_0_0_1px_var(--line)] cursor-copy focus-visible:outline-2 focus-visible:outline-offset-2"
        style={{ background: color }}
      >
        {copied && (
          <span className="absolute inset-x-2 bottom-2 inline-flex items-center justify-center gap-1 rounded-full bg-surface-container-lowest/90 text-on-surface text-label-sm py-0.5">
            <Icon name="check" size={14} /> Copied
          </span>
        )}
      </button>
      {label && <p className="mt-1.5 text-label-sm text-on-surface-variant truncate">{label}</p>}
      <p className="font-mono text-[12px] text-on-surface truncate" title={text}>{text}</p>
    </li>
  );
}

/** Fields on the left, live results on the right. */
export default function FormWorkspace({ spec }: { spec: FormToolSpec }) {
  const [values, setValues] = useState<OptionValues>(() => initialValues(spec.fields));
  const [seed, setSeed] = useState(0);
  const [tick, setTick] = useState(0);
  const [result, setResult] = useState<FormResult>({});
  const [working, setWorking] = useState(false);
  const runId = useRef(0);
  const dValues = useDeferredValue(values);

  useEffect(() => {
    if (!spec.live) return;
    const t = setInterval(() => setTick((n) => n + 1), 1000);
    return () => clearInterval(t);
  }, [spec.live]);

  useEffect(() => {
    const id = ++runId.current;
    let r: FormResult | Promise<FormResult>;
    try {
      r = spec.compute({ ...dValues, __seed: seed, __tick: tick });
    } catch (e) {
      r = failure(e);
    }
    if (r instanceof Promise) {
      setWorking(true);
      r.catch(failure).then((res) => {
        if (id === runId.current) {
          setResult(res);
          setWorking(false);
        }
      });
    } else {
      setResult(r);
      setWorking(false);
    }
  }, [spec, dValues, seed, tick]);

  const primary = result.results?.filter((r) => r.primary) ?? [];
  const rest = result.results?.filter((r) => !r.primary) ?? [];
  const copyAll = (result.results ?? []).map((r) => `${r.label}: ${r.value}`).join("\n");
  /* A code result has its own Copy button; "Copy all" is only for labelled rows. */

  return (
    <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] gap-4 items-start">
      <section className={`${CARD} p-5`} aria-label="Inputs">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-4">
          {spec.fields.map((f) => (
            <Field key={f.id} f={f} value={values[f.id]} onChange={(v) => setValues((s) => ({ ...s, [f.id]: v }))} />
          ))}
        </div>
        <div className="mt-5 flex flex-wrap gap-2">
          {spec.swap && (
            <button
              type="button"
              className={BTN}
              onClick={() => {
                const [a, b] = spec.swap!;
                setValues((s) => ({ ...s, [a]: s[b], [b]: s[a] }));
              }}
            >
              <Icon name="swap_horiz" size={16} /> Swap
            </button>
          )}
          {spec.random && (
            <button type="button" className={BTN} onClick={() => setSeed((n) => n + 1)}>
              <Icon name="refresh" size={16} /> New
            </button>
          )}
          <button type="button" className={BTN} onClick={() => setValues(initialValues(spec.fields))}>
            <Icon name="restart_alt" size={16} /> Reset
          </button>
        </div>
      </section>

      <section className={`${CARD} overflow-hidden min-w-0`} aria-label="Result" aria-live="polite">
        <div className="flex flex-wrap items-center justify-between gap-2 px-5 py-3 border-b border-line">
          <span className="font-medium text-on-surface">Result</span>
          <div className="flex items-center gap-1.5">
            {copyAll && !result.code && <CopyButton value={copyAll} className={BTN} iconSize={16} label="Copy all" />}
            {result.download && (
              <DownloadButton
                value={result.download.content}
                filename={result.download.filename}
                mime={result.download.mime}
                className={BTN}
                iconSize={16}
                label="Download"
              />
            )}
          </div>
        </div>

        {working && <p className="px-5 pt-4 text-body-sm text-on-surface-variant">Working…</p>}
        {result.note && (
          <p
            role={result.error ? "alert" : "status"}
            className={`mx-5 mt-4 rounded-xl px-3 py-2 text-body-sm ${
              result.error ? "bg-error-container text-on-error-container" : "bg-surface-container text-on-surface-variant"
            }`}
          >
            {result.note}
          </p>
        )}

        {primary.map((r) => (
          <div key={r.label} className="px-5 pt-5 flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="text-label-md text-on-surface-variant">{r.label}</p>
              <p className="mt-1 font-display text-[clamp(28px,4vw,40px)] leading-tight text-on-surface break-words tabular-nums">
                {r.value}
              </p>
              {r.hint && <p className="mt-1 text-body-sm text-tx-faint">{r.hint}</p>}
            </div>
            <CopyButton value={r.value} className={BTN} iconSize={16} iconOnly title={`Copy ${r.label}`} />
          </div>
        ))}

        {rest.length > 0 && (
          <dl className="px-5 py-4 grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-3">
            {rest.map((r) => (
              <div key={r.label} className="flex items-start justify-between gap-2 min-w-0 border-b border-line pb-2.5">
                <div className="min-w-0">
                  <dt className="text-label-sm text-on-surface-variant">{r.label}</dt>
                  <dd className="font-mono tabular-nums text-[15px] text-on-surface break-words">{r.value}</dd>
                  {r.hint && <dd className="text-label-sm text-tx-faint">{r.hint}</dd>}
                </div>
                <CopyButton value={r.value} className="icon-btn !w-8 !h-8 shrink-0" iconSize={15} iconOnly title={`Copy ${r.label}`} />
              </div>
            ))}
          </dl>
        )}

        {result.preview && (
          <div className="px-5 pt-5">
            <iframe
              title="Live preview"
              sandbox=""
              loading="lazy"
              srcDoc={previewDoc(result.preview)}
              className="block w-full rounded-xl shadow-[inset_0_0_0_1px_var(--line)] bg-surface-container-low"
              style={{ height: result.preview.height ?? 280 }}
            />
          </div>
        )}

        {result.swatches && result.swatches.length > 0 && (
          <ul className="px-5 pt-5 grid grid-cols-[repeat(auto-fill,minmax(112px,1fr))] gap-3" aria-label="Colours">
            {result.swatches.map((sw, i) => (
              <Swatch key={`${sw.color}-${i}`} {...sw} />
            ))}
          </ul>
        )}

        {result.code && (
          <div className="px-5 pt-4 pb-5">
            <div className="flex items-center justify-between gap-2 mb-2">
              <span className="text-label-md font-medium text-on-surface">{result.code.label ?? "Output"}</span>
              <CopyButton value={result.code.text} className={BTN} iconSize={16} label="Copy" />
            </div>
            <pre
              tabIndex={0}
              aria-label={result.code.label ?? "Output"}
              className="max-h-[520px] overflow-auto rounded-xl bg-surface-container-low p-4 font-mono text-[13px] leading-relaxed text-on-surface whitespace-pre focus-visible:outline-2 focus-visible:outline-offset-2"
            >
              {result.code.text}
            </pre>
          </div>
        )}

        {result.svg && (
          <div className="px-5 py-5 flex justify-center bg-white" dangerouslySetInnerHTML={{ __html: result.svg }} />
        )}

        {result.table && (
          <div className="px-5 pb-5">
            {result.table.caption && <p className="pt-2 pb-2 text-label-md font-medium text-on-surface">{result.table.caption}</p>}
            {result.table.columns.length > 2 && (
              <p className="sm:hidden pb-1 text-label-sm text-tx-faint flex items-center gap-1">
                <Icon name="swipe" size={14} /> Swipe the table sideways to see every column.
              </p>
            )}
            <div
              className="overflow-x-auto overscroll-x-contain focus-visible:outline-2 focus-visible:outline-offset-2 rounded"
              tabIndex={0}
              role="region"
              aria-label={result.table.caption ?? "Results table"}
            >
            <table className="w-full text-body-sm tabular-nums">
              <thead>
                <tr className="text-left text-on-surface-variant">
                  {result.table.columns.map((c) => (
                    <th key={c} scope="col" className="py-2 pr-4 font-medium whitespace-nowrap border-b border-line">
                      {c}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {result.table.rows.map((row, i) => (
                  <tr key={i} className="border-b border-line last:border-b-0">
                    {row.map((cell, j) => (
                      <td key={j} className="py-2 pr-4 whitespace-nowrap font-mono text-[13px]">
                        {cell}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
            </div>
          </div>
        )}

        {!result.results?.length && !result.table && !result.svg && !result.code && !result.preview && !result.swatches?.length && !result.note && !working && (
          <p className="px-5 py-8 text-body-md text-tx-faint">Fill in the fields to see the result.</p>
        )}
      </section>
    </div>
  );
}
