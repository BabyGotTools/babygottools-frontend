"use client";

import { useEffect, useRef, useState } from "react";
import Icon from "@/components/common/Icon";
import CopyButton from "@/components/tools/CopyButton";
import CodeArea from "./CodeArea";
import { buildWorkerSource, mapWorkerLines } from "../engines";

const CARD = "rounded-[18px] bg-surface-container-lowest shadow-sm";
const BTN =
  "inline-flex items-center gap-1.5 h-9 px-3 rounded-full text-body-sm bg-surface-container hover:bg-surface-container-high text-on-surface transition-colors disabled:opacity-40";
const LIMIT_MS = 5000;

const SAMPLES: { name: string; code: string }[] = [
  {
    name: "Arrays and objects",
    code: `const orders = [
  { id: 1, customer: "Ada", total: 42.5, paid: true },
  { id: 2, customer: "Grace", total: 18, paid: false },
  { id: 3, customer: "Ada", total: 7.25, paid: true },
];

const paid = orders.filter((o) => o.paid);
const revenue = paid.reduce((sum, o) => sum + o.total, 0);
console.log("Paid orders:", paid.length);
console.log("Revenue:", revenue.toFixed(2));

const byCustomer = orders.reduce((groups, o) => {
  (groups[o.customer] ??= []).push(o.id);
  return groups;
}, {});
console.log(byCustomer);`,
  },
  {
    name: "async / await",
    code: `const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

console.log("Starting…");
await wait(500);
console.log("Half a second later");

const results = await Promise.all([1, 2, 3].map(async (n) => {
  await wait(100 * n);
  return n * n;
}));
console.log("Squares:", results);`,
  },
  {
    name: "Classes",
    code: `class Account {
  #balance = 0;
  constructor(owner) { this.owner = owner; }
  deposit(amount) {
    if (amount <= 0) throw new RangeError("Deposit must be positive");
    this.#balance += amount;
    return this;
  }
  get balance() { return this.#balance; }
}

const acc = new Account("Ada").deposit(50).deposit(25);
console.log(acc.owner, acc.balance);
acc.deposit(-5); // throws`,
  },
  {
    name: "Dates and Intl",
    code: `const now = new Date();
console.log(now.toISOString());
console.log(new Intl.DateTimeFormat("en-GB", { dateStyle: "full" }).format(now));
console.log(new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR" }).format(1234567.89));
console.log(new Intl.RelativeTimeFormat("en", { numeric: "auto" }).format(-1, "day"));`,
  },
];

type Log = { type: string; text: string; at: number };

/** Runs JavaScript in a worker without network access, with a 5 second limit. */
export default function JsPlayground() {
  const [code, setCode] = useState(SAMPLES[0].code);
  const [logs, setLogs] = useState<Log[]>([]);
  const [status, setStatus] = useState<"idle" | "running" | "done" | "stopped">("idle");
  const [took, setTook] = useState<number | null>(null);
  const worker = useRef<Worker | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const stop = (reason?: string) => {
    worker.current?.terminate();
    worker.current = null;
    if (timer.current) clearTimeout(timer.current);
    if (reason) {
      setLogs((l) => [...l, { type: "warn", text: reason, at: 0 }]);
      setStatus("stopped");
    }
  };
  useEffect(() => () => stop(), []);

  const run = () => {
    stop();
    const { source, offset } = buildWorkerSource(code);
    const codeLines = code.split("\n").length;
    const url = URL.createObjectURL(new Blob([source], { type: "text/javascript" }));
    const w = new Worker(url);
    URL.revokeObjectURL(url);
    worker.current = w;
    const t0 = performance.now();
    let finished = false;
    setLogs([]);
    setTook(null);
    setStatus("running");
    w.onmessage = (e) => {
      const d = e.data;
      if (d?.__done) {
        finished = true;
        setTook(Math.round(performance.now() - t0));
        setStatus("done");
        return;
      }
      if (d?.__pg) setLogs((l) => [...l.slice(-499), { type: String(d.type), text: mapWorkerLines((d.args as string[]).join(" "), offset, codeLines), at: Math.round(performance.now() - t0) }]);
    };
    w.onerror = (e) => {
      e.preventDefault();
      finished = true;
      setLogs((l) => [...l, { type: "error", text: `${e.message}${e.lineno ? ` (line ${Math.max(1, e.lineno - offset)})` : ""}`, at: Math.round(performance.now() - t0) }]);
      setStatus("done");
    };
    timer.current = setTimeout(() => {
      if (worker.current !== w) return;
      if (finished) {
        w.terminate();
        worker.current = null;
      } else stop(`Stopped after ${LIMIT_MS / 1000} seconds. Is there an endless loop?`);
    }, LIMIT_MS);
  };

  const output = logs.map((l) => `[${l.type}] ${l.text}`).join("\n");

  return (
    <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,6fr)_minmax(0,6fr)] gap-4 items-start">
      <section className={`${CARD} p-4 sm:p-5 min-w-0`} aria-label="Code">
        <div className="flex flex-wrap items-center gap-2 mb-3">
          {status === "running" ? (
            <button type="button" onClick={() => stop("Stopped.")} className="inline-flex items-center gap-1.5 h-9 px-4 rounded-full text-body-sm bg-error-container text-on-error-container font-medium">
              <Icon name="stop" size={18} /> Stop
            </button>
          ) : (
            <button type="button" onClick={run} className="inline-flex items-center gap-1.5 h-9 px-4 rounded-full text-body-sm bg-on-surface text-surface font-medium">
              <Icon name="play_arrow" size={18} /> Run
            </button>
          )}
          <label className="ml-auto">
            <span className="sr-only">Sample</span>
            <select onChange={(e) => setCode(SAMPLES[Number(e.target.value)].code)} defaultValue={0} className="h-9 rounded-full bg-surface-container px-3 text-body-sm text-on-surface">
              {SAMPLES.map((s, i) => (
                <option key={s.name} value={i}>
                  Sample: {s.name}
                </option>
              ))}
            </select>
          </label>
        </div>
        <CodeArea value={code} onChange={setCode} label="JavaScript code" rows={20} onRun={run} />
        <p className="mt-2 text-body-sm text-tx-faint">Ctrl+Enter runs. Tab indents; press Esc, then Tab, to move on.</p>
      </section>

      <section className={`${CARD} min-w-0`} aria-label="Console">
        <div className="flex flex-wrap items-center justify-between gap-2 px-5 py-3 border-b border-line">
          <span className="font-medium text-on-surface">
            Console
            <span className="ml-2 text-body-sm font-normal text-on-surface-variant">
              {status === "running" ? "Running…" : status === "done" && took !== null ? `Finished in ${took} ms` : status === "stopped" ? "Stopped" : ""}
            </span>
          </span>
          <div className="flex gap-1.5">
            <CopyButton value={output} className={BTN} iconSize={16} label="Copy" />
            <button type="button" onClick={() => setLogs([])} disabled={!logs.length} className={BTN}>
              Clear
            </button>
          </div>
        </div>
        <ol className="max-h-[560px] overflow-auto px-5 py-3 font-mono text-[13px]" aria-live="polite" aria-label="Console output">
          {logs.length ? (
            logs.map((l, i) => (
              <li
                key={i}
                className={`flex gap-3 py-1.5 border-b border-line last:border-b-0 ${l.type === "error" ? "text-error" : l.type === "warn" ? "text-tertiary" : "text-on-surface"}`}
              >
                <span className="shrink-0 w-14 text-right text-tx-faint tabular-nums">{l.at ? `${l.at}ms` : ""}</span>
                <span className="min-w-0 whitespace-pre-wrap break-words">{l.text}</span>
              </li>
            ))
          ) : (
            <li className="py-2 text-tx-faint">{status === "done" ? "Finished with no output." : "Press Run to see console.log output here."}</li>
          )}
        </ol>
      </section>
    </div>
  );
}
