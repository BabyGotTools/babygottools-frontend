"use client";

import { useMemo, useState } from "react";
import Icon from "@/components/common/Icon";
import CopyButton from "@/components/tools/CopyButton";
import DownloadButton from "@/components/tools/DownloadButton";
import JsonTree from "./JsonTree";
import { BTN, CARD, CHIP, CHIP_OFF, CHIP_ON, ChartView, DataInput, INPUT, ProfileView, TableView, emptyQuery, type TableQuery } from "./views";
import { alignTable, cleanCsv, jsonErrorLocation, jsonStats, jsonToCsvText, parseCsv, queryRows, searchJson, toYaml, writeCsv, type CleanOptions } from "../engines";

export const SAMPLE_CSV = `date,region,product,units,revenue
2026-01-05,North,Notebook,42,1260
2026-01-05,South,Backpack,12,1080
2026-01-12,North,Backpack,18,1620
2026-01-12,East,Water Bottle,55,825
2026-01-19,South,Notebook,30,900
2026-01-19,West,Desk Lamp,9,1215
2026-01-26,East,Notebook,38,1140
2026-01-26,North,Desk Lamp,14,1890
2026-02-02,West,Water Bottle,61,915
2026-02-02,South,Desk Lamp,7,945
2026-02-09,North,Notebook,47,1410
2026-02-09,East,Backpack,21,1890
2026-02-16,West,Notebook,26,780
2026-02-16,South,Water Bottle,49,735
2026-02-23,North,Water Bottle,58,870
2026-02-23,East,Desk Lamp,11,1485
2026-03-02,West,Backpack,15,1350
2026-03-02,North,Notebook,52,1560
2026-03-09,South,Backpack,19,1710
2026-03-09,East,Notebook,44,1320`;

function useCsv(initial = SAMPLE_CSV) {
  const [text, setText] = useState(initial);
  const parsed = useMemo(() => parseCsv(text), [text]);
  return { text, setText, rows: parsed.rows, delimiter: parsed.delimiter, error: parsed.errors[0] };
}
const ParseNote = ({ error }: { error?: { row: number; message: string } }) =>
  error ? (
    <p role="alert" className="mt-2 rounded-xl bg-error-container text-on-error-container px-3 py-2 text-body-sm">
      Row {error.row}: {error.message}
    </p>
  ) : null;

/* --------------------------------------- CSV --------------------------------------- */

export function CsvAnalyzer() {
  const csv = useCsv();
  return (
    <div className="space-y-4">
      <section className={`${CARD} p-5`} aria-label="Data">
        <DataInput value={csv.text} onChange={csv.setText} rows={5} />
        <ParseNote error={csv.error} />
      </section>
      <section className={`${CARD} p-5`} aria-label="Column profile">
        <ProfileView rows={csv.rows} />
      </section>
    </div>
  );
}

export function CsvSortFilter() {
  const csv = useCsv();
  const [query, setQuery] = useState<TableQuery>(emptyQuery);
  return (
    <div className="space-y-4">
      <section className={`${CARD} p-5`} aria-label="Data">
        <DataInput value={csv.text} onChange={csv.setText} rows={4} />
        <ParseNote error={csv.error} />
      </section>
      <section className={`${CARD} p-5 min-w-0`} aria-label="Table">
        <TableView rows={csv.rows} query={query} setQuery={setQuery} delimiter={csv.delimiter} />
      </section>
    </div>
  );
}

export function CsvChart() {
  const csv = useCsv();
  return (
    <div className="grid grid-cols-1 xl:grid-cols-[minmax(0,4fr)_minmax(0,8fr)] gap-4 items-start">
      <section className={`${CARD} p-5`} aria-label="Data">
        <DataInput value={csv.text} onChange={csv.setText} rows={12} />
        <ParseNote error={csv.error} />
      </section>
      <section className={`${CARD} p-5 min-w-0`} aria-label="Chart">
        <ChartView key={csv.rows[0]?.join("\u0000")} rows={csv.rows} />
      </section>
    </div>
  );
}

type StudioTab = "table" | "profile" | "clean" | "chart" | "export";
const CLEAN_STEPS: [keyof CleanOptions, string][] = [
  ["trim", "Trim spaces"],
  ["collapse", "Collapse double spaces"],
  ["emptyRows", "Remove empty rows"],
  ["emptyCols", "Remove empty columns"],
  ["dedupe", "Remove duplicate rows"],
  ["numbers", "Turn 1,250.50 into 1250.50"],
  ["snakeHeaders", "Column names in snake_case"],
];

export function CsvStudio() {
  const csv = useCsv();
  const [tab, setTab] = useState<StudioTab>("table");
  const [query, setQuery] = useState<TableQuery>(emptyQuery);
  const [cleaned, setCleaned] = useState<{ source: string; rows: string[][]; changes: string[] } | null>(null);
  const [steps, setSteps] = useState<CleanOptions>({ trim: true, collapse: true, emptyRows: true, emptyCols: false, dedupe: true, numbers: false, snakeHeaders: false });
  const [format, setFormat] = useState<"csv" | "tsv" | "json" | "markdown">("csv");

  const base = cleaned && cleaned.source === csv.text ? cleaned.rows : csv.rows;
  const header = base[0] ?? [];
  const visible = useMemo(() => [header, ...queryRows(base.slice(1), query)], [base, header, query]);
  const filtered = visible.length - 1 !== base.length - 1;

  const exported = useMemo(() => {
    if (format === "tsv") return writeCsv(visible, { delimiter: "\t" });
    if (format === "json") return JSON.stringify(visible.slice(1).map((r) => Object.fromEntries(header.map((h, i) => [h, r[i] ?? ""]))), null, 2);
    if (format === "markdown") {
      const esc = (s: string) => s.replace(/\|/g, "\\|");
      return [`| ${header.map(esc).join(" | ")} |`, `| ${header.map(() => "---").join(" | ")} |`, ...visible.slice(1).map((r) => `| ${header.map((_, i) => esc(r[i] ?? "")).join(" | ")} |`)].join("\n");
    }
    return writeCsv(visible);
  }, [format, visible, header]);

  const TABS: [StudioTab, string, string][] = [
    ["table", "Table", "table_rows"],
    ["profile", "Profile", "analytics"],
    ["clean", "Clean", "cleaning_services"],
    ["chart", "Chart", "bar_chart"],
    ["export", "Export", "download"],
  ];
  return (
    <div className="space-y-4">
      <section className={`${CARD} p-5`} aria-label="Data">
        <DataInput
          value={csv.text}
          onChange={(v) => {
            csv.setText(v);
            setQuery(emptyQuery());
          }}
          rows={4}
        />
        <ParseNote error={csv.error} />
      </section>
      <section className={`${CARD} p-5 min-w-0`}>
        <div className="flex flex-wrap items-center gap-1.5" role="tablist" aria-label="Studio">
          {TABS.map(([t, label, icon]) => (
            <button key={t} type="button" role="tab" aria-selected={tab === t} onClick={() => setTab(t)} className={`${CHIP} inline-flex items-center gap-1.5 ${tab === t ? CHIP_ON : CHIP_OFF}`}>
              <Icon name={icon} size={16} /> {label}
            </button>
          ))}
          {(filtered || cleaned) && (
            <span className="ml-auto text-body-sm text-on-surface-variant">
              {[cleaned && cleaned.source === csv.text ? "cleaned" : "", filtered ? `${visible.length - 1} of ${base.length - 1} rows (filtered)` : ""].filter(Boolean).join(" · ")}
            </span>
          )}
        </div>
        <div className="mt-4" role="tabpanel" aria-label={TABS.find(([t]) => t === tab)?.[1]}>
          {tab === "table" && <TableView rows={base} query={query} setQuery={setQuery} />}
          {tab === "profile" && <ProfileView rows={visible} />}
          {tab === "chart" && <ChartView key={header.join("\u0000")} rows={visible} />}
          {tab === "clean" && (
            <div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-2">
                {CLEAN_STEPS.map(([k, label]) => (
                  <label key={k} className="flex items-center gap-2 text-body-md text-on-surface cursor-pointer min-h-[32px]">
                    <input type="checkbox" checked={Boolean(steps[k])} onChange={(e) => setSteps({ ...steps, [k]: e.target.checked })} className="h-4 w-4 accent-[var(--c-primary)]" />
                    {label}
                  </label>
                ))}
              </div>
              <div className="mt-4 flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => {
                    const r = cleanCsv(csv.rows, steps);
                    setCleaned({ source: csv.text, ...r });
                    setQuery(emptyQuery());
                  }}
                  className="inline-flex items-center gap-1.5 h-9 px-4 rounded-full text-body-sm bg-on-surface text-surface font-medium"
                >
                  <Icon name="auto_fix_high" size={16} /> Apply clean-up
                </button>
                {cleaned && (
                  <button type="button" onClick={() => setCleaned(null)} className={BTN}>
                    <Icon name="undo" size={16} /> Back to the original
                  </button>
                )}
              </div>
              {cleaned && cleaned.source === csv.text && (
                <p role="status" className="mt-3 rounded-xl bg-surface-container px-3 py-2 text-body-sm text-on-surface-variant">
                  {cleaned.changes.length ? cleaned.changes.join(" · ") : "Nothing needed cleaning."} Every tab now uses the cleaned data.
                </p>
              )}
            </div>
          )}
          {tab === "export" && (
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <label>
                  <span className="sr-only">Format</span>
                  <select value={format} onChange={(e) => setFormat(e.target.value as typeof format)} className={INPUT}>
                    <option value="csv">CSV</option>
                    <option value="tsv">TSV (tab-separated)</option>
                    <option value="json">JSON</option>
                    <option value="markdown">Markdown table</option>
                  </select>
                </label>
                <CopyButton value={exported} className={BTN} iconSize={16} label="Copy" />
                <DownloadButton value={exported} filename={`data.${format === "markdown" ? "md" : format}`} mime={format === "json" ? "application/json" : "text/plain"} className={BTN} iconSize={16} label="Download" />
                <span className="text-body-sm text-on-surface-variant">{filtered ? "Exports the rows that match your table filters." : "Exports every row."}</span>
              </div>
              <pre tabIndex={0} aria-label="Export preview" className="mt-3 max-h-[420px] overflow-auto rounded-xl bg-surface-container-low p-4 font-mono text-[13px] text-on-surface whitespace-pre">
                {exported.length > 20000 ? exported.slice(0, 20000) + "\n…" : exported}
              </pre>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}

/* --------------------------------------- JSON --------------------------------------- */

const SAMPLE_JSON = JSON.stringify(
  {
    store: { name: "Corner Books", open: true, rating: 4.7 },
    books: [
      { id: 1, title: "Sayings of the Century", author: "Nigel Rees", price: 8.95, tags: ["quotes"] },
      { id: 2, title: "Moby Dick", author: "Herman Melville", price: 8.99, isbn: "0-553-21311-3", tags: ["classic", "sea"] },
      { id: 3, title: "The Lord of the Rings", author: "J. R. R. Tolkien", price: 22.99, isbn: "0-395-19395-8", tags: ["fantasy"] },
    ],
    staff: [{ name: "Ada", role: "manager" }],
    lastStockCheck: null,
  },
  null,
  2
);

function useJson(initial = SAMPLE_JSON) {
  const [text, setText] = useState(initial);
  const parsed = useMemo(() => {
    if (!text.trim()) return { ok: false as const, error: "Paste JSON or open a .json file.", where: null };
    try {
      return { ok: true as const, value: JSON.parse(text) as unknown };
    } catch (e) {
      const msg = (e as Error).message;
      return { ok: false as const, error: msg, where: jsonErrorLocation(text, msg) };
    }
  }, [text]);
  return { text, setText, parsed };
}

function JsonError({ text, error, where }: { text: string; error: string; where: { line: number; column: number } | null }) {
  const line = where ? text.split("\n")[where.line - 1] ?? "" : "";
  return (
    <div role="alert" className="rounded-xl bg-error-container text-on-error-container px-4 py-3">
      <p className="text-body-md font-medium">{where ? `Not valid JSON: line ${where.line}, column ${where.column}` : "Not valid JSON"}</p>
      <p className="mt-1 text-body-sm">{error}</p>
      {where && (
        <pre className="mt-2 overflow-x-auto font-mono text-[13px]">
          {`${where.line} | ${line}\n${" ".repeat(String(where.line).length)} | ${" ".repeat(Math.max(0, where.column - 1))}^`}
        </pre>
      )}
    </div>
  );
}

function TreePanel({ value }: { value: unknown }) {
  const [q, setQ] = useState("");
  const [cmd, setCmd] = useState<{ version: number; mode: "expand" | "collapse" | "default" }>({ version: 0, mode: "default" });
  const [picked, setPicked] = useState<string | null>(null);
  const matches = useMemo(() => searchJson(value, q), [value, q]);
  const stats = useMemo(() => jsonStats(value), [value]);
  return (
    <div className="min-w-0">
      <div className="flex flex-wrap items-center gap-2">
        <label className="flex-1 min-w-[180px]">
          <span className="sr-only">Search keys and values</span>
          <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search keys and values" className={`${INPUT} w-full`} />
        </label>
        <button type="button" onClick={() => setCmd((c) => ({ version: c.version + 1, mode: "expand" }))} className={BTN}>
          <Icon name="unfold_more" size={16} /> Expand all
        </button>
        <button type="button" onClick={() => setCmd((c) => ({ version: c.version + 1, mode: "collapse" }))} className={BTN}>
          <Icon name="unfold_less" size={16} /> Collapse all
        </button>
      </div>
      <p className="mt-2 text-body-sm text-on-surface-variant" aria-live="polite">
        {q.trim() ? `${matches.length}${matches.length >= 200 ? "+" : ""} match${matches.length === 1 ? "" : "es"}` : `${stats.objects} objects · ${stats.arrays} arrays · ${stats.values} values · ${stats.depth} levels deep`}
        {picked && (
          <>
            {" · "}
            <span className="font-mono text-on-surface">{picked}</span> copied
          </>
        )}
      </p>
      <div className="mt-2 max-h-[600px] overflow-auto rounded-xl bg-surface-container-low p-3">
        <JsonTree
          value={value}
          matches={matches}
          version={cmd.version}
          mode={cmd.mode}
          onPick={(p) => {
            navigator.clipboard?.writeText(p).catch(() => {});
            setPicked(p);
          }}
        />
      </div>
      <p className="mt-2 text-body-sm text-tx-faint">Click any key or value to copy its path.</p>
    </div>
  );
}

export function JsonViewer() {
  const j = useJson();
  return (
    <div className="space-y-4">
      <section className={`${CARD} p-5`} aria-label="JSON">
        <DataInput value={j.text} onChange={j.setText} accept=".json,.txt,application/json" label="JSON" rows={6} />
      </section>
      <section className={`${CARD} p-5 min-w-0`} aria-label="Tree">
        {j.parsed.ok ? <TreePanel value={j.parsed.value} /> : <JsonError text={j.text} error={j.parsed.error} where={j.parsed.where} />}
      </section>
    </div>
  );
}

const sortDeep = (v: unknown): unknown =>
  Array.isArray(v) ? v.map(sortDeep) : v && typeof v === "object" ? Object.fromEntries(Object.keys(v).sort().map((k) => [k, sortDeep((v as Record<string, unknown>)[k])])) : v;

export function JsonStudio() {
  const j = useJson();
  const [tab, setTab] = useState<"format" | "tree" | "convert">("format");
  const [indent, setIndent] = useState("2");
  const [sort, setSort] = useState(false);
  const [target, setTarget] = useState<"yaml" | "csv" | "table">("yaml");

  const formatted = useMemo(() => {
    if (!j.parsed.ok) return "";
    const v = sort ? sortDeep(j.parsed.value) : j.parsed.value;
    return JSON.stringify(v, null, indent === "min" ? 0 : indent === "tab" ? "\t" : Number(indent));
  }, [j.parsed, indent, sort]);
  const converted = useMemo(() => {
    if (!j.parsed.ok) return { text: "", error: "" };
    try {
      if (target === "yaml") return { text: toYaml(j.parsed.value) + "\n", error: "" };
      const csv = jsonToCsvText(j.parsed.value);
      return { text: target === "csv" ? csv : alignTable(parseCsv(csv, ",").rows), error: "" };
    } catch (e) {
      return { text: "", error: (e as Error).message };
    }
  }, [j.parsed, target]);

  const TABS: ["format" | "tree" | "convert", string, string][] = [
    ["format", "Format", "format_align_left"],
    ["tree", "Tree", "account_tree"],
    ["convert", "Convert", "transform"],
  ];
  return (
    <div className="space-y-4">
      <section className={`${CARD} p-5`} aria-label="JSON">
        <DataInput value={j.text} onChange={j.setText} accept=".json,.txt,application/json" label="JSON" rows={8} />
        <p className={`mt-2 text-body-sm ${j.parsed.ok ? "text-on-surface-variant" : "text-error"}`} aria-live="polite">
          {j.parsed.ok ? (
            <>
              <Icon name="check_circle" size={16} className="align-[-3px] text-primary" /> Valid JSON
            </>
          ) : j.parsed.where ? (
            `Not valid: line ${j.parsed.where.line}, column ${j.parsed.where.column}`
          ) : (
            "Not valid JSON"
          )}
        </p>
      </section>
      <section className={`${CARD} p-5 min-w-0`}>
        <div className="flex flex-wrap gap-1.5" role="tablist" aria-label="Studio">
          {TABS.map(([t, label, icon]) => (
            <button key={t} type="button" role="tab" aria-selected={tab === t} onClick={() => setTab(t)} className={`${CHIP} inline-flex items-center gap-1.5 ${tab === t ? CHIP_ON : CHIP_OFF}`}>
              <Icon name={icon} size={16} /> {label}
            </button>
          ))}
        </div>
        <div className="mt-4" role="tabpanel">
          {!j.parsed.ok ? (
            <JsonError text={j.text} error={j.parsed.error} where={j.parsed.where} />
          ) : tab === "tree" ? (
            <TreePanel value={j.parsed.value} />
          ) : (
            <div>
              <div className="flex flex-wrap items-center gap-2">
                {tab === "format" ? (
                  <>
                    <label>
                      <span className="sr-only">Indent</span>
                      <select value={indent} onChange={(e) => setIndent(e.target.value)} className={INPUT}>
                        <option value="2">2 spaces</option>
                        <option value="4">4 spaces</option>
                        <option value="tab">Tabs</option>
                        <option value="min">Minified</option>
                      </select>
                    </label>
                    <label className="inline-flex items-center gap-2 text-body-sm text-on-surface cursor-pointer min-h-[36px]">
                      <input type="checkbox" checked={sort} onChange={(e) => setSort(e.target.checked)} className="h-4 w-4 accent-[var(--c-primary)]" />
                      Sort keys A to Z
                    </label>
                  </>
                ) : (
                  <label>
                    <span className="sr-only">Convert to</span>
                    <select value={target} onChange={(e) => setTarget(e.target.value as typeof target)} className={INPUT}>
                      <option value="yaml">YAML</option>
                      <option value="csv">CSV</option>
                      <option value="table">Aligned table</option>
                    </select>
                  </label>
                )}
                <span className="ml-auto flex gap-1.5">
                  <CopyButton value={tab === "format" ? formatted : converted.text} className={BTN} iconSize={16} label="Copy" />
                  <DownloadButton
                    value={tab === "format" ? formatted : converted.text}
                    filename={tab === "format" ? "data.json" : target === "yaml" ? "data.yaml" : target === "csv" ? "data.csv" : "data.txt"}
                    mime="text/plain"
                    className={BTN}
                    iconSize={16}
                    label="Download"
                  />
                </span>
              </div>
              {tab === "convert" && converted.error ? (
                <p role="alert" className="mt-3 rounded-xl bg-surface-container px-3 py-2 text-body-sm text-on-surface-variant">
                  {converted.error}
                </p>
              ) : (
                <pre tabIndex={0} aria-label="Result" className="mt-3 max-h-[520px] overflow-auto rounded-xl bg-surface-container-low p-4 font-mono text-[13px] text-on-surface whitespace-pre">
                  {tab === "format" ? formatted : converted.text}
                </pre>
              )}
              {tab === "format" && (
                <p className="mt-2 text-body-sm text-tx-faint">
                  {formatted.length.toLocaleString("en-US")} characters ({j.text.length ? `${Math.round((formatted.length / j.text.length) * 100)}% of the original` : ""})
                </p>
              )}
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
