"use client";

import { useEffect, useRef, useState } from "react";
import Icon from "@/components/common/Icon";
import { clockFormat, lapTable } from "../engines";
import { BTN, BTN_MAIN, CARD } from "./alarm";

/** Stopwatch measured from performance.now(), so it never drifts in a background tab. */
export default function Stopwatch() {
  const [running, setRunning] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const [laps, setLaps] = useState<number[]>([]);
  const startRef = useRef(0);
  const baseRef = useRef(0);

  useEffect(() => {
    if (!running) return;
    let raf = 0;
    const tick = () => {
      setElapsed(baseRef.current + performance.now() - startRef.current);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [running]);

  const start = () => {
    startRef.current = performance.now();
    setRunning(true);
  };
  const stop = () => {
    baseRef.current += performance.now() - startRef.current;
    setElapsed(baseRef.current);
    setRunning(false);
  };
  const reset = () => {
    baseRef.current = 0;
    setElapsed(0);
    setLaps([]);
    setRunning(false);
  };
  const lap = () => setLaps((l) => [...l, baseRef.current + performance.now() - startRef.current]);

  /* Space starts/stops, L records a lap, R resets (when not typing). */
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLElement && e.target.closest("input, textarea, select, button")) return;
      if (e.code === "Space") {
        e.preventDefault();
        running ? stop() : start();
      } else if (e.key.toLowerCase() === "l" && running) lap();
      else if (e.key.toLowerCase() === "r" && !running) reset();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  const rows = lapTable(laps).reverse();
  const csv = ["lap,split_ms,total_ms", ...lapTable(laps).map((r) => `${r.lap},${Math.round(r.split)},${Math.round(r.total)}`)].join("\n");

  return (
    <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)] gap-4 items-start">
      <section className={`${CARD} p-6 sm:p-10 flex flex-col items-center gap-8`} aria-label="Stopwatch">
        <p className="font-mono tabular-nums text-[clamp(48px,11vw,96px)] leading-none text-on-surface" role="timer" aria-live="off">
          {clockFormat(elapsed)}
        </p>
        <div className="flex flex-wrap justify-center gap-2">
          {running ? (
            <button type="button" className={BTN_MAIN} onClick={stop}>
              <Icon name="pause" size={20} /> Stop
            </button>
          ) : (
            <button type="button" className={BTN_MAIN} onClick={start}>
              <Icon name="play_arrow" size={20} /> {elapsed ? "Resume" : "Start"}
            </button>
          )}
          <button type="button" className={BTN} onClick={lap} disabled={!running}>
            <Icon name="flag" size={18} /> Lap
          </button>
          <button type="button" className={BTN} onClick={reset} disabled={running || (!elapsed && !laps.length)}>
            <Icon name="restart_alt" size={18} /> Reset
          </button>
        </div>
        <p className="text-label-sm text-tx-faint">Keyboard: Space start/stop · L lap · R reset</p>
      </section>

      <section className={`${CARD} overflow-hidden`} aria-label="Laps">
        <div className="flex items-center justify-between px-5 py-3 border-b border-line">
          <span className="font-medium">Laps</span>
          {laps.length > 0 && (
            <a className="text-body-sm link-draw" href={`data:text/csv;charset=utf-8,${encodeURIComponent(csv)}`} download="laps.csv">
              Download CSV
            </a>
          )}
        </div>
        {rows.length === 0 ? (
          <p className="px-5 py-8 text-body-md text-tx-faint">Press Lap while running to record split times.</p>
        ) : (
          <table className="w-full text-body-sm tabular-nums">
            <thead>
              <tr className="text-left text-on-surface-variant">
                <th className="px-5 py-2 font-medium">Lap</th>
                <th className="py-2 font-medium">Split</th>
                <th className="py-2 pr-5 font-medium text-right">Total</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.lap} className="border-t border-line">
                  <td className="px-5 py-2">{r.lap}</td>
                  <td className={`py-2 font-mono ${r.best ? "text-primary" : r.worst ? "text-error" : ""}`}>
                    {clockFormat(r.split)} {r.best ? "· fastest" : r.worst ? "· slowest" : ""}
                  </td>
                  <td className="py-2 pr-5 font-mono text-right">{clockFormat(r.total)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>
    </div>
  );
}
