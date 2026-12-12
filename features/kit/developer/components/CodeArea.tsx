"use client";

import { useRef, type KeyboardEvent } from "react";

interface Props {
  value: string;
  onChange: (v: string) => void;
  label: string;
  rows?: number;
  onRun?: () => void;
  className?: string;
}

/**
 * Monospace code box. Tab indents (two spaces); press Esc first to let Tab move focus on,
 * so keyboard users are never trapped. Ctrl/Cmd+Enter runs, if the tool has a Run action.
 */
export default function CodeArea({ value, onChange, label, rows = 12, onRun, className = "" }: Props) {
  const escaped = useRef(false);
  const onKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Escape") {
      escaped.current = true;
      return;
    }
    if (onRun && e.key === "Enter" && (e.ctrlKey || e.metaKey)) {
      e.preventDefault();
      onRun();
      return;
    }
    if (e.key === "Tab" && !escaped.current && !e.shiftKey && !e.altKey && !e.ctrlKey && !e.metaKey) {
      e.preventDefault();
      const t = e.currentTarget;
      const { selectionStart: a, selectionEnd: b } = t;
      const next = value.slice(0, a) + "  " + value.slice(b);
      onChange(next);
      requestAnimationFrame(() => t.setSelectionRange(a + 2, a + 2));
    }
    escaped.current = false;
  };
  return (
    <textarea
      aria-label={label}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      onKeyDown={onKeyDown}
      rows={rows}
      spellCheck={false}
      autoCapitalize="off"
      autoCorrect="off"
      className={`w-full rounded-xl bg-surface-container-low p-3 font-mono text-[13px] leading-relaxed text-on-surface shadow-[inset_0_0_0_1px_var(--line)] focus:shadow-[inset_0_0_0_2px_var(--c-on-surface)] outline-none resize-y [tab-size:2] ${className}`}
    />
  );
}
