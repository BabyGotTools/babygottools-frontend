"use client";

import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import Icon from "@/components/common/Icon";
import CopyButton from "@/components/tools/CopyButton";
import DownloadButton from "@/components/tools/DownloadButton";
import {
  chartData,
  fmtNum,
  niceTicks,
  profileColumns,
  queryRows,
  writeCsv,
  type Aggregate,
  type ChartData,
  type ChartKind,
  type ColumnProfile,
  type FilterOp,
  type RowFilter,
} from "../engines";

export const CARD = "rounded-[18px] bg-surface-container-lowest shadow-sm";
export const INPUT =
  "h-10 rounded-xl bg-surface-container-low px-3 text-body-sm text-on-surface shadow-[inset_0_0_0_1px_var(--line)] focus:shadow-[inset_0_0_0_2px_var(--c-on-surface)] outline-none";
export const BTN =
  "inline-flex items-center gap-1.5 h-9 px-3 rounded-full text-body-sm bg-surface-container hover:bg-surface-container-high text-on-surface transition-colors disabled:opacity-40";
export const CHIP = "h-9 px-3 rounded-full text-body-sm transition-colors";
export const CHIP_ON = "bg-on-surface text-surface";
export const CHIP_OFF = "bg-surface-container hover:bg-surface-container-high text-on-surface";

/** Save text as a file (for content read from the page at click time). */
export function saveText(text: string, filename: string, mime: string) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([text], { type: mime }));
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

/* ------------------------------------ Data input ------------------------------------ */

/** Paste box plus Open file and drag-and-drop. Reads the file as text in the browser. */
export function DataInput({ value, onChange, accept = ".csv,.tsv,.txt", label = "CSV data", rows = 6 }: { value: string; onChange: (v: string) => void; accept?: string; label?: string; rows?: number }) {
  const [over, setOver] = useState(false);
  const [name, setName] = useState<string | null>(null);
  const read = async (f: File | undefined) => {
    if (!f) return;
    setName(`${f.name} · ${f.size < 1048576 ? `${Math.ceil(f.size / 1024)} KB` : `${(f.size / 1048576).toFixed(1)} MB`}`);
    onChange(await f.text());
  };
  return (
    <div
      onDragOver={(e) => {
        e.preventDefault();
        setOver(true);
      }}
      onDragLeave={() => setOver(false)}
      onDrop={(e) => {
        e.preventDefault();
        setOver(false);
        read(e.dataTransfer.files[0]);
      }}
      className={`rounded-xl transition-shadow ${over ? "shadow-[0_0_0_2px_var(--c-on-surface)]" : ""}`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5">
        <span className="text-label-md font-medium text-on-surface">{label}</span>
        <div className="flex items-center gap-2">
          {name && <span className="text-body-sm text-on-surface-variant">{name}</span>}
          <label className={`${BTN} cursor-pointer`}>
            <Icon name="upload_file" size={16} /> Open file
            <input type="file" accept={accept} className="sr-only" onChange={(e) => read(e.target.files?.[0])} />
          </label>
        </div>
      </div>
      <textarea
        aria-label={label}
        value={value}
        onChange={(e) => {
          setName(null);
          onChange(e.target.value);
        }}
        rows={rows}
        spellCheck={false}
        placeholder="Paste data here, or drop a file"
        className="w-full rounded-xl bg-surface-container-low p-3 font-mono text-[13px] text-on-surface shadow-[inset_0_0_0_1px_var(--line)] focus:shadow-[inset_0_0_0_2px_var(--c-on-surface)] outline-none resize-y"
      />
    </div>
  );
}

/* ------------------------------------ Table view ------------------------------------ */

const OPS: { value: FilterOp; label: string; needsValue: boolean }[] = [
  { value: "contains", label: "contains", needsValue: true },
  { value: "equals", label: "is", needsValue: true },
  { value: "not", label: "is not", needsValue: true },
  { value: "starts", label: "starts with", needsValue: true },
  { value: "gt", label: "is more than", needsValue: true },
  { value: "lt", label: "is less than", needsValue: true },
  { value: "empty", label: "is empty", needsValue: false },
  { value: "filled", label: "is not empty", needsValue: false },
];
const PAGE = 200;

export interface TableQuery {
  search: string;
  filters: RowFilter[];
  sortCol: number;
  sortDir: 1 | -1;
}
export const emptyQuery = (): TableQuery => ({ search: "", filters: [], sortCol: -1, sortDir: 1 });

/** Sortable, searchable, filterable table. The parent owns the query so other views can use the same rows. */
export function TableView({ rows, query, setQuery, delimiter = "," }: { rows: string[][]; query: TableQuery; setQuery: (q: TableQuery) => void; delimiter?: string }) {
  const [limit, setLimit] = useState(PAGE);
  const header = rows[0] ?? [];
  const body = rows.slice(1);
  const shown = useMemo(() => queryRows(body, query), [body, query]);
  const set = (patch: Partial<TableQuery>) => {
    setLimit(PAGE);
    setQuery({ ...query, ...patch });
  };
  const sortBy = (i: number) => set(query.sortCol === i ? (query.sortDir === 1 ? { sortDir: -1 } : { sortCol: -1, sortDir: 1 }) : { sortCol: i, sortDir: 1 });
  const csv = writeCsv([header, ...shown], { delimiter });

  if (!header.length) return <p className="text-body-md text-tx-faint">Paste or open a CSV file to see it as a table.</p>;
  return (
    <div className="min-w-0">
      <div className="flex flex-wrap items-center gap-2">
        <label className="flex-1 min-w-[180px]">
          <span className="sr-only">Search all columns</span>
          <input type="search" value={query.search} onChange={(e) => set({ search: e.target.value })} placeholder="Search every column" className={`${INPUT} w-full`} />
        </label>
        <button type="button" onClick={() => set({ filters: [...query.filters, { col: 0, op: "contains", value: "" }] })} className={BTN}>
          <Icon name="filter_alt" size={16} /> Add filter
        </button>
        <DownloadButton value={csv} filename="filtered.csv" mime="text/csv" className={BTN} iconSize={16} label="Download CSV" />
      </div>

      {query.filters.length > 0 && (
        <ul className="mt-3 space-y-2" aria-label="Filters">
          {query.filters.map((f, i) => {
            const update = (patch: Partial<RowFilter>) => set({ filters: query.filters.map((g, j) => (j === i ? { ...g, ...patch } : g)) });
            return (
              <li key={i} className="flex flex-wrap items-center gap-2">
                <select aria-label="Column" value={f.col} onChange={(e) => update({ col: Number(e.target.value) })} className={INPUT}>
                  {header.map((h, c) => (
                    <option key={c} value={c}>
                      {h.trim() || `Column ${c + 1}`}
                    </option>
                  ))}
                </select>
                <select aria-label="Condition" value={f.op} onChange={(e) => update({ op: e.target.value as FilterOp })} className={INPUT}>
                  {OPS.map((o) => (
                    <option key={o.value} value={o.value}>
                      {o.label}
                    </option>
                  ))}
                </select>
                {OPS.find((o) => o.value === f.op)?.needsValue && (
                  <input aria-label="Value" value={f.value} onChange={(e) => update({ value: e.target.value })} className={`${INPUT} w-40`} />
                )}
                <button type="button" onClick={() => set({ filters: query.filters.filter((_, j) => j !== i) })} className="icon-btn !w-9 !h-9" aria-label="Remove filter">
                  <Icon name="close" size={16} />
                </button>
              </li>
            );
          })}
        </ul>
      )}

      <p className="mt-3 text-label-md text-on-surface-variant" aria-live="polite">
        {shown.length === body.length ? `${body.length.toLocaleString("en-US")} rows` : `${shown.length.toLocaleString("en-US")} of ${body.length.toLocaleString("en-US")} rows match`}
        {" · click a column name to sort"}
      </p>
      <div className="mt-2 max-h-[560px] overflow-auto rounded-xl shadow-[inset_0_0_0_1px_var(--line)]" tabIndex={0} role="region" aria-label="Data table">
        <table className="w-full text-body-sm tabular-nums">
          <thead className="sticky top-0 bg-surface-container-low">
            <tr>
              {header.map((h, i) => (
                <th key={i} scope="col" aria-sort={query.sortCol === i ? (query.sortDir === 1 ? "ascending" : "descending") : "none"} className="px-3 py-2 text-left font-medium text-on-surface whitespace-nowrap border-b border-line">
                  <button type="button" onClick={() => sortBy(i)} className="inline-flex items-center gap-1 min-h-[28px] hover:underline underline-offset-2">
                    {h.trim() || `Column ${i + 1}`}
                    <Icon name={query.sortCol === i ? (query.sortDir === 1 ? "arrow_upward" : "arrow_downward") : "unfold_more"} size={14} className={query.sortCol === i ? "" : "text-tx-faint"} />
                  </button>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {shown.slice(0, limit).map((r, ri) => (
              <tr key={ri} className="border-b border-line last:border-b-0 hover:bg-surface-container-low">
                {header.map((_, ci) => (
                  <td key={ci} className="px-3 py-1.5 text-on-surface whitespace-nowrap max-w-[320px] truncate" title={r[ci] ?? ""}>
                    {r[ci] ?? ""}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
        {!shown.length && <p className="px-3 py-6 text-body-md text-tx-faint">No rows match.</p>}
      </div>
      {shown.length > limit && (
        <button type="button" onClick={() => setLimit((l) => l + PAGE * 5)} className={`${BTN} mt-3`}>
          Show more rows ({(shown.length - limit).toLocaleString("en-US")} not shown)
        </button>
      )}
    </div>
  );
}

/* ----------------------------------- Profile view ----------------------------------- */

const TYPE_LABEL: Record<string, string> = { integer: "Whole numbers", number: "Numbers", boolean: "Yes/No", date: "Dates", email: "Emails", url: "Links", text: "Text", empty: "Empty" };

function Spark({ values }: { values: number[] }) {
  const max = Math.max(...values, 1);
  const w = 120;
  const bw = w / values.length;
  return (
    <svg viewBox={`0 0 ${w} 32`} width={w} height={32} role="img" aria-label={`Distribution: ${values.join(", ")}`} className="block">
      {values.map((v, i) => {
        const h = (v / max) * 30;
        return <rect key={i} x={i * bw + 1} y={32 - Math.max(h, v ? 2 : 0)} width={Math.max(1, bw - 2)} height={Math.max(h, v ? 2 : 0)} rx={1.5} className="fill-[var(--viz-1)]" />;
      })}
    </svg>
  );
}

/** One card per column: type, missing, unique, top values, numeric summary and a small histogram. */
export function ProfileView({ rows }: { rows: string[][] }) {
  const profiles: ColumnProfile[] = useMemo(() => profileColumns(rows), [rows]);
  if (!profiles.length) return <p className="text-body-md text-tx-faint">Paste or open a CSV file to profile its columns.</p>;
  const n = Math.max(0, rows.length - 1);
  return (
    <div className="viz">
      <VizStyle />
      <p className="text-body-md text-on-surface-variant">
        {n.toLocaleString("en-US")} rows · {profiles.length} columns
      </p>
      <div className="mt-3 grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
        {profiles.map((p) => (
          <section key={p.index} className="rounded-xl bg-surface-container-low p-4 min-w-0" aria-label={p.name}>
            <div className="flex items-start justify-between gap-2">
              <h3 className="font-medium text-on-surface break-words min-w-0">{p.name}</h3>
              <span className="shrink-0 rounded-full bg-surface-container-high px-2 py-0.5 text-label-sm text-on-surface-variant">{TYPE_LABEL[p.type]}</span>
            </div>
            <dl className="mt-3 grid grid-cols-3 gap-2 text-body-sm">
              <div>
                <dt className="text-label-sm text-on-surface-variant">Filled</dt>
                <dd className="tabular-nums text-on-surface">{(p.count - p.missing).toLocaleString("en-US")}</dd>
              </div>
              <div>
                <dt className="text-label-sm text-on-surface-variant">Missing</dt>
                <dd className={`tabular-nums ${p.missing ? "text-error" : "text-on-surface"}`}>{p.missing.toLocaleString("en-US")}</dd>
              </div>
              <div>
                <dt className="text-label-sm text-on-surface-variant">Unique</dt>
                <dd className="tabular-nums text-on-surface">{p.unique.toLocaleString("en-US")}</dd>
              </div>
            </dl>
            {p.numeric && (
              <div className="mt-3 flex items-end justify-between gap-3">
                <dl className="grid grid-cols-2 gap-x-4 gap-y-1 text-body-sm tabular-nums">
                  {[
                    ["Min", p.numeric.min],
                    ["Max", p.numeric.max],
                    ["Mean", p.numeric.mean],
                    ["Median", p.numeric.median],
                  ].map(([k, v]) => (
                    <div key={k as string} className="flex gap-1.5">
                      <dt className="text-on-surface-variant">{k}</dt>
                      <dd className="text-on-surface">{fmtNum(v as number)}</dd>
                    </div>
                  ))}
                </dl>
                <Spark values={p.numeric.histogram} />
              </div>
            )}
            {p.numeric && p.numeric.outliers > 0 && <p className="mt-2 text-body-sm text-on-surface-variant">{p.numeric.outliers} possible outlier{p.numeric.outliers === 1 ? "" : "s"}</p>}
            {!p.numeric && p.top.length > 0 && (
              <ul className="mt-3 space-y-1 text-body-sm">
                {p.top.slice(0, 3).map((t) => (
                  <li key={t.value} className="flex justify-between gap-2">
                    <span className="truncate text-on-surface" title={t.value}>
                      {t.value}
                    </span>
                    <span className="shrink-0 tabular-nums text-on-surface-variant">×{t.count}</span>
                  </li>
                ))}
              </ul>
            )}
          </section>
        ))}
      </div>
    </div>
  );
}

/* ------------------------------------ Chart view ------------------------------------ */

/** Validated categorical palette (dataviz reference), dark by default like the site, light under .light. */
function VizStyle() {
  return (
    <style>{`
.viz{--viz-1:#338ced;--viz-2:#e76624;--viz-3:#00a888;--viz-4:#d28e05;--viz-5:#e24d8b;--viz-6:#0aac23;--viz-grid:var(--line)}
.light .viz{--viz-1:#257de0;--viz-2:#f47230;--viz-3:#00b894;--viz-4:#f2a600;--viz-5:#ee7fac;--viz-6:#008a17}
`}</style>
  );
}
const SLOT = (i: number) => `var(--viz-${(i % 6) + 1})`;

interface Tip {
  x: number;
  y: number;
  lines: string[];
}

/** Draw chart data as SVG with axes, a legend for 2+ series, hover tooltips and 2px surface gaps. */
export function ChartSvg({ data, svgRef }: { data: ChartData; svgRef?: React.Ref<SVGSVGElement> }) {
  const [tip, setTip] = useState<Tip | null>(null);
  /* Draw at the container's real width so labels stay a readable size on phones. */
  const wrap = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(720);
  useEffect(() => {
    const el = wrap.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setWidth(Math.round(e.contentRect.width)));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const W = Math.max(280, width);
  const narrow = W < 520;
  const H = narrow ? 300 : 360;
  const m = { l: narrow ? 44 : 56, r: narrow ? 8 : 16, t: 16, b: narrow ? 72 : 64 };
  const iw = W - m.l - m.r;
  const ih = H - m.t - m.b;
  const show = (e: React.MouseEvent | React.FocusEvent, lines: string[]) => {
    const box = (e.currentTarget as SVGElement).ownerSVGElement?.getBoundingClientRect();
    const r = (e.currentTarget as SVGElement).getBoundingClientRect();
    if (box) setTip({ x: r.left - box.left + r.width / 2, y: r.top - box.top, lines });
  };
  const hide = () => setTip(null);
  const marks: ReactNode[] = [];
  const axes: ReactNode[] = [];

  if (data.kind === "pie") {
    const total = data.points.reduce((t, p) => t + p.values[0], 0) || 1;
    let a0 = -Math.PI / 2;
    const cx = W / 2;
    const cy = H / 2;
    const R = Math.max(60, Math.min(130, W / 2 - (narrow ? 70 : 110)));
    data.points.forEach((p, i) => {
      const frac = p.values[0] / total;
      const a1 = a0 + frac * Math.PI * 2;
      const large = a1 - a0 > Math.PI ? 1 : 0;
      const [x0, y0, x1, y1] = [cx + R * Math.cos(a0), cy + R * Math.sin(a0), cx + R * Math.cos(a1), cy + R * Math.sin(a1)];
      const mid = (a0 + a1) / 2;
      const path = frac >= 0.9999 ? `M ${cx - R} ${cy} a ${R} ${R} 0 1 0 ${R * 2} 0 a ${R} ${R} 0 1 0 ${-R * 2} 0` : `M ${cx} ${cy} L ${x0} ${y0} A ${R} ${R} 0 ${large} 1 ${x1} ${y1} Z`;
      const lines = [p.label, `${fmtNum(p.values[0])} (${fmtNum(frac * 100)}%)`];
      marks.push(
        <path key={i} d={path} fill={SLOT(i)} stroke="var(--c-sc-lowest)" strokeWidth={2} tabIndex={0} onMouseEnter={(e) => show(e, lines)} onFocus={(e) => show(e, lines)} onMouseLeave={hide} onBlur={hide}>
          <title>{lines.join(": ")}</title>
        </path>
      );
      if (frac > 0.04) {
        const lx = cx + (R + 18) * Math.cos(mid);
        const ly = cy + (R + 18) * Math.sin(mid);
        marks.push(
          <text key={`l${i}`} x={lx} y={ly} textAnchor={Math.cos(mid) >= 0 ? "start" : "end"} dominantBaseline="middle" className="fill-[var(--c-on-surface)] text-[12px]">
            {p.label.length > 18 ? p.label.slice(0, 17) + "…" : p.label} · {fmtNum(frac * 100)}%
          </text>
        );
      }
      a0 = a1;
    });
  } else {
    const ys = data.points.flatMap((p) => p.values.filter(Number.isFinite));
    const yMin = Math.min(0, ...ys);
    const yMax = Math.max(0, ...ys);
    const yt = niceTicks(yMin, yMax);
    const y0 = yt[0];
    const y1 = yt[yt.length - 1] || 1;
    const Y = (v: number) => m.t + ih - ((v - y0) / (y1 - y0 || 1)) * ih;
    yt.forEach((t, i) =>
      axes.push(
        <g key={`y${i}`}>
          <line x1={m.l} x2={W - m.r} y1={Y(t)} y2={Y(t)} stroke="var(--viz-grid)" strokeWidth={1} />
          <text x={m.l - 8} y={Y(t)} textAnchor="end" dominantBaseline="middle" className="fill-[var(--c-on-surface-variant)] text-[11px] tabular-nums">
            {fmtNum(t)}
          </text>
        </g>
      )
    );
    const categorical = data.kind === "bar" || data.kind === "histogram";
    if (categorical) {
      const n = data.points.length;
      const band = iw / Math.max(1, n);
      const s = data.series.length;
      const gap = data.kind === "histogram" ? 2 : Math.min(16, band * 0.25);
      const bw = Math.max(1, (band - gap) / s - (s > 1 ? 2 : 0));
      const every = Math.ceil(n / Math.max(4, Math.floor(iw / 48)));
      data.points.forEach((p, i) => {
        p.values.forEach((v, si) => {
          const x = m.l + i * band + gap / 2 + si * (bw + (s > 1 ? 2 : 0));
          const top = Y(Math.max(0, v));
          const h = Math.abs(Y(v) - Y(0));
          const lines = [p.label, `${data.series[si]}: ${fmtNum(v)}`];
          const r = Math.min(4, bw / 2, h);
          const d = v >= 0 ? `M${x},${top + h} V${top + r} Q${x},${top} ${x + r},${top} H${x + bw - r} Q${x + bw},${top} ${x + bw},${top + r} V${top + h} Z` : `M${x},${top} H${x + bw} V${top + h - r} Q${x + bw},${top + h} ${x + bw - r},${top + h} H${x + r} Q${x},${top + h} ${x},${top + h - r} Z`;
          marks.push(
            <path key={`${i}-${si}`} d={d} fill={SLOT(si)} tabIndex={0} onMouseEnter={(e) => show(e, lines)} onFocus={(e) => show(e, lines)} onMouseLeave={hide} onBlur={hide}>
              <title>{lines.join(" — ")}</title>
            </path>
          );
        });
        if (i % every === 0)
          axes.push(
            <text key={`x${i}`} x={m.l + i * band + band / 2} y={H - m.b + 16} textAnchor="end" transform={`rotate(-35 ${m.l + i * band + band / 2} ${H - m.b + 16})`} className="fill-[var(--c-on-surface-variant)] text-[11px]">
              {data.kind === "histogram" ? fmtNum(p.x) : p.label.length > 16 ? p.label.slice(0, 15) + "…" : p.label}
            </text>
          );
      });
    } else {
      const xs = data.points.map((p) => p.x);
      const xMin = Math.min(...xs);
      const xMax = Math.max(...xs);
      const isDate = data.xLabel.endsWith("(date)");
      const X = (v: number) => m.l + ((v - xMin) / (xMax - xMin || 1)) * iw;
      const xt = isDate ? [xMin, xMin + (xMax - xMin) / 2, xMax] : niceTicks(xMin, xMax).filter((t) => t >= xMin && t <= xMax);
      xt.forEach((t, i) =>
        axes.push(
          <text key={`x${i}`} x={X(t)} y={H - m.b + 18} textAnchor="middle" className="fill-[var(--c-on-surface-variant)] text-[11px] tabular-nums">
            {isDate ? new Date(t).toISOString().slice(0, 10) : fmtNum(t)}
          </text>
        )
      );
      data.series.forEach((name, si) => {
        const pts = data.points.filter((p) => Number.isFinite(p.values[si]));
        if (data.kind === "line" && pts.length > 1)
          marks.push(<polyline key={`line${si}`} points={pts.map((p) => `${X(p.x)},${Y(p.values[si])}`).join(" ")} fill="none" stroke={SLOT(si)} strokeWidth={2} strokeLinejoin="round" />);
        pts.forEach((p, i) => {
          const lines = [p.label, `${name}: ${fmtNum(p.values[si])}`];
          marks.push(
            <circle key={`${si}-${i}`} cx={X(p.x)} cy={Y(p.values[si])} r={data.kind === "scatter" ? 4.5 : pts.length > 60 ? 0 : 3.5} fill={SLOT(si)} stroke="var(--c-sc-lowest)" strokeWidth={2} />
          );
          marks.push(
            <circle key={`hit${si}-${i}`} cx={X(p.x)} cy={Y(p.values[si])} r={9} fill="transparent" tabIndex={pts.length <= 300 ? 0 : -1} onMouseEnter={(e) => show(e, lines)} onFocus={(e) => show(e, lines)} onMouseLeave={hide} onBlur={hide}>
              <title>{lines.join(" — ")}</title>
            </circle>
          );
        });
      });
    }
    axes.push(<line key="base" x1={m.l} x2={W - m.r} y1={Y(0)} y2={Y(0)} stroke="var(--c-outline)" strokeWidth={1} />);
    axes.push(
      <text key="xl" x={m.l + iw / 2} y={H - 6} textAnchor="middle" className="fill-[var(--c-on-surface-variant)] text-[12px]">
        {data.xLabel}
      </text>
    );
  }

  return (
    <div ref={wrap} className="viz relative">
      <VizStyle />
      {data.series.length > 1 && data.kind !== "pie" && (
        <ul className="mb-2 flex flex-wrap gap-x-4 gap-y-1 text-body-sm text-on-surface" aria-label="Legend">
          {data.series.map((s, i) => (
            <li key={s} className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full" style={{ background: SLOT(i) }} />
              {s}
            </li>
          ))}
        </ul>
      )}
      {data.kind !== "pie" && <p className="mb-1 text-label-sm text-on-surface-variant">{data.yLabel}</p>}
      <svg ref={svgRef} viewBox={`0 0 ${W} ${H}`} width={W} height={H} role="img" aria-label={`${data.kind} chart of ${data.yLabel} by ${data.xLabel}`} className="block overflow-visible font-[system-ui,sans-serif]">
        {axes}
        {marks}
      </svg>
      {tip && (
        <div role="status" className="pointer-events-none absolute z-10 -translate-x-1/2 -translate-y-full rounded-lg bg-on-surface px-2.5 py-1.5 text-body-sm text-surface shadow-lg" style={{ left: tip.x, top: tip.y + 20 }}>
          {tip.lines.map((l, i) => (
            <div key={i} className={i === 0 ? "font-medium" : "tabular-nums"}>
              {l}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

/** Chart builder: choose a chart type and columns; shows the chart, its numbers, and download buttons. */
export function ChartView({ rows }: { rows: string[][] }) {
  const header = rows[0] ?? [];
  const profiles = useMemo(() => profileColumns(rows), [rows]);
  const numeric = profiles.filter((p) => p.numeric).map((p) => p.index);
  /* Default grouping: a text column with few distinct values (region, product), else any non-number column. */
  const firstText = profiles.find((p) => p.type === "text" && p.unique > 1 && p.unique <= 50)?.index ?? profiles.find((p) => !p.numeric)?.index ?? 0;
  const [kind, setKind] = useState<ChartKind>("bar");
  const [x, setX] = useState<number>(firstText);
  const [y, setY] = useState<number[]>(numeric.slice(0, 1));
  const [aggregate, setAggregate] = useState<Aggregate>("sum");
  const [showTable, setShowTable] = useState(false);
  const svgRef = useRef<SVGSVGElement>(null);
  const [png, setPng] = useState<string | null>(null);

  const yCols = y.filter((i) => i < header.length);
  let data: ChartData | null = null;
  let error: string | null = null;
  try {
    if (header.length && (yCols.length || aggregate === "count")) data = chartData(rows, { kind, x, y: yCols.length ? yCols : [x], aggregate });
    else if (header.length) error = "Pick a number column to plot.";
  } catch (e) {
    error = (e as Error).message;
  }

  const svgText = () => {
    const el = svgRef.current;
    if (!el) return "";
    const clone = el.cloneNode(true) as SVGSVGElement;
    const cs = getComputedStyle(el);
    const vars = ["--viz-1", "--viz-2", "--viz-3", "--viz-4", "--viz-5", "--viz-6", "--viz-grid", "--c-on-surface", "--c-on-surface-variant", "--c-outline", "--c-sc-lowest"];
    clone.setAttribute("xmlns", "http://www.w3.org/2000/svg");
    clone.setAttribute("style", vars.map((v) => `${v}:${cs.getPropertyValue(v)}`).join(";") + ";font-family:system-ui,sans-serif");
    const orig = el.querySelectorAll("text");
    clone.querySelectorAll("text").forEach((t, i) => {
      const st = getComputedStyle(orig[i]);
      t.setAttribute("fill", st.fill);
      t.setAttribute("font-size", st.fontSize);
    });
    return new XMLSerializer().serializeToString(clone);
  };
  const toPng = async () => {
    const src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svgText());
    const img = new Image();
    img.src = src;
    await img.decode();
    const c = document.createElement("canvas");
    c.width = (svgRef.current?.width.baseVal.value ?? 720) * 2;
    c.height = (svgRef.current?.height.baseVal.value ?? 360) * 2;
    const ctx = c.getContext("2d")!;
    ctx.fillStyle = getComputedStyle(document.body).backgroundColor || "#fff";
    ctx.fillRect(0, 0, c.width, c.height);
    ctx.drawImage(img, 0, 0, c.width, c.height);
    setPng(c.toDataURL("image/png"));
  };

  if (!header.length) return <p className="text-body-md text-tx-faint">Paste or open a CSV file to chart it.</p>;
  const colSelect = (label: string, value: number, onChange: (v: number) => void, only?: number[]) => (
    <label className="block">
      <span className="block text-label-md font-medium text-on-surface mb-1">{label}</span>
      <select value={value} onChange={(e) => onChange(Number(e.target.value))} className={`${INPUT} w-full`}>
        {header.map((h, i) => (!only || only.includes(i) ? <option key={i} value={i}>{h.trim() || `Column ${i + 1}`}</option> : null))}
      </select>
    </label>
  );
  const KINDS: [ChartKind, string, string][] = [
    ["bar", "Bar", "bar_chart"],
    ["line", "Line", "show_chart"],
    ["histogram", "Histogram", "equalizer"],
    ["scatter", "Scatter", "scatter_plot"],
    ["pie", "Pie", "pie_chart"],
  ];

  return (
    <div className="min-w-0">
      <div className="flex flex-wrap gap-1.5" role="group" aria-label="Chart type">
        {KINDS.map(([k, label, icon]) => (
          <button key={k} type="button" onClick={() => setKind(k)} aria-pressed={kind === k} className={`${CHIP} inline-flex items-center gap-1.5 ${kind === k ? CHIP_ON : CHIP_OFF}`}>
            <Icon name={icon} size={16} /> {label}
          </button>
        ))}
      </div>
      <div className="mt-4 grid grid-cols-1 sm:grid-cols-3 gap-3">
        {kind !== "histogram" && colSelect(kind === "bar" || kind === "pie" ? "Group by" : "X axis", x, setX)}
        {numeric.length > 0 && colSelect(kind === "histogram" ? "Column" : "Value", yCols[0] ?? numeric[0], (v) => setY([v, ...yCols.slice(1).filter((i) => i !== v)]), numeric)}
        {(kind === "bar" || kind === "pie") && (
          <label className="block">
            <span className="block text-label-md font-medium text-on-surface mb-1">Combine with</span>
            <select value={aggregate} onChange={(e) => setAggregate(e.target.value as Aggregate)} className={`${INPUT} w-full`}>
              <option value="sum">Sum</option>
              <option value="avg">Average</option>
              <option value="count">Count of rows</option>
              <option value="min">Minimum</option>
              <option value="max">Maximum</option>
            </select>
          </label>
        )}
      </div>
      {(kind === "bar" || kind === "line") && numeric.length > 1 && (
        <fieldset className="mt-3">
          <legend className="text-label-md font-medium text-on-surface mb-1">Also plot (up to 3 series)</legend>
          <div className="flex flex-wrap gap-x-4 gap-y-1">
            {numeric
              .filter((i) => i !== yCols[0])
              .map((i) => (
                <label key={i} className="inline-flex items-center gap-2 text-body-sm text-on-surface cursor-pointer">
                  <input
                    type="checkbox"
                    checked={yCols.includes(i)}
                    disabled={!yCols.includes(i) && yCols.length >= 3}
                    onChange={(e) => setY(e.target.checked ? [...yCols, i] : yCols.filter((c) => c !== i))}
                    className="h-4 w-4 accent-[var(--c-primary)]"
                  />
                  {header[i].trim()}
                </label>
              ))}
          </div>
        </fieldset>
      )}

      <div className="mt-5 rounded-xl bg-surface-container-lowest p-3 sm:p-4 shadow-[inset_0_0_0_1px_var(--line)] min-w-0">
        {error ? <p role="alert" className="text-body-md text-on-surface-variant">{error}</p> : data && <ChartSvg data={data} svgRef={svgRef} />}
        {data?.note && <p className="mt-2 text-body-sm text-on-surface-variant">{data.note}</p>}
      </div>
      {data && (
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <button type="button" onClick={() => setShowTable((s) => !s)} aria-expanded={showTable} className={BTN}>
            <Icon name="table_rows" size={16} /> {showTable ? "Hide numbers" : "Show numbers"}
          </button>
          <button type="button" onClick={() => saveText(svgText(), "chart.svg", "image/svg+xml")} className={BTN}>
            <Icon name="download" size={16} /> Download SVG
          </button>
          {png ? (
            <a href={png} download="chart.png" className={BTN} onClick={() => setTimeout(() => setPng(null), 500)}>
              <Icon name="download" size={16} /> Save PNG
            </a>
          ) : (
            <button type="button" onClick={toPng} className={BTN}>
              <Icon name="image" size={16} /> Make PNG
            </button>
          )}
        </div>
      )}
      {data && showTable && (
        <div className="mt-3 max-h-[320px] overflow-auto rounded-xl shadow-[inset_0_0_0_1px_var(--line)]" tabIndex={0} role="region" aria-label="Chart numbers">
          <table className="w-full text-body-sm tabular-nums">
            <thead className="sticky top-0 bg-surface-container-low">
              <tr>
                <th scope="col" className="px-3 py-2 text-left font-medium">{data.xLabel}</th>
                {data.series.map((s) => (
                  <th key={s} scope="col" className="px-3 py-2 text-right font-medium">
                    {s}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {data.points.slice(0, 500).map((p, i) => (
                <tr key={i} className="border-t border-line">
                  <td className="px-3 py-1.5">{p.label}</td>
                  {p.values.map((v, j) => (
                    <td key={j} className="px-3 py-1.5 text-right">
                      {fmtNum(v)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
          <div className="p-2">
            <CopyButton value={[[data.xLabel, ...data.series], ...data.points.map((p) => [p.label, ...p.values.map(fmtNum)])].map((r) => r.join("\t")).join("\n")} className={BTN} iconSize={16} label="Copy as table" />
          </div>
        </div>
      )}
    </div>
  );
}
