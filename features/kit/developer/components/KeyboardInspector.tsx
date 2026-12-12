"use client";

import { useEffect, useState, type KeyboardEvent } from "react";
import CopyButton from "@/components/tools/CopyButton";
import { keyCombo, keyLocationName, shortcutMeaning, type KeyInfo } from "../engines";

const CARD = "rounded-[18px] bg-surface-container-lowest shadow-sm";
const BTN =
  "inline-flex items-center gap-1.5 h-9 px-3 rounded-full text-body-sm bg-surface-container hover:bg-surface-container-high text-on-surface transition-colors disabled:opacity-40";

interface Press extends KeyInfo {
  keyCode: number;
  repeat: boolean;
  combo: string;
  meaning: string | null;
  at: number;
}

/** Shows what the browser receives for each key press. */
export default function KeyboardInspector() {
  const [mac, setMac] = useState(false);
  const [last, setLast] = useState<Press | null>(null);
  const [history, setHistory] = useState<Press[]>([]);
  const [held, setHeld] = useState<string[]>([]);
  const [focused, setFocused] = useState(false);
  useEffect(() => setMac(/Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent)), []);

  const down = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key !== "Tab") e.preventDefault();
    const info: KeyInfo = { key: e.key, code: e.code, location: e.location, ctrlKey: e.ctrlKey, altKey: e.altKey, shiftKey: e.shiftKey, metaKey: e.metaKey };
    const p: Press = { ...info, keyCode: e.keyCode, repeat: e.repeat, combo: keyCombo(info, mac), meaning: shortcutMeaning(info, mac), at: Date.now() };
    setLast(p);
    setHeld((h) => (h.includes(e.code) ? h : [...h, e.code]));
    if (!e.repeat) setHistory((h) => [p, ...h].slice(0, 20));
  };
  const up = (e: KeyboardEvent<HTMLDivElement>) => setHeld((h) => h.filter((c) => c !== e.code));

  const rows: [string, string][] = last
    ? [
        ["event.key", last.key === " " ? '" " (space)' : JSON.stringify(last.key)],
        ["event.code", last.code || "(empty)"],
        ["event.keyCode", `${last.keyCode} (old, avoid in new code)`],
        ["Location", keyLocationName(last.location)],
        ["Held down (repeat)", last.repeat ? "Yes" : "No"],
        ["Modifiers", [last.ctrlKey && "Ctrl", last.altKey && (mac ? "Option" : "Alt"), last.shiftKey && "Shift", last.metaKey && (mac ? "Cmd" : "Win/Meta")].filter(Boolean).join(", ") || "None"],
      ]
    : [];

  return (
    <div className="space-y-4">
      <div
        tabIndex={0}
        role="group"
        aria-label="Key capture area. Press keys here; Tab leaves."
        onKeyDown={down}
        onKeyUp={up}
        onFocus={() => setFocused(true)}
        onBlur={() => {
          setFocused(false);
          setHeld([]);
        }}
        className={`${CARD} min-h-[180px] flex flex-col items-center justify-center text-center p-6 outline-none cursor-text transition-shadow ${focused ? "shadow-[0_0_0_2px_var(--c-on-surface)]" : ""}`}
      >
        {last ? (
          <>
            <p className="font-mono text-[clamp(28px,5vw,48px)] leading-tight text-on-surface">{last.combo || last.key}</p>
            {last.meaning && <p className="mt-2 text-body-md text-on-surface-variant">Usually means: {last.meaning}</p>}
          </>
        ) : (
          <p className="text-body-lg text-on-surface-variant">{focused ? "Press any key." : "Click here, then press any key."}</p>
        )}
        <p className="mt-3 text-body-sm text-tx-faint">{focused ? "Tab moves out of this box." : "Some browser shortcuts, like closing a tab, can't be captured."}</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] gap-4 items-start">
        <section className={`${CARD} p-5`} aria-label="Key details" aria-live="polite">
          <p className="font-medium text-on-surface">Last key</p>
          {last ? (
            <dl className="mt-3 space-y-2">
              {rows.map(([k, v]) => (
                <div key={k} className="flex items-start justify-between gap-3 border-b border-line pb-2">
                  <dt className="font-mono text-label-md text-on-surface-variant">{k}</dt>
                  <dd className="font-mono text-[14px] text-on-surface text-right break-all">{v}</dd>
                </div>
              ))}
            </dl>
          ) : (
            <p className="mt-3 text-body-md text-tx-faint">Nothing pressed yet.</p>
          )}
          {last && (
            <div className="mt-4 flex flex-wrap gap-2">
              <CopyButton value={`event.key === ${JSON.stringify(last.key)}`} className={BTN} iconSize={16} label="Copy key check" />
              <CopyButton value={`event.code === ${JSON.stringify(last.code)}`} className={BTN} iconSize={16} label="Copy code check" />
            </div>
          )}
          <p className="mt-5 text-label-md font-medium text-on-surface">Held right now</p>
          <p className="mt-1 min-h-[28px] flex flex-wrap gap-1.5">
            {held.length ? held.map((c) => (
              <span key={c} className="inline-flex items-center h-7 px-2.5 rounded-full bg-surface-container font-mono text-body-sm">
                {c}
              </span>
            )) : <span className="text-body-sm text-tx-faint">Hold several keys to test for ghosting.</span>}
          </p>
        </section>

        <section className={`${CARD} min-w-0`} aria-label="History">
          <div className="flex items-center justify-between gap-2 px-5 py-3 border-b border-line">
            <span className="font-medium text-on-surface">Recent presses</span>
            <button type="button" onClick={() => setHistory([])} disabled={!history.length} className={BTN}>
              Clear
            </button>
          </div>
          <div className="overflow-x-auto" tabIndex={0} role="region" aria-label="Recent key presses">
            <table className="w-full text-body-sm">
              <thead>
                <tr className="text-left text-on-surface-variant">
                  {["Combination", "key", "code", "Location"].map((h) => (
                    <th key={h} scope="col" className="px-5 py-2 font-medium whitespace-nowrap">
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {history.map((p) => (
                  <tr key={p.at + p.code} className="border-t border-line">
                    <td className="px-5 py-1.5 font-mono whitespace-nowrap">{p.combo}</td>
                    <td className="px-5 py-1.5 font-mono">{p.key === " " ? "Space" : p.key}</td>
                    <td className="px-5 py-1.5 font-mono">{p.code}</td>
                    <td className="px-5 py-1.5">{keyLocationName(p.location)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            {!history.length && <p className="px-5 py-6 text-body-md text-tx-faint">Your key presses will be listed here.</p>}
          </div>
        </section>
      </div>
    </div>
  );
}
