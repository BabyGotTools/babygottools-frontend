"use client";

import { useEffect, useRef, useState } from "react";
import CopyButton from "@/components/tools/CopyButton";
import { evaluate, fmt } from "../engines";
import { BTN, CARD } from "./alarm";

type Key = { label: string; insert?: string; action?: "eq" | "clear" | "back" | "mc" | "mr" | "m+" | "m-" | "ans"; wide?: boolean; tone?: "op" | "main" };

const BASIC: Key[][] = [
  [{ label: "sin", insert: "sin(" }, { label: "cos", insert: "cos(" }, { label: "tan", insert: "tan(" }, { label: "(", insert: "(" }, { label: ")", insert: ")" }],
  [{ label: "ln", insert: "ln(" }, { label: "log", insert: "log(" }, { label: "√", insert: "sqrt(" }, { label: "xʸ", insert: "^" }, { label: "x!", insert: "!" }],
  [{ label: "7", insert: "7" }, { label: "8", insert: "8" }, { label: "9", insert: "9" }, { label: "÷", insert: "÷", tone: "op" }, { label: "⌫", action: "back" }],
  [{ label: "4", insert: "4" }, { label: "5", insert: "5" }, { label: "6", insert: "6" }, { label: "×", insert: "×", tone: "op" }, { label: "C", action: "clear" }],
  [{ label: "1", insert: "1" }, { label: "2", insert: "2" }, { label: "3", insert: "3" }, { label: "−", insert: "−", tone: "op" }, { label: "π", insert: "π" }],
  [{ label: "0", insert: "0" }, { label: ".", insert: "." }, { label: "Ans", action: "ans" }, { label: "+", insert: "+", tone: "op" }, { label: "=", action: "eq", tone: "main" }],
];

const PRO_EXTRA: Key[][] = [
  [{ label: "MC", action: "mc" }, { label: "MR", action: "mr" }, { label: "M+", action: "m+" }, { label: "M−", action: "m-" }, { label: "e", insert: "e" }],
  [{ label: "asin", insert: "asin(" }, { label: "acos", insert: "acos(" }, { label: "atan", insert: "atan(" }, { label: "nCr", insert: "ncr(" }, { label: "nPr", insert: "npr(" }],
  [{ label: "x²", insert: "^2" }, { label: "∛", insert: "cbrt(" }, { label: "log₂", insert: "log2(" }, { label: "|x|", insert: "abs(" }, { label: ",", insert: "," }],
];

/** Keypad scientific calculator. `pro` adds memory, inverse trig, nCr/nPr and more functions. */
export function ScientificCalculator({ pro = false }: { pro?: boolean }) {
  const [expr, setExpr] = useState("");
  const [result, setResult] = useState<string>("0");
  const [error, setError] = useState<string | null>(null);
  const [degrees, setDegrees] = useState(true);
  const [ans, setAns] = useState(0);
  const [memory, setMemory] = useState(0);
  const [history, setHistory] = useState<{ expr: string; value: string }[]>([]);
  const inputRef = useRef<HTMLInputElement | null>(null);

  // Live preview as you type; errors only show after "=".
  useEffect(() => {
    if (!expr.trim()) {
      setError(null);
      return;
    }
    try {
      setResult(fmt(evaluate(expr, { degrees, ans }), 12));
      setError(null);
    } catch {
      /* incomplete while typing */
    }
  }, [expr, degrees, ans]);

  const run = () => {
    if (!expr.trim()) return;
    try {
      const v = evaluate(expr, { degrees, ans });
      const shown = fmt(v, 12);
      setResult(shown);
      setAns(v);
      setHistory((h) => [{ expr, value: shown }, ...h].slice(0, 50));
      setExpr("");
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    }
  };

  const press = (k: Key) => {
    if (k.insert !== undefined) setExpr((x) => x + k.insert);
    else if (k.action === "eq") run();
    else if (k.action === "clear") {
      setExpr("");
      setResult("0");
      setError(null);
    } else if (k.action === "back") setExpr((x) => x.slice(0, -1));
    else if (k.action === "ans") setExpr((x) => x + "Ans");
    else if (k.action === "mc") setMemory(0);
    else if (k.action === "mr") setExpr((x) => x + String(memory));
    else if (k.action === "m+" || k.action === "m-") {
      try {
        const v = expr.trim() ? evaluate(expr, { degrees, ans }) : ans;
        setMemory((m) => (k.action === "m+" ? m + v : m - v));
      } catch (e) {
        setError(e instanceof Error ? e.message : String(e));
      }
    }
    inputRef.current?.focus();
  };

  const keys = pro ? [...PRO_EXTRA, ...BASIC] : BASIC;

  return (
    <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)] gap-4 items-start">
      <section className={`${CARD} p-4 sm:p-6 flex flex-col gap-4`} aria-label="Calculator">
        <div className="rounded-[14px] bg-surface-container-low px-4 py-3">
          <label htmlFor="calc-expr" className="sr-only">
            Expression
          </label>
          <input
            id="calc-expr"
            ref={inputRef}
            value={expr}
            onChange={(e) => setExpr(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                run();
              } else if (e.key === "Escape") setExpr("");
            }}
            placeholder="Type or tap, e.g. 2^10 + sin(30)"
            autoComplete="off"
            spellCheck={false}
            className="w-full bg-transparent outline-none font-mono text-[18px] text-on-surface-variant placeholder:text-tx-faint"
          />
          <div className="mt-2 flex items-end justify-between gap-3">
            <output className="font-mono tabular-nums text-[clamp(28px,6vw,44px)] leading-tight text-on-surface break-all" aria-live="polite">
              {result}
            </output>
            <CopyButton value={result} className={`${BTN} !h-9 !px-3 shrink-0`} iconSize={16} iconOnly title="Copy result" />
          </div>
          {error && (
            <p role="alert" className="mt-2 text-body-sm text-error">
              {error}
            </p>
          )}
        </div>
        <div className="flex items-center justify-between text-body-sm">
          <div className="inline-flex rounded-full bg-surface-container p-1" role="group" aria-label="Angle unit">
            {(["deg", "rad"] as const).map((u) => (
              <button
                key={u}
                type="button"
                aria-pressed={(u === "deg") === degrees}
                onClick={() => setDegrees(u === "deg")}
                className={`h-8 px-3 rounded-full ${(u === "deg") === degrees ? "bg-surface-container-lowest shadow-sm text-on-surface" : "text-on-surface-variant"}`}
              >
                {u === "deg" ? "Degrees" : "Radians"}
              </button>
            ))}
          </div>
          {pro && <span className="font-mono text-on-surface-variant">M = {fmt(memory, 10)}</span>}
        </div>
        <div className="grid grid-cols-5 gap-2">
          {keys.flat().map((k, i) => (
            <button
              key={`${k.label}-${i}`}
              type="button"
              onClick={() => press(k)}
              aria-label={k.label === "⌫" ? "Backspace" : k.label === "C" ? "Clear" : undefined}
              className={`h-12 rounded-[12px] text-body-md transition-colors active:scale-[0.97] ${
                k.tone === "main"
                  ? "bg-on-surface text-surface hover:opacity-90"
                  : k.tone === "op"
                    ? "bg-surface-container-high hover:bg-surface-container-highest font-medium"
                    : /^\d|\.$/.test(k.label)
                      ? "bg-surface-container-lowest shadow-[inset_0_0_0_1px_var(--line)] hover:bg-surface-container-low font-mono text-[17px]"
                      : "bg-surface-container hover:bg-surface-container-high"
              }`}
            >
              {k.label}
            </button>
          ))}
        </div>
      </section>

      <section className={`${CARD} overflow-hidden`} aria-label="History">
        <div className="flex items-center justify-between px-5 py-3 border-b border-line">
          <span className="font-medium">History</span>
          {history.length > 0 && (
            <button type="button" className="text-body-sm link-draw" onClick={() => setHistory([])}>
              Clear history
            </button>
          )}
        </div>
        {history.length === 0 ? (
          <p className="px-5 py-8 text-body-md text-tx-faint">Results appear here. Tap one to reuse it.</p>
        ) : (
          <ul className="max-h-[420px] overflow-y-auto divide-y divide-line">
            {history.map((h, i) => (
              <li key={i}>
                <button type="button" className="w-full text-left px-5 py-3 hover:bg-surface-container-low" onClick={() => setExpr((x) => x + h.value.replace(/,/g, ""))}>
                  <span className="block font-mono text-body-sm text-on-surface-variant truncate">{h.expr}</span>
                  <span className="block font-mono text-[17px] text-on-surface">= {h.value}</span>
                </button>
              </li>
            ))}
          </ul>
        )}
        <p className="px-5 py-3 border-t border-line text-label-sm text-tx-faint">Keyboard: type an expression, Enter to calculate, Esc to clear.</p>
      </section>
    </div>
  );
}

export default function BasicCalculator() {
  return <ScientificCalculator />;
}

export function ProCalculator() {
  return <ScientificCalculator pro />;
}

