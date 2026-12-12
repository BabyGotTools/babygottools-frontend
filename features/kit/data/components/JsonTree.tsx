"use client";

import { createContext, useContext, useEffect, useMemo, useState } from "react";
import Icon from "@/components/common/Icon";
import { jsonPathOf } from "../engines";

interface Ctx {
  /** Bumped by Expand all / Collapse all; `mode` says which. */
  version: number;
  mode: "expand" | "collapse" | "default";
  defaultDepth: number;
  /** Paths (and their ancestors) that match the search; these open automatically. */
  reveal: Set<string>;
  matches: Set<string>;
  onPick: (path: string) => void;
}
const TreeCtx = createContext<Ctx | null>(null);
const STEP = 100;

const typeName = (v: unknown) => (v === null ? "null" : Array.isArray(v) ? "array" : typeof v);
function Value({ v }: { v: unknown }) {
  const t = typeName(v);
  if (t === "string") return <span className="text-primary break-all">{JSON.stringify(v)}</span>;
  if (t === "number") return <span className="text-tertiary tabular-nums">{String(v)}</span>;
  return <span className="text-on-surface-variant italic">{String(v)}</span>;
}

function Node({ name, v, path, depth }: { name: string | number | null; v: unknown; path: (string | number)[]; depth: number }) {
  const ctx = useContext(TreeCtx)!;
  const p = jsonPathOf(path);
  const container = v !== null && typeof v === "object";
  const [open, setOpen] = useState(depth < ctx.defaultDepth);
  const [limit, setLimit] = useState(STEP);
  useEffect(() => {
    if (ctx.mode === "expand") setOpen(true);
    else if (ctx.mode === "collapse") setOpen(depth === 0);
  }, [ctx.version, ctx.mode, depth]);
  useEffect(() => {
    if (ctx.reveal.has(p)) setOpen(true);
  }, [ctx.reveal, p]);

  const label =
    name === null ? null : (
      <span className="text-on-surface font-medium">
        {typeof name === "number" ? <span className="text-on-surface-variant">{name}</span> : JSON.stringify(name)}
        <span className="text-on-surface-variant">: </span>
      </span>
    );
  const hit = ctx.matches.has(p) ? "bg-[color-mix(in_srgb,var(--c-tertiary)_22%,transparent)] rounded" : "";

  if (!container)
    return (
      <li className="pl-5">
        <button type="button" onClick={() => ctx.onPick(p)} title={`Copy path ${p}`} className={`text-left font-mono text-[13px] leading-6 hover:underline underline-offset-2 ${hit}`}>
          {label}
          <Value v={v} />
        </button>
      </li>
    );

  const entries: [string | number, unknown][] = Array.isArray(v) ? v.map((x, i) => [i, x]) : Object.entries(v as object);
  const summary = Array.isArray(v) ? `[ ${entries.length} item${entries.length === 1 ? "" : "s"} ]` : `{ ${entries.length} key${entries.length === 1 ? "" : "s"} }`;
  return (
    <li>
      <div className={`flex items-center font-mono text-[13px] leading-6 ${hit}`}>
        <button type="button" onClick={() => setOpen((o) => !o)} aria-expanded={open} aria-label={`${open ? "Collapse" : "Expand"} ${name ?? "root"}`} className="inline-flex h-6 w-5 shrink-0 items-center justify-center text-on-surface-variant">
          <Icon name={open ? "expand_more" : "chevron_right"} size={16} />
        </button>
        <button type="button" onClick={() => ctx.onPick(p)} title={`Copy path ${p}`} className="text-left hover:underline underline-offset-2">
          {label}
          <span className="text-on-surface-variant">{summary}</span>
        </button>
      </div>
      {open && (
        <ul className="ml-2.5 border-l border-line pl-1">
          {entries.slice(0, limit).map(([k, x]) => (
            <Node key={String(k)} name={k} v={x} path={[...path, k]} depth={depth + 1} />
          ))}
          {entries.length > limit && (
            <li className="pl-5 py-1">
              <button type="button" onClick={() => setLimit((l) => l + STEP)} className="text-body-sm text-on-surface underline underline-offset-2">
                Show {Math.min(STEP, entries.length - limit)} more of {entries.length - limit}
              </button>
            </li>
          )}
        </ul>
      )}
    </li>
  );
}

/** Collapsible JSON tree. Large documents open collapsed; matches of `matches` open their branch. */
export default function JsonTree({ value, matches = [], version = 0, mode = "default", onPick }: { value: unknown; matches?: string[]; version?: number; mode?: Ctx["mode"]; onPick: (path: string) => void }) {
  const size = useMemo(() => JSON.stringify(value)?.length ?? 0, [value]);
  const key = matches.join("\n");
  const { reveal, matchSet } = useMemo(() => {
    const reveal = new Set<string>();
    for (const m of matches) {
      const parts = m.match(/^\$|\.[A-Za-z_$][\w$]*|\[\d+\]|\["(?:[^"\\]|\\.)*"\]/g) ?? [];
      for (let i = 1; i < parts.length; i++) reveal.add(parts.slice(0, i).join(""));
    }
    return { reveal, matchSet: new Set(matches) };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  return (
    <TreeCtx.Provider value={{ version, mode, defaultDepth: size > 200_000 ? 1 : 2, reveal, matches: matchSet, onPick }}>
      <ul className="overflow-x-auto">
        <Node name={null} v={value} path={[]} depth={0} />
      </ul>
    </TreeCtx.Provider>
  );
}
