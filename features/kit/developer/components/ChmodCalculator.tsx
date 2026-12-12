"use client";

import { useState } from "react";
import CopyButton from "@/components/tools/CopyButton";
import { chmodSymbolicArg, describeMode, formatOctalMode, parseOctalMode, parseSymbolicMode, toSymbolicMode, umaskFor } from "../engines";

const CARD = "rounded-[18px] bg-surface-container-lowest shadow-sm";
const INPUT =
  "w-full h-11 rounded-xl bg-surface-container-low px-3 font-mono text-body-md text-on-surface shadow-[inset_0_0_0_1px_var(--line)] focus:shadow-[inset_0_0_0_2px_var(--c-on-surface)] outline-none";
const BTN =
  "inline-flex items-center gap-1.5 h-9 px-3 rounded-full text-body-sm bg-surface-container hover:bg-surface-container-high text-on-surface transition-colors";

const WHO = [
  { name: "Owner", shift: 6 },
  { name: "Group", shift: 3 },
  { name: "Others", shift: 0 },
];
const WHAT = [
  { name: "Read", bit: 4 },
  { name: "Write", bit: 2 },
  { name: "Execute", bit: 1 },
];
const SPECIAL = [
  { name: "Setuid", bit: 0o4000, hint: "Run as the file's owner" },
  { name: "Setgid", bit: 0o2000, hint: "Run with the file's group" },
  { name: "Sticky", bit: 0o1000, hint: "Only owners delete (folders)" },
];
const PRESETS = ["644", "755", "600", "700", "664", "775", "400", "777"];

/** chmod calculator: checkboxes, octal and symbolic inputs all stay in sync. */
export default function ChmodCalculator() {
  const [mode, setMode] = useState(0o644);
  const [octalText, setOctalText] = useState("644");
  const [symText, setSymText] = useState("rw-r--r--");
  const [file, setFile] = useState("file.txt");
  const [error, setError] = useState<string | null>(null);

  const apply = (m: number, from?: "octal" | "sym") => {
    setMode(m);
    setError(null);
    if (from !== "octal") setOctalText(formatOctalMode(m));
    if (from !== "sym") setSymText(toSymbolicMode(m));
  };
  const toggle = (bit: number) => apply(mode ^ bit);
  const target = file.trim() || "file";
  const octal = formatOctalMode(mode);
  const commands = [`chmod ${octal} ${target}`, `chmod ${chmodSymbolicArg(mode)} ${target}`];

  return (
    <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] gap-4 items-start">
      <section className={`${CARD} p-5`} aria-label="Permissions">
        <table className="w-full text-body-md">
          <thead>
            <tr className="text-left text-label-md text-on-surface-variant">
              <th scope="col" className="pb-2 font-medium">
                <span className="sr-only">Who</span>
              </th>
              {WHAT.map((w) => (
                <th key={w.name} scope="col" className="pb-2 font-medium text-center">
                  {w.name}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {WHO.map((p) => (
              <tr key={p.name} className="border-t border-line">
                <th scope="row" className="py-3 text-left font-medium text-on-surface">
                  {p.name}
                </th>
                {WHAT.map((w) => {
                  const bit = w.bit << p.shift;
                  return (
                    <td key={w.name} className="py-3 text-center">
                      <input
                        type="checkbox"
                        checked={Boolean(mode & bit)}
                        onChange={() => toggle(bit)}
                        aria-label={`${p.name} ${w.name.toLowerCase()}`}
                        className="h-5 w-5 accent-[var(--c-primary)] cursor-pointer"
                      />
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>

        <fieldset className="mt-4 border-t border-line pt-4">
          <legend className="text-label-md font-medium text-on-surface-variant mb-2">Special bits</legend>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            {SPECIAL.map((s) => (
              <label key={s.name} className="flex items-start gap-2 cursor-pointer">
                <input type="checkbox" checked={Boolean(mode & s.bit)} onChange={() => toggle(s.bit)} className="mt-1 h-4 w-4 accent-[var(--c-primary)]" />
                <span>
                  <span className="block text-body-md text-on-surface">{s.name}</span>
                  <span className="block text-label-sm text-tx-faint">{s.hint}</span>
                </span>
              </label>
            ))}
          </div>
        </fieldset>

        <div className="mt-5 grid grid-cols-2 gap-3">
          <label className="block">
            <span className="block text-label-md font-medium text-on-surface mb-1.5">Octal</span>
            <input
              value={octalText}
              inputMode="numeric"
              onChange={(e) => {
                setOctalText(e.target.value);
                try {
                  apply(parseOctalMode(e.target.value), "octal");
                } catch (err) {
                  setError((err as Error).message);
                }
              }}
              className={INPUT}
              aria-describedby="chmod-error"
            />
          </label>
          <label className="block">
            <span className="block text-label-md font-medium text-on-surface mb-1.5">Symbolic</span>
            <input
              value={symText}
              onChange={(e) => {
                setSymText(e.target.value);
                try {
                  apply(parseSymbolicMode(e.target.value), "sym");
                } catch (err) {
                  setError((err as Error).message);
                }
              }}
              className={INPUT}
              aria-describedby="chmod-error"
            />
          </label>
        </div>
        <p id="chmod-error" role={error ? "alert" : undefined} className={`mt-2 text-body-sm ${error ? "text-error" : "sr-only"}`}>
          {error ?? ""}
        </p>

        <div className="mt-4 flex flex-wrap gap-2" role="group" aria-label="Common permissions">
          {PRESETS.map((p) => (
            <button key={p} type="button" onClick={() => apply(parseInt(p, 8))} aria-pressed={octal === p} className={`${BTN} font-mono ${octal === p ? "!bg-on-surface !text-surface" : ""}`}>
              {p}
            </button>
          ))}
        </div>
      </section>

      <section className={`${CARD} p-5 min-w-0`} aria-label="Result" aria-live="polite">
        <p className="text-label-md text-on-surface-variant">Permissions</p>
        <p className="mt-1 font-mono text-[clamp(28px,4vw,40px)] leading-tight text-on-surface">
          {octal} <span className="text-on-surface-variant">·</span> -{toSymbolicMode(mode)}
        </p>
        <p className="mt-3 text-body-md text-on-surface-variant">{describeMode(mode)}</p>

        <label className="mt-5 block max-w-xs">
          <span className="block text-label-md font-medium text-on-surface mb-1.5">File or folder</span>
          <input value={file} onChange={(e) => setFile(e.target.value)} className={INPUT} spellCheck={false} />
        </label>

        <ul className="mt-4 space-y-2">
          {commands.map((c) => (
            <li key={c} className="flex items-center gap-2">
              <code className="flex-1 min-w-0 rounded-xl bg-surface-container-low px-4 py-3 font-mono text-[14px] text-on-surface break-all">{c}</code>
              <CopyButton value={c} className={BTN} iconSize={16} label="Copy" />
            </li>
          ))}
        </ul>

        <dl className="mt-5 grid grid-cols-2 gap-x-6 gap-y-3">
          <div>
            <dt className="text-label-sm text-on-surface-variant">umask for new files</dt>
            <dd className="font-mono text-[15px] text-on-surface">{umaskFor(mode, "file") ?? "—"}</dd>
            {umaskFor(mode, "file") === null && <dd className="text-label-sm text-tx-faint">A umask can't give new files execute permission.</dd>}
          </div>
          <div>
            <dt className="text-label-sm text-on-surface-variant">umask for new folders</dt>
            <dd className="font-mono text-[15px] text-on-surface">{umaskFor(mode, "dir")}</dd>
          </div>
        </dl>
      </section>
    </div>
  );
}
