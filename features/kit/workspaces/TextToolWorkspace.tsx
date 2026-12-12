"use client";

import { useDeferredValue, useEffect, useRef, useState } from "react";
import Icon from "@/components/common/Icon";
import CopyButton from "@/components/tools/CopyButton";
import DownloadButton from "@/components/tools/DownloadButton";
import OptionsBar from "./OptionsBar";
import { asResult, defaultOptions, type TextResult, type TextToolSpec } from "../types";

const PANE = "flex flex-col rounded-[18px] bg-surface-container-lowest shadow-sm overflow-hidden min-w-0";
const PANE_HEAD = "flex flex-wrap items-center justify-between gap-x-3 gap-y-1 px-4 py-2.5 border-b border-line";
const AREA =
  "w-full flex-1 min-h-[260px] resize-y bg-transparent p-4 text-body-md text-on-surface outline-none placeholder:text-tx-faint";
const BTN =
  "inline-flex items-center gap-1.5 h-9 px-3 rounded-full text-body-sm bg-surface-container hover:bg-surface-container-high text-on-surface transition-colors disabled:opacity-40";

const failure = (e: unknown): TextResult => ({ output: "", note: e instanceof Error ? e.message : String(e), error: true });

function safeRun(
  spec: TextToolSpec,
  input: string,
  opts: Record<string, string | number | boolean>,
  second: string
): TextResult | Promise<TextResult> {
  try {
    const r = spec.run(input, opts, second);
    return r instanceof Promise ? r.then(asResult, failure) : asResult(r);
  } catch (e) {
    return failure(e);
  }
}

/** Text in → text out, live, with options, stats, copy and download. */
export default function TextToolWorkspace({ spec }: { spec: TextToolSpec }) {
  const [input, setInput] = useState(spec.noInput ? "" : spec.sample);
  const [second, setSecond] = useState(spec.second?.sample ?? "");
  const [opts, setOpts] = useState(() => defaultOptions(spec.options));
  const [seed, setSeed] = useState(0); // regenerate for random tools

  const dInput = useDeferredValue(input);
  const dSecond = useDeferredValue(second);
  const [result, setResult] = useState<TextResult>({ output: "" });
  const [working, setWorking] = useState(false);
  const runId = useRef(0);
  useEffect(() => {
    const id = ++runId.current;
    const r = safeRun(spec, dInput, { ...opts, __seed: seed }, dSecond);
    if (r instanceof Promise) {
      setWorking(true);
      r.then((res) => {
        // Ignore results of runs that were superseded while they were working.
        if (id === runId.current) {
          setResult(res);
          setWorking(false);
        }
      });
    } else {
      setResult(r);
      setWorking(false);
    }
  }, [spec, dInput, opts, dSecond, seed]);

  const mono = spec.mono ? "font-mono text-[13px]" : "";
  const hasRandom = Boolean(spec.random || spec.noInput);

  return (
    <div className="flex flex-col gap-4">
      <OptionsBar
        options={spec.options ?? []}
        values={opts}
        onChange={(id, v) => setOpts((o) => ({ ...o, [id]: v }))}
      />

      <div className={`grid grid-cols-1 gap-4 ${spec.noInput ? "" : "lg:grid-cols-2"}`}>
        {!spec.noInput && (
          <div className="flex flex-col gap-4 min-w-0">
            <section className={PANE} aria-label={spec.inputLabel ?? "Input"}>
              <div className={PANE_HEAD}>
                <label htmlFor="kit-input" className="font-medium text-on-surface">
                  {spec.inputLabel ?? "Your text"}
                </label>
                <div className="flex items-center gap-1.5">
                  <button type="button" className={BTN} onClick={() => setInput(spec.sample)}>
                    <Icon name="auto_fix_high" size={16} /> Sample
                  </button>
                  <button type="button" className={BTN} onClick={() => setInput("")} disabled={!input}>
                    <Icon name="close" size={16} /> Clear
                  </button>
                </div>
              </div>
              <textarea
                id="kit-input"
                className={`${AREA} ${mono}`}
                value={input}
                placeholder={spec.placeholder ?? "Type or paste text…"}
                spellCheck={false}
                onChange={(e) => setInput(e.target.value)}
              />
              <p className="px-4 py-2 border-t border-line text-label-sm text-tx-faint tabular-nums">
                {input.length.toLocaleString()} characters · {input ? input.split("\n").length.toLocaleString() : 0} lines
              </p>
            </section>

            {spec.second && (
              <section className={PANE} aria-label={spec.second.label}>
                <div className={PANE_HEAD}>
                  <label htmlFor="kit-second" className="font-medium text-on-surface">
                    {spec.second.label}
                  </label>
                </div>
                <textarea
                  id="kit-second"
                  className={`${AREA} ${mono}`}
                  value={second}
                  placeholder={spec.second.placeholder ?? "Type or paste text…"}
                  spellCheck={false}
                  onChange={(e) => setSecond(e.target.value)}
                />
              </section>
            )}
          </div>
        )}

        <section className={PANE} aria-label={spec.outputLabel ?? "Result"}>
          <div className={PANE_HEAD}>
            <span className="font-medium text-on-surface">{spec.outputLabel ?? "Result"}</span>
            <div className="flex items-center gap-1.5">
              {hasRandom && (
                <button type="button" className={BTN} onClick={() => setSeed((s) => s + 1)}>
                  <Icon name="refresh" size={16} /> New
                </button>
              )}
              <CopyButton
                value={result.output}
                className={BTN}
                iconSize={16}
                label={result.items ? "Copy all" : "Copy"}
              />
              <DownloadButton
                value={result.output}
                filename={spec.downloadName ?? "output.txt"}
                className={BTN}
                iconSize={16}
                label="Download"
              />
            </div>
          </div>

          {result.stats && result.stats.length > 0 && (
            <dl className="flex flex-wrap gap-x-6 gap-y-2 px-4 py-3 border-b border-line">
              {result.stats.map((s) => (
                <div key={s.label}>
                  <dt className="text-label-sm text-on-surface-variant">{s.label}</dt>
                  <dd className="font-mono tabular-nums text-[15px] text-on-surface">
                    {typeof s.value === "number" ? s.value.toLocaleString() : s.value}
                  </dd>
                </div>
              ))}
            </dl>
          )}

          {working && (
            <p role="status" className="mx-4 mt-3 text-body-sm text-on-surface-variant">
              Working…
            </p>
          )}
          {result.note && (
            <p
              role={result.error ? "alert" : "status"}
              className={`mx-4 mt-3 rounded-xl px-3 py-2 text-body-sm ${
                result.error ? "bg-error-container text-on-error-container" : "bg-surface-container text-on-surface-variant"
              }`}
            >
              {result.note}
            </p>
          )}

          {result.items ? (
            <ul className="flex-1 overflow-y-auto max-h-[640px] divide-y divide-line" aria-label={spec.outputLabel ?? "Result"}>
              {result.items.map((it) => (
                <li key={it.label} className="flex items-center gap-3 px-4 py-3">
                  <div className="min-w-0 flex-1">
                    <p className="text-label-sm text-on-surface-variant">{it.label}</p>
                    <p className="mt-0.5 text-[17px] text-on-surface break-words">{it.value || "\u00a0"}</p>
                  </div>
                  <CopyButton value={it.value} className={BTN} iconSize={16} title={`Copy ${it.label}`} />
                </li>
              ))}
            </ul>
          ) : (
          <textarea
            aria-label={spec.outputLabel ?? "Result"}
            readOnly
            className={`${AREA} ${mono}`}
            value={result.output}
            placeholder="The result appears here as you type."
          />
          )}
        </section>
      </div>
    </div>
  );
}
