"use client";

import { useEffect, useRef, useState } from "react";
import Icon from "@/components/common/Icon";
import { clockFormat, nextPomodoro, type PomodoroPhase } from "../engines";
import { BTN, BTN_MAIN, CARD, playAlarm } from "./alarm";

const LABEL: Record<PomodoroPhase, string> = { focus: "Focus", short: "Short break", long: "Long break" };

/** Focus/break rounds (25/5/15 by default) that roll on automatically with an alarm between them. */
export default function Pomodoro() {
  const [mins, setMins] = useState<Record<PomodoroPhase, number>>({ focus: 25, short: 5, long: 15 });
  const [phase, setPhase] = useState<PomodoroPhase>("focus");
  const [completed, setCompleted] = useState(0);
  const [remaining, setRemaining] = useState(25 * 60_000);
  const [running, setRunning] = useState(false);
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
      if (left > 0) {
        setRemaining(left);
        document.title = `${clockFormat(left + 999, false)} · ${LABEL[phase]}`;
        return;
      }
      playAlarm();
      const n = nextPomodoro(phase, completed);
      setPhase(n.phase);
      setCompleted(n.completedFocus);
      const next = mins[n.phase] * 60_000;
      endRef.current = performance.now() + next;
      setRemaining(next);
    }, 250);
    return () => clearInterval(t);
  }, [running, phase, completed, mins]);

  const start = () => {
    endRef.current = performance.now() + remaining;
    setRunning(true);
  };
  const jump = (p: PomodoroPhase) => {
    setRunning(false);
    setPhase(p);
    setRemaining(mins[p] * 60_000);
  };
  const reset = () => {
    setRunning(false);
    setPhase("focus");
    setCompleted(0);
    setRemaining(mins.focus * 60_000);
    document.title = titleRef.current;
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)] gap-4 items-start">
      <section className={`${CARD} p-6 sm:p-10 flex flex-col items-center gap-6`} aria-label="Pomodoro timer">
        <div className="flex flex-wrap justify-center gap-2" role="tablist" aria-label="Phase">
          {(Object.keys(LABEL) as PomodoroPhase[]).map((p) => (
            <button
              key={p}
              type="button"
              role="tab"
              aria-selected={phase === p}
              className={`chip ${phase === p ? "!bg-on-surface !text-surface" : ""}`}
              onClick={() => jump(p)}
            >
              {LABEL[p]}
            </button>
          ))}
        </div>
        <p className="font-mono tabular-nums text-[clamp(56px,13vw,112px)] leading-none" role="timer">
          {clockFormat(running ? remaining + 999 : remaining, false)}
        </p>
        <div className="flex flex-wrap justify-center gap-2">
          {running ? (
            <button type="button" className={BTN_MAIN} onClick={() => setRunning(false)}>
              <Icon name="pause" size={20} /> Pause
            </button>
          ) : (
            <button type="button" className={BTN_MAIN} onClick={start}>
              <Icon name="play_arrow" size={20} /> Start
            </button>
          )}
          <button type="button" className={BTN} onClick={reset}>
            <Icon name="restart_alt" size={18} /> Reset
          </button>
        </div>
        <p className="text-body-sm text-on-surface-variant">
          Focus sessions completed: <span className="font-mono text-on-surface">{completed}</span> · a long break follows every 4th
        </p>
      </section>

      <section className={`${CARD} p-5 grid grid-cols-3 gap-3`} aria-label="Lengths in minutes">
        {(Object.keys(LABEL) as PomodoroPhase[]).map((p) => (
          <label key={p} className="text-label-md font-medium">
            {LABEL[p]}
            <input
              type="number"
              min={1}
              max={180}
              value={mins[p]}
              disabled={running}
              onChange={(e) => {
                const v = Math.min(180, Math.max(1, Number(e.target.value) || 1));
                setMins((m) => ({ ...m, [p]: v }));
                if (p === phase) setRemaining(v * 60_000);
              }}
              className="mt-1.5 w-full h-11 rounded-xl bg-surface-container-low px-3 text-body-md shadow-[inset_0_0_0_1px_var(--line)]"
            />
          </label>
        ))}
        <p className="col-span-3 text-label-sm text-tx-faint">Phases roll on automatically with an alarm. Lengths are in minutes.</p>
      </section>
    </div>
  );
}
