"use client";

import { useEffect, useRef, useState } from "react";
import Icon from "@/components/common/Icon";
import { clockFormat } from "../engines";
import { BTN, BTN_MAIN, CARD, playAlarm } from "./alarm";

const PRESETS = [1, 3, 5, 10, 15, 25, 30, 60];

/** Minutes-and-seconds countdown with an alarm; the remaining time also shows in the tab title. */
export default function Timer() {
  const [minutes, setMinutes] = useState(5);
  const [seconds, setSeconds] = useState(0);
  const [remaining, setRemaining] = useState(5 * 60_000);
  const [running, setRunning] = useState(false);
  const [done, setDone] = useState(false);
  const endRef = useRef(0);
  const titleRef = useRef("");

  useEffect(() => {
    titleRef.current = document.title;
    return () => {
      document.title = titleRef.current;
    };
  }, []);

  useEffect(() => {
    if (!running) return;
    const t = setInterval(() => {
      const left = endRef.current - performance.now();
      if (left <= 0) {
        setRemaining(0);
        setRunning(false);
        setDone(true);
        document.title = "⏰ Time's up";
        playAlarm();
      } else {
        setRemaining(left);
        document.title = `${clockFormat(left + 999, false)} · Timer`;
      }
    }, 200);
    return () => clearInterval(t);
  }, [running]);

  const total = (Math.max(0, minutes) * 60 + Math.max(0, seconds)) * 1000;
  const setDuration = (m: number, s: number) => {
    setMinutes(m);
    setSeconds(s);
    setRemaining((m * 60 + s) * 1000);
    setDone(false);
  };
  const start = () => {
    if (remaining <= 0) return;
    endRef.current = performance.now() + remaining;
    setDone(false);
    setRunning(true);
  };
  const pause = () => setRunning(false);
  const reset = () => {
    setRunning(false);
    setDone(false);
    setRemaining(total);
    document.title = titleRef.current;
  };

  const progress = total ? 1 - remaining / total : 0;

  return (
    <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)] gap-4 items-start">
      <section className={`${CARD} p-6 sm:p-10 flex flex-col items-center gap-6`} aria-label="Timer">
        <p
          className={`font-mono tabular-nums text-[clamp(56px,13vw,112px)] leading-none ${done ? "text-error" : "text-on-surface"}`}
          role="timer"
        >
          {clockFormat(running ? remaining + 999 : remaining, false)}
        </p>
        <div className="w-full max-w-md h-2 rounded-full bg-surface-container-high overflow-hidden" aria-hidden="true">
          <div className="h-full bg-on-surface transition-[width] duration-200" style={{ width: `${progress * 100}%` }} />
        </div>
        {done && (
          <p role="alert" className="text-headline-sm font-medium text-error">
            Time's up!
          </p>
        )}
        <div className="flex flex-wrap justify-center gap-2">
          {running ? (
            <button type="button" className={BTN_MAIN} onClick={pause}>
              <Icon name="pause" size={20} /> Pause
            </button>
          ) : (
            <button type="button" className={BTN_MAIN} onClick={start} disabled={remaining <= 0}>
              <Icon name="play_arrow" size={20} /> {remaining < total && remaining > 0 ? "Resume" : "Start"}
            </button>
          )}
          <button type="button" className={BTN} onClick={reset}>
            <Icon name="restart_alt" size={18} /> Reset
          </button>
        </div>
      </section>

      <section className={`${CARD} p-5 flex flex-col gap-4`} aria-label="Set the time">
        <div className="grid grid-cols-2 gap-3">
          <label className="text-label-md font-medium">
            Minutes
            <input
              type="number"
              min={0}
              max={999}
              inputMode="numeric"
              value={minutes}
              disabled={running}
              onChange={(e) => setDuration(Number(e.target.value) || 0, seconds)}
              className="mt-1.5 w-full h-11 rounded-xl bg-surface-container-low px-3 text-body-md shadow-[inset_0_0_0_1px_var(--line)]"
            />
          </label>
          <label className="text-label-md font-medium">
            Seconds
            <input
              type="number"
              min={0}
              max={59}
              inputMode="numeric"
              value={seconds}
              disabled={running}
              onChange={(e) => setDuration(minutes, Math.min(59, Number(e.target.value) || 0))}
              className="mt-1.5 w-full h-11 rounded-xl bg-surface-container-low px-3 text-body-md shadow-[inset_0_0_0_1px_var(--line)]"
            />
          </label>
        </div>
        <div className="flex flex-wrap gap-2" aria-label="Presets">
          {PRESETS.map((m) => (
            <button key={m} type="button" className="chip" disabled={running} onClick={() => setDuration(m, 0)}>
              {m} min
            </button>
          ))}
        </div>
        <p className="text-label-sm text-tx-faint">An alarm plays when time is up. Keep this tab open; it keeps time accurately in the background.</p>
      </section>
    </div>
  );
}
