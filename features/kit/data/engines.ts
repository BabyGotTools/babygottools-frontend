/** Pure engines for the kit Data tools (CSV, JSON, statistics). No DOM access; every function is unit-tested. */
import Papa from "papaparse";
export {};

/* ------------------------------------- CSV core ------------------------------------ */

export const DELIMITERS: { value: string; label: string }[] = [
  { value: ",", label: "Comma ," },
  { value: ";", label: "Semicolon ;" },
  { value: "\t", label: "Tab" },
  { value: "|", label: "Pipe |" },
];
export const DELIMITERS_AUTO = [{ value: "auto", label: "Detect automatically" }, ...DELIMITERS];
export const delimiterName = (d: string) => DELIMITERS.find((x) => x.value === d)?.label.replace(/ .$/, "") ?? JSON.stringify(d);

export interface CsvParsed {
  rows: string[][];
  delimiter: string;
  linebreak: string;
  errors: { row: number; message: string }[];
  bom: boolean;
}

/** The separator whose rows most consistently split into the same number (2+) of values. */
export function detectDelimiter(text: string): string {
  let best = ",";
  let bestScore = -1;
  for (const d of [",", ";", "\t", "|"]) {
    const rows = Papa.parse<string[]>(text.slice(0, 100000), { delimiter: d, preview: 100 }).data.filter((r) => !(r.length === 1 && r[0] === ""));
    if (!rows.length) continue;
    const freq = new Map<number, number>();
    for (const r of rows) freq.set(r.length, (freq.get(r.length) ?? 0) + 1);
    const [mode, count] = [...freq.entries()].sort((a, b) => b[1] - a[1] || b[0] - a[0])[0];
    const score = mode < 2 ? 0 : (count / rows.length) * 1000 + mode;
    if (score > bestScore) [best, bestScore] = [d, score];
  }
  return best;
}

/** Parse CSV-like text (quotes, embedded line breaks, BOM). Delimiter "auto" detects , ; tab or |. */
export function parseCsv(text: string, delimiter = "auto"): CsvParsed {
  const bom = text.startsWith("\uFEFF");
  const body = bom ? text.slice(1) : text;
  const r = Papa.parse<string[]>(body, { delimiter: delimiter === "auto" ? detectDelimiter(body) : delimiter, skipEmptyLines: false });
  let rows = r.data;
  while (rows.length && rows[rows.length - 1].length === 1 && rows[rows.length - 1][0] === "") rows = rows.slice(0, -1);
  const errors = r.errors
    .filter((e) => e.code !== "UndetectableDelimiter")
    .map((e) => ({ row: (e.row ?? 0) + 1, message: e.code === "MissingQuotes" ? "A quoted value is never closed, so the rest of the file is read as one cell." : e.code === "InvalidQuotes" ? "A quote appears in the middle of a value; double it (\"\") inside quoted values." : e.message }));
  return { rows, delimiter: r.meta.delimiter, linebreak: r.meta.linebreak, errors, bom };
}

export type QuoteMode = "minimal" | "all" | "nonnumeric";
export const QUOTE_MODES = [
  { value: "minimal", label: "Only when needed" },
  { value: "all", label: "Every value" },
  { value: "nonnumeric", label: "Every non-number" },
];

/** Write rows as delimited text. Values containing the delimiter, quotes, line breaks or edge spaces are always quoted. */
export function writeCsv(rows: string[][], o: { delimiter?: string; quote?: QuoteMode; eol?: string } = {}): string {
  const d = o.delimiter ?? ",";
  const q = o.quote ?? "minimal";
  const cell = (s: string) => {
    const must = s.includes(d) || /["\r\n]/.test(s) || /^\s|\s$/.test(s);
    const want = q === "all" || (q === "nonnumeric" && !/^-?\d+(\.\d+)?$/.test(s));
    return must || want ? `"${s.replace(/"/g, '""')}"` : s;
  };
  return rows.map((r) => r.map(cell).join(d)).join(o.eol ?? "\n");
}

/** Plain-text table with padded columns, for reading. */
export function alignTable(rows: string[][]): string {
  const w: number[] = [];
  for (const r of rows) r.forEach((c, i) => (w[i] = Math.max(w[i] ?? 0, Array.from(c).length)));
  return rows.map((r) => r.map((c, i) => (i === r.length - 1 ? c : c + " ".repeat(w[i] - Array.from(c).length))).join("  ").trimEnd()).join("\n");
}

/** Read TSV: one row per line, split on tabs. Quoted cells are understood only if asked (most TSV has none). */
export function parseTsv(text: string, quoted = false): string[][] {
  if (quoted) return parseCsv(text, "\t").rows;
  const lines = text.replace(/^﻿/, "").split(/\r?\n/);
  while (lines.length && lines[lines.length - 1] === "") lines.pop();
  return lines.map((l) => l.split("\t"));
}

export interface CsvFormatOptions {
  trim?: boolean;
  dropEmptyRows?: boolean;
  padRows?: boolean;
  quote?: QuoteMode;
  delimiter?: string;
  eol?: string;
}

/** Normalise CSV: trim cells, drop empty rows, make every row as wide as the header, consistent quoting and line endings. */
export function formatCsv(rows: string[][], o: CsvFormatOptions = {}): { rows: string[][]; changes: string[] } {
  const changes: string[] = [];
  let out = rows.map((r) => [...r]);
  if (o.trim) {
    let n = 0;
    out = out.map((r) => r.map((c) => (c !== c.trim() ? (n++, c.trim()) : c)));
    if (n) changes.push(`trimmed ${n} value${n === 1 ? "" : "s"}`);
  }
  if (o.dropEmptyRows) {
    const before = out.length;
    out = out.filter((r) => r.some((c) => c.trim() !== ""));
    if (before - out.length) changes.push(`removed ${before - out.length} empty row${before - out.length === 1 ? "" : "s"}`);
  }
  if (o.padRows && out.length) {
    const width = Math.max(...out.map((r) => r.length));
    let n = 0;
    out = out.map((r) => (r.length < width ? (n++, [...r, ...Array(width - r.length).fill("")]) : r));
    if (n) changes.push(`filled out ${n} short row${n === 1 ? "" : "s"}`);
  }
  return { rows: out, changes };
}

export interface CsvReport {
  ok: boolean;
  delimiter: string;
  rows: number;
  columns: number;
  problems: string[];
  notes: string[];
}

/** Check a CSV file for the problems that break imports. */
export function validateCsv(text: string): CsvReport {
  const p = parseCsv(text);
  const problems: string[] = [];
  const notes: string[] = [];
  const header = p.rows[0] ?? [];
  const width = header.length;
  for (const e of p.errors.slice(0, 5)) problems.push(`Row ${e.row}: ${e.message}`);
  const seen = new Map<string, number>();
  header.forEach((h, i) => {
    const k = h.trim().toLowerCase();
    if (!k) problems.push(`Column ${i + 1} has no name in the header.`);
    else if (seen.has(k)) problems.push(`Column ${i + 1} (“${h.trim()}”) has the same name as column ${seen.get(k)! + 1}.`);
    else seen.set(k, i);
  });
  const ragged = p.rows.map((r, i) => [i + 1, r.length] as const).filter(([, n], i) => i > 0 && n !== width && !(n === 1 && p.rows[i][0] === ""));
  for (const [row, n] of ragged.slice(0, 8)) problems.push(`Row ${row} has ${n} value${n === 1 ? "" : "s"}; the header has ${width}.`);
  if (ragged.length > 8) problems.push(`…and ${ragged.length - 8} more rows with the wrong number of values.`);
  const empty = p.rows.filter((r, i) => i > 0 && r.every((c) => !c.trim())).length;
  if (empty) notes.push(`${empty} empty row${empty === 1 ? "" : "s"}.`);
  if (p.bom) notes.push("The file starts with a byte-order mark (BOM). Excel likes it; some other tools show it as a strange character in the first column name.");
  const crlf = (text.match(/\r\n/g) ?? []).length;
  const lf = (text.match(/(?<!\r)\n/g) ?? []).length;
  if (crlf && lf) notes.push(`Mixed line endings: ${crlf} Windows (CRLF) and ${lf} Unix (LF).`);
  if (header.some((h) => h !== h.trim())) notes.push("Some column names have spaces around them.");
  return { ok: problems.length === 0, delimiter: p.delimiter, rows: Math.max(0, p.rows.length - 1), columns: width, problems, notes };
}

/** Column picks written as names or 1-based numbers ("email, 3") → indexes. Empty → all columns. */
export function resolveColumns(header: string[], spec: string): number[] {
  const t = spec.trim();
  if (!t) return header.map((_, i) => i);
  const lower = header.map((h) => h.trim().toLowerCase());
  return t.split(",").map((part) => {
    const p = part.trim();
    if (/^\d+$/.test(p)) {
      const n = Number(p);
      if (n < 1 || n > header.length) throw new Error(`There is no column ${n}; the file has ${header.length}.`);
      return n - 1;
    }
    const i = lower.indexOf(p.toLowerCase());
    if (i < 0) throw new Error(`There is no column called “${p}”. Columns: ${header.map((h) => h.trim()).join(", ")}.`);
    return i;
  });
}

/** Find exact duplicate rows (optionally by some columns, ignoring case/spaces). The first copy is kept. */
export function findDuplicateRows(rows: string[][], o: { header?: boolean; columns?: string; ignoreCase?: boolean; trim?: boolean } = {}) {
  const head = o.header !== false ? rows.slice(0, 1) : [];
  const body = o.header !== false ? rows.slice(1) : rows;
  const cols = resolveColumns(rows[0] ?? [], o.columns ?? "");
  const keyOf = (r: string[]) =>
    JSON.stringify(cols.map((i) => {
      let v = r[i] ?? "";
      if (o.trim !== false) v = v.trim();
      return o.ignoreCase ? v.toLowerCase() : v;
    }));
  const groups = new Map<string, number[]>();
  body.forEach((r, i) => {
    const k = keyOf(r);
    groups.set(k, [...(groups.get(k) ?? []), i]);
  });
  const dupIdx = new Set<number>();
  const firstOfDup = new Set<number>();
  for (const idx of groups.values())
    if (idx.length > 1) {
      firstOfDup.add(idx[0]);
      idx.slice(1).forEach((i) => dupIdx.add(i));
    }
  const offset = head.length + 1;
  return {
    unique: [...head, ...body.filter((_, i) => !dupIdx.has(i))],
    duplicates: [...head, ...body.filter((_, i) => dupIdx.has(i) || firstOfDup.has(i))],
    removed: dupIdx.size,
    groups: [...groups.values()].filter((g) => g.length > 1).map((g) => g.map((i) => i + offset)),
  };
}

/** Join columns into one, skipping blanks so there are no double separators. */
export function mergeColumns(rows: string[][], spec: string, o: { sep?: string; name?: string; keep?: boolean; skipEmpty?: boolean } = {}): string[][] {
  if (!rows.length) return rows;
  const cols = resolveColumns(rows[0], spec);
  if (cols.length < 2) throw new Error("Choose at least two columns to merge, separated by commas.");
  const sep = o.sep ?? " ";
  const name = o.name?.trim() || cols.map((i) => rows[0][i].trim()).join("_");
  return rows.map((r, ri) => {
    const merged = ri === 0 ? name : cols.map((i) => r[i] ?? "").filter((v) => !(o.skipEmpty !== false && !v.trim())).join(sep);
    const rest = o.keep ? r : r.filter((_, i) => !cols.includes(i));
    const at = o.keep ? r.length : Math.min(...cols);
    return [...rest.slice(0, at), merged, ...rest.slice(at)];
  });
}

/** Split one column into several by a separator. */
export function splitColumn(rows: string[][], spec: string, o: { sep?: string; names?: string; max?: number; keep?: boolean; trim?: boolean } = {}): string[][] {
  if (!rows.length) return rows;
  const [col] = resolveColumns(rows[0], spec);
  if (col === undefined) throw new Error("Choose the column to split.");
  const sep = o.sep || " ";
  const cut = (v: string) => {
    const parts = v.split(sep);
    const m = o.max && o.max > 0 ? o.max : Infinity;
    const out = parts.length > m ? [...parts.slice(0, m - 1), parts.slice(m - 1).join(sep)] : parts;
    return o.trim === false ? out : out.map((x) => x.trim());
  };
  const pieces = rows.slice(1).map((r) => cut(r[col] ?? ""));
  const width = Math.max(1, ...pieces.map((p) => p.length));
  const given = (o.names ?? "").split(",").map((s) => s.trim()).filter(Boolean);
  const base = rows[0][col].trim() || `column_${col + 1}`;
  const names = Array.from({ length: width }, (_, i) => given[i] ?? `${base}_${i + 1}`);
  return rows.map((r, ri) => {
    const vals = ri === 0 ? names : [...pieces[ri - 1], ...Array(width - pieces[ri - 1].length).fill("")];
    return o.keep ? [...r.slice(0, col + 1), ...vals, ...r.slice(col + 1)] : [...r.slice(0, col), ...vals, ...r.slice(col + 1)];
  });
}

export interface CleanOptions {
  trim?: boolean;
  collapse?: boolean;
  emptyRows?: boolean;
  emptyCols?: boolean;
  dedupe?: boolean;
  snakeHeaders?: boolean;
  numbers?: boolean;
  rename?: string;
  drop?: string;
}

const snake = (s: string) =>
  s
    .trim()
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/([a-z0-9])([A-Z])/g, "$1_$2")
    .replace(/[^A-Za-z0-9]+/g, "_")
    .replace(/^_|_$/g, "")
    .toLowerCase() || "column";

/** Apply several clean-up steps; returns the rows and a list of what changed. */
export function cleanCsv(input: string[][], o: CleanOptions): { rows: string[][]; changes: string[] } {
  let rows = input.map((r) => [...r]);
  const changes: string[] = [];
  const note = (n: number, what: string) => n && changes.push(`${what}: ${n}`);
  if (!rows.length) return { rows, changes };
  if (o.drop?.trim()) {
    const cols = resolveColumns(rows[0], o.drop);
    rows = rows.map((r) => r.filter((_, i) => !cols.includes(i)));
    note(cols.length, "Columns removed");
  }
  if (o.trim || o.collapse) {
    let n = 0;
    rows = rows.map((r) =>
      r.map((c) => {
        let v = o.trim ? c.trim() : c;
        if (o.collapse) v = v.replace(/[ \t]{2,}/g, " ");
        if (v !== c) n++;
        return v;
      })
    );
    note(n, "Values tidied");
  }
  if (o.numbers) {
    let n = 0;
    rows = rows.map((r, ri) =>
      ri === 0
        ? r
        : r.map((c) => {
            const m = /^\s*([-+]?)[$€£¥₹]?\s*(\d{1,3}(?:,\d{3})+|\d+)(\.\d+)?\s*$/.exec(c);
            if (!m || !m[2].includes(",")) return c;
            n++;
            return `${m[1] === "-" ? "-" : ""}${m[2].replace(/,/g, "")}${m[3] ?? ""}`;
          })
    );
    note(n, "Numbers with thousands separators simplified");
  }
  if (o.emptyRows) {
    const before = rows.length;
    rows = rows.filter((r, i) => i === 0 || r.some((c) => c.trim()));
    note(before - rows.length, "Empty rows removed");
  }
  if (o.emptyCols && rows.length > 1) {
    const keep = rows[0].map((_, i) => rows.slice(1).some((r) => (r[i] ?? "").trim()));
    const n = keep.filter((k) => !k).length;
    rows = rows.map((r) => r.filter((_, i) => keep[i] !== false));
    note(n, "Empty columns removed");
  }
  if (o.dedupe) {
    const seen = new Set<string>();
    const before = rows.length;
    rows = rows.filter((r, i) => {
      if (i === 0) return true;
      const k = JSON.stringify(r);
      if (seen.has(k)) return false;
      seen.add(k);
      return true;
    });
    note(before - rows.length, "Duplicate rows removed");
  }
  if (o.rename?.trim()) {
    let n = 0;
    for (const pair of o.rename.split(",")) {
      const [from, to] = pair.split("=").map((s) => s?.trim());
      if (!from || !to) throw new Error(`Write renames as old=new, separated by commas (“${pair.trim()}” isn't).`);
      const [i] = resolveColumns(rows[0], from);
      rows[0][i] = to;
      n++;
    }
    note(n, "Columns renamed");
  }
  if (o.snakeHeaders) {
    const before = rows[0].join("\u0000");
    rows[0] = rows[0].map(snake);
    if (rows[0].join("\u0000") !== before) changes.push("Column names changed to snake_case");
  }
  return { rows, changes };
}

const MISSING_TOKENS = new Set(["na", "n/a", "null", "none", "nan", "-", "--", "?", "missing", "#n/a"]);

/** Missing values per column. "Looks missing" also counts NA, N/A, null, -, ? and similar. */
export function missingReport(rows: string[][], looseTokens = true) {
  const header = rows[0] ?? [];
  const body = rows.slice(1);
  const isMissing = (v: string | undefined) => v === undefined || !v.trim() || (looseTokens && MISSING_TOKENS.has(v.trim().toLowerCase()));
  const cols = header.map((h, i) => {
    const missing = body.filter((r) => isMissing(r[i])).length;
    return { name: h.trim() || `column ${i + 1}`, missing, filled: body.length - missing, pct: body.length ? (missing / body.length) * 100 : 0 };
  });
  const rowsWithMissing = body.filter((r) => header.some((_, i) => isMissing(r[i]))).length;
  return { cols, rows: body.length, rowsWithMissing, complete: body.length - rowsWithMissing };
}

/* ------------------------------------ Statistics ----------------------------------- */

/** Numbers from pasted text: separated by commas, spaces, semicolons or new lines; $ € £ ₹ and % are ignored. */
export function parseNumbers(text: string): { values: number[]; bad: string[] } {
  const values: number[] = [];
  const bad: string[] = [];
  for (const tok of text.split(/[\s,;]+/).filter(Boolean)) {
    const t = tok.replace(/^[$€£¥₹]/, "").replace(/%$/, "");
    const n = /^[-+]?(\d+\.?\d*|\.\d+)(e[-+]?\d+)?$/i.test(t) ? Number(t) : NaN;
    if (Number.isFinite(n)) values.push(n);
    else bad.push(tok);
  }
  return { values, bad };
}

export type QuantileMethod = "inclusive" | "exclusive" | "nearest";
export const QUANTILE_METHODS = [
  { value: "inclusive", label: "Inclusive (Excel PERCENTILE.INC, NumPy default)" },
  { value: "exclusive", label: "Exclusive (Excel PERCENTILE.EXC)" },
  { value: "nearest", label: "Nearest rank" },
];

/** The p-th quantile (0–1) of sorted values. Returns null where the exclusive method is undefined. */
export function quantile(sorted: number[], p: number, method: QuantileMethod = "inclusive"): number | null {
  const n = sorted.length;
  if (!n || p < 0 || p > 1) return null;
  if (method === "nearest") return sorted[Math.max(0, Math.ceil(p * n) - 1)];
  const h = method === "inclusive" ? (n - 1) * p : (n + 1) * p - 1;
  if (h < 0 || h > n - 1) return null;
  const lo = Math.floor(h);
  return lo + 1 < n ? sorted[lo] + (h - lo) * (sorted[lo + 1] - sorted[lo]) : sorted[lo];
}

const T95 = [12.706, 4.303, 3.182, 2.776, 2.571, 2.447, 2.365, 2.306, 2.262, 2.228, 2.201, 2.179, 2.16, 2.145, 2.131, 2.12, 2.11, 2.101, 2.093, 2.086, 2.08, 2.074, 2.069, 2.064, 2.06, 2.056, 2.052, 2.048, 2.045, 2.042];
/** Two-sided 95% critical t value for the degrees of freedom. */
export function t95(df: number): number {
  if (df < 1) return NaN;
  if (df <= 30) return T95[df - 1];
  const pts: [number, number][] = [[30, 2.042], [40, 2.021], [60, 2.0], [120, 1.98], [Infinity, 1.96]];
  for (let i = 0; i < pts.length - 1; i++) {
    const [d0, t0] = pts[i];
    const [d1, t1] = pts[i + 1];
    if (df <= d1) return d1 === Infinity ? t0 + (t1 - t0) * (1 - 120 / df) : t0 + ((df - d0) / (d1 - d0)) * (t1 - t0);
  }
  return 1.96;
}

export interface Description {
  n: number;
  sum: number;
  mean: number;
  median: number;
  modes: number[];
  min: number;
  max: number;
  range: number;
  variance: number;
  sampleVariance: number;
  sd: number;
  sampleSd: number;
  q1: number;
  q3: number;
  iqr: number;
  lowerFence: number;
  upperFence: number;
  outliers: number[];
  skewness: number;
  kurtosis: number;
  cv: number;
  sem: number;
  ci95: [number, number];
}

/** Descriptive statistics. Quartiles use the inclusive method; outliers are outside 1.5 × IQR (Tukey). */
export function describeData(values: number[]): Description {
  const n = values.length;
  if (!n) throw new Error("Enter at least one number.");
  const s = [...values].sort((a, b) => a - b);
  const sum = s.reduce((a, b) => a + b, 0);
  const mean = sum / n;
  const ss = s.reduce((a, x) => a + (x - mean) ** 2, 0);
  const variance = ss / n;
  const sampleVariance = n > 1 ? ss / (n - 1) : NaN;
  const sampleSd = Math.sqrt(sampleVariance);
  const counts = new Map<number, number>();
  for (const x of s) counts.set(x, (counts.get(x) ?? 0) + 1);
  const top = Math.max(...counts.values());
  const modes = top > 1 ? [...counts.entries()].filter(([, c]) => c === top).map(([v]) => v) : [];
  const q1 = quantile(s, 0.25)!;
  const q3 = quantile(s, 0.75)!;
  const iqr = q3 - q1;
  const lowerFence = q1 - 1.5 * iqr;
  const upperFence = q3 + 1.5 * iqr;
  const m3 = s.reduce((a, x) => a + (x - mean) ** 3, 0) / n;
  const m4 = s.reduce((a, x) => a + (x - mean) ** 4, 0) / n;
  const g1 = m3 / variance ** 1.5;
  const skewness = n > 2 && variance > 0 ? (Math.sqrt(n * (n - 1)) / (n - 2)) * g1 : NaN;
  const g2 = m4 / variance ** 2 - 3;
  const kurtosis = n > 3 && variance > 0 ? ((n - 1) / ((n - 2) * (n - 3))) * ((n + 1) * g2 + 6) : NaN;
  const sem = sampleSd / Math.sqrt(n);
  const t = t95(n - 1);
  return {
    n,
    sum,
    mean,
    median: quantile(s, 0.5)!,
    modes,
    min: s[0],
    max: s[n - 1],
    range: s[n - 1] - s[0],
    variance,
    sampleVariance,
    sd: Math.sqrt(variance),
    sampleSd,
    q1,
    q3,
    iqr,
    lowerFence,
    upperFence,
    outliers: s.filter((x) => x < lowerFence || x > upperFence),
    skewness,
    kurtosis,
    cv: mean !== 0 ? sampleSd / Math.abs(mean) : NaN,
    sem,
    ci95: [mean - t * sem, mean + t * sem],
  };
}

/** Round for display: up to 4 decimal places (4 significant digits below 1), no trailing zeros. */
export const fmtNum = (x: number) => {
  if (!Number.isFinite(x)) return "—";
  const r = Math.abs(x) >= 1 || x === 0 ? Number(x.toFixed(4)) : Number(x.toPrecision(4));
  return Math.abs(r) >= 1e15 ? r.toExponential(4) : String(r);
};

/** A horizontal box plot as SVG (whiskers to the furthest non-outlier values). */
export function boxPlotSvg(d: Description, values: number[], w = 560): string {
  const s = [...values].sort((a, b) => a - b);
  const inside = s.filter((x) => x >= d.lowerFence && x <= d.upperFence);
  const lo = inside[0] ?? d.min;
  const hi = inside[inside.length - 1] ?? d.max;
  const pad = 30;
  const span = d.max - d.min || 1;
  const X = (v: number) => pad + ((v - d.min) / span) * (w - pad * 2);
  const y = 40;
  const ink = "#1f2328";
  const label = (v: number) => `<text x="${X(v).toFixed(1)}" y="${y + 42}" font-size="11" text-anchor="middle" fill="#57606a" font-family="system-ui,sans-serif">${fmtNum(v)}</text>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} 100" width="100%" role="img" aria-label="Box plot: minimum ${fmtNum(d.min)}, quartile 1 ${fmtNum(d.q1)}, median ${fmtNum(d.median)}, quartile 3 ${fmtNum(d.q3)}, maximum ${fmtNum(d.max)}">
<line x1="${X(lo)}" y1="${y}" x2="${X(d.q1)}" y2="${y}" stroke="${ink}"/><line x1="${X(d.q3)}" y1="${y}" x2="${X(hi)}" y2="${y}" stroke="${ink}"/>
<line x1="${X(lo)}" y1="${y - 10}" x2="${X(lo)}" y2="${y + 10}" stroke="${ink}"/><line x1="${X(hi)}" y1="${y - 10}" x2="${X(hi)}" y2="${y + 10}" stroke="${ink}"/>
<rect x="${X(d.q1)}" y="${y - 18}" width="${Math.max(1, X(d.q3) - X(d.q1))}" height="36" fill="#d9e7f5" stroke="${ink}"/>
<line x1="${X(d.median)}" y1="${y - 18}" x2="${X(d.median)}" y2="${y + 18}" stroke="${ink}" stroke-width="2.5"/>
${d.outliers.map((o) => `<circle cx="${X(o)}" cy="${y}" r="4" fill="none" stroke="#cf222e" stroke-width="1.5"/>`).join("")}
${[...new Set([lo, d.q1, d.median, d.q3, hi, ...d.outliers])].map(label).join("")}
</svg>`;
}

/* ---------------------------------- JSON Schema ------------------------------------ */

/** JSON.parse with a plain-language error. */
export function parseJsonData(input: string): unknown {
  if (!input.trim()) throw new Error("Paste some JSON to start.");
  try {
    return JSON.parse(input);
  } catch (e) {
    throw new Error(`This isn't valid JSON: ${(e as Error).message}`);
  }
}

type Schema = Record<string, unknown>;
const FORMATS: [string, RegExp][] = [
  ["date-time", /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d+)?)?(Z|[+-]\d{2}:\d{2})$/],
  ["date", /^\d{4}-\d{2}-\d{2}$/],
  ["email", /^[^\s@]+@[^\s@]+\.[^\s@]+$/],
  ["uri", /^https?:\/\/\S+$/],
  ["uuid", /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i],
  ["ipv4", /^(25[0-5]|2[0-4]\d|1?\d?\d)(\.(25[0-5]|2[0-4]\d|1?\d?\d)){3}$/],
];

function inferSchema(v: unknown, formats: boolean): Schema {
  if (v === null) return { type: "null" };
  if (typeof v === "boolean") return { type: "boolean" };
  if (typeof v === "number") return { type: Number.isInteger(v) ? "integer" : "number" };
  if (typeof v === "string") {
    const f = formats ? FORMATS.find(([, re]) => re.test(v))?.[0] : undefined;
    return f ? { type: "string", format: f } : { type: "string" };
  }
  if (Array.isArray(v)) {
    const items = v.map((x) => inferSchema(x, formats)).reduce<Schema | null>((a, b) => (a ? mergeSchema(a, b) : b), null);
    return items ? { type: "array", items } : { type: "array" };
  }
  const props: Record<string, Schema> = {};
  for (const [k, x] of Object.entries(v as object)) props[k] = inferSchema(x, formats);
  return { type: "object", properties: props, required: Object.keys(props) };
}

const typesOf = (s: Schema): string[] => (s.anyOf ? (s.anyOf as Schema[]).flatMap(typesOf) : Array.isArray(s.type) ? (s.type as string[]) : [s.type as string]);

/** Merge two inferred schemas: objects union their properties (required = in both), integer + number = number, other mixes become unions. */
export function mergeSchema(a: Schema, b: Schema): Schema {
  if (a.anyOf || b.anyOf || (a.type !== b.type && (["object", "array"].includes(a.type as string) || ["object", "array"].includes(b.type as string)) && !Array.isArray(a.type) && !Array.isArray(b.type))) {
    const parts = [...((a.anyOf as Schema[]) ?? [a]), ...((b.anyOf as Schema[]) ?? [b])];
    const out: Schema[] = [];
    for (const p of parts) {
      const i = out.findIndex((o) => o.type === p.type);
      if (i >= 0) out[i] = mergeSchema(out[i], p);
      else out.push(p);
    }
    return out.length === 1 ? out[0] : { anyOf: out };
  }
  if (a.type === "object" && b.type === "object") {
    const pa = a.properties as Record<string, Schema>;
    const pb = b.properties as Record<string, Schema>;
    const props: Record<string, Schema> = { ...pa };
    for (const [k, s] of Object.entries(pb)) props[k] = props[k] ? mergeSchema(props[k], s) : s;
    const req = (a.required as string[]).filter((k) => (b.required as string[]).includes(k));
    return { type: "object", properties: props, required: req };
  }
  if (a.type === "array" && b.type === "array") {
    const items = a.items && b.items ? mergeSchema(a.items as Schema, b.items as Schema) : (a.items ?? b.items);
    return items ? { type: "array", items } : { type: "array" };
  }
  const types = [...new Set([...typesOf(a), ...typesOf(b)])];
  const merged = types.includes("number") ? types.filter((t) => t !== "integer") : types;
  const out: Schema = { type: merged.length === 1 ? merged[0] : merged.sort() };
  if (a.format && a.format === b.format) out.format = a.format;
  return out;
}

function finishSchema(s: Schema, o: { strict?: boolean; allRequired?: boolean }): Schema {
  if (s.anyOf) return { anyOf: (s.anyOf as Schema[]).map((x) => finishSchema(x, o)) };
  if (s.type === "object") {
    const props = Object.fromEntries(Object.entries(s.properties as Record<string, Schema>).map(([k, v]) => [k, finishSchema(v, o)]));
    const required = o.allRequired ? Object.keys(props) : (s.required as string[]);
    return { type: "object", properties: props, ...(required.length ? { required } : {}), ...(o.strict ? { additionalProperties: false } : {}) };
  }
  if (s.type === "array" && s.items) return { type: "array", items: finishSchema(s.items as Schema, o) };
  return s;
}

export interface SchemaOptions {
  draft?: "2020-12" | "07";
  title?: string;
  formats?: boolean;
  strict?: boolean;
  allRequired?: boolean;
  /** Treat a top-level array as several examples of one object. */
  samples?: boolean;
}

/** Infer a JSON Schema from sample data. */
export function jsonToSchema(sample: unknown, o: SchemaOptions = {}): Schema {
  const formats = o.formats !== false;
  let body: Schema;
  if (o.samples && Array.isArray(sample) && sample.length) body = sample.map((x) => inferSchema(x, formats)).reduce((a, b) => mergeSchema(a, b));
  else body = inferSchema(sample, formats);
  return {
    $schema: o.draft === "07" ? "http://json-schema.org/draft-07/schema#" : "https://json-schema.org/draft/2020-12/schema",
    ...(o.title?.trim() ? { title: o.title.trim() } : {}),
    ...finishSchema(body, o),
  };
}

/* ------------------------------------ Profiling ------------------------------------ */

export type ColumnType = "integer" | "number" | "boolean" | "date" | "email" | "url" | "text" | "empty";

const isMissingCell = (v: string) => !v.trim() || MISSING_TOKENS.has(v.trim().toLowerCase());
const numberOf = (v: string) => {
  const t = v.trim().replace(/^[$€£¥₹]/, "").replace(/,(?=\d{3}(\D|$))/g, "");
  return /^[-+]?(\d+\.?\d*|\.\d+)(e[-+]?\d+)?%?$/i.test(t) ? Number(t.replace(/%$/, "")) : NaN;
};

/** The single type every non-missing value in a column fits, from most to least specific. */
export function columnType(values: string[]): ColumnType {
  const v = values.filter((x) => !isMissingCell(x)).map((x) => x.trim());
  if (!v.length) return "empty";
  if (v.every((x) => /^(true|false|yes|no)$/i.test(x))) return "boolean";
  if (v.every((x) => Number.isFinite(numberOf(x)))) return v.every((x) => Number.isInteger(numberOf(x))) ? "integer" : "number";
  if (v.every((x) => /^\d{4}-\d{2}-\d{2}([T ]\d{2}:\d{2}(:\d{2})?)?/.test(x) && !Number.isNaN(Date.parse(x)))) return "date";
  if (v.every((x) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(x))) return "email";
  if (v.every((x) => /^https?:\/\/\S+$/i.test(x))) return "url";
  return "text";
}

export interface ColumnProfile {
  name: string;
  index: number;
  type: ColumnType;
  count: number;
  missing: number;
  unique: number;
  top: { value: string; count: number }[];
  numeric?: { min: number; max: number; mean: number; median: number; sd: number; outliers: number; histogram: number[] };
  length?: { min: number; max: number };
}

/** A profile of every column: type, missing, unique, top values, and numeric summaries with a histogram. */
export function profileColumns(rows: string[][]): ColumnProfile[] {
  const header = rows[0] ?? [];
  const body = rows.slice(1);
  return header.map((h, index) => {
    const raw = body.map((r) => r[index] ?? "");
    const present = raw.filter((x) => !isMissingCell(x));
    const type = columnType(raw);
    const counts = new Map<string, number>();
    for (const x of present) counts.set(x.trim(), (counts.get(x.trim()) ?? 0) + 1);
    const top = [...counts.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).slice(0, 5).map(([value, count]) => ({ value, count }));
    const p: ColumnProfile = { name: h.trim() || `column ${index + 1}`, index, type, count: raw.length, missing: raw.length - present.length, unique: counts.size, top };
    if ((type === "integer" || type === "number") && present.length) {
      const nums = present.map(numberOf);
      const d = describeData(nums);
      const bins = Math.min(12, Math.max(1, Math.ceil(Math.log2(nums.length) + 1)));
      const hist = Array(bins).fill(0);
      const span = d.max - d.min || 1;
      for (const x of nums) hist[Math.min(bins - 1, Math.floor(((x - d.min) / span) * bins))]++;
      p.numeric = { min: d.min, max: d.max, mean: d.mean, median: d.median, sd: Number.isFinite(d.sampleSd) ? d.sampleSd : 0, outliers: d.outliers.length, histogram: hist };
    } else if (present.length) {
      const lens = present.map((x) => Array.from(x).length);
      p.length = { min: Math.min(...lens), max: Math.max(...lens) };
    }
    return p;
  });
}

/* ---------------------------------- Sort and filter --------------------------------- */

export type FilterOp = "contains" | "equals" | "not" | "gt" | "lt" | "empty" | "filled" | "starts";
export interface RowFilter {
  col: number;
  op: FilterOp;
  value: string;
}

/** Compare two cells: numbers numerically, dates by time, text naturally; empty cells last. */
export function compareCells(a: string, b: string): number {
  const ea = !a.trim();
  const eb = !b.trim();
  if (ea || eb) return ea === eb ? 0 : ea ? 1 : -1;
  const na = numberOf(a);
  const nb = numberOf(b);
  if (Number.isFinite(na) && Number.isFinite(nb)) return na - nb;
  return a.localeCompare(b, undefined, { numeric: true, sensitivity: "base" });
}

/** Rows (without header) that pass every filter and contain the search text, sorted if asked. */
export function queryRows(body: string[][], o: { search?: string; filters?: RowFilter[]; sortCol?: number; sortDir?: 1 | -1 } = {}): string[][] {
  const q = o.search?.trim().toLowerCase();
  let out = body.filter((r) => {
    if (q && !r.some((c) => c.toLowerCase().includes(q))) return false;
    return (o.filters ?? []).every((f) => {
      const c = (r[f.col] ?? "").trim();
      const v = f.value.trim();
      switch (f.op) {
        case "contains": return c.toLowerCase().includes(v.toLowerCase());
        case "starts": return c.toLowerCase().startsWith(v.toLowerCase());
        case "equals": return c.toLowerCase() === v.toLowerCase();
        case "not": return c.toLowerCase() !== v.toLowerCase();
        case "gt": return v !== "" && c !== "" && compareCells(c, v) > 0;
        case "lt": return v !== "" && c !== "" && compareCells(c, v) < 0;
        case "empty": return c === "";
        case "filled": return c !== "";
      }
    });
  });
  if (o.sortCol !== undefined && o.sortCol >= 0) {
    const col = o.sortCol;
    const dir = o.sortDir ?? 1;
    out = out.map((r, i) => [r, i] as const).sort((x, y) => {
      const ca = x[0][col] ?? "";
      const cb = y[0][col] ?? "";
      const emptyA = !ca.trim();
      const emptyB = !cb.trim();
      if (emptyA !== emptyB) return emptyA ? 1 : -1;
      return compareCells(ca, cb) * dir || x[1] - y[1];
    }).map(([r]) => r);
  }
  return out;
}

/* -------------------------------------- Charts -------------------------------------- */

export type ChartKind = "bar" | "line" | "histogram" | "scatter" | "pie";
export type Aggregate = "sum" | "avg" | "count" | "min" | "max";
export interface ChartPoint {
  label: string;
  x: number;
  values: number[];
}
export interface ChartData {
  kind: ChartKind;
  series: string[];
  points: ChartPoint[];
  xLabel: string;
  yLabel: string;
  note?: string;
}

const agg = (vals: number[], a: Aggregate) =>
  !vals.length ? 0 : a === "sum" ? vals.reduce((x, y) => x + y, 0) : a === "avg" ? vals.reduce((x, y) => x + y, 0) / vals.length : a === "count" ? vals.length : a === "min" ? Math.min(...vals) : Math.max(...vals);

/** Turn rows into chart-ready points. Bar and pie group by the x column; line and scatter use numbers or dates on x. */
export function chartData(rows: string[][], o: { kind: ChartKind; x: number; y: number[]; aggregate?: Aggregate; bins?: number; maxCategories?: number }): ChartData {
  const header = rows[0] ?? [];
  const body = rows.slice(1);
  const a = o.aggregate ?? "sum";
  const ys = o.kind === "histogram" || o.kind === "pie" || o.kind === "scatter" ? o.y.slice(0, 1) : o.y.slice(0, 3);
  const series = ys.map((i) => (a === "count" && (o.kind === "bar" || o.kind === "pie") ? "Count" : header[i]?.trim() || `column ${i + 1}`));
  const xName = header[o.x]?.trim() || "x";
  if (o.kind === "histogram") {
    const nums = body.map((r) => numberOf(r[ys[0]] ?? "")).filter(Number.isFinite);
    if (nums.length < 2) throw new Error("A histogram needs a column with at least two numbers.");
    const min = Math.min(...nums);
    const max = Math.max(...nums);
    const bins = o.bins && o.bins > 0 ? o.bins : Math.min(30, Math.max(5, Math.ceil(Math.log2(nums.length) + 1)));
    const w = (max - min) / bins || 1;
    const counts = Array(bins).fill(0);
    for (const n of nums) counts[Math.min(bins - 1, Math.floor((n - min) / w))]++;
    return { kind: "histogram", series: ["Count"], xLabel: series[0], yLabel: "Count", points: counts.map((c, i) => ({ label: `${fmtNum(min + i * w)} – ${fmtNum(min + (i + 1) * w)}`, x: min + i * w, values: [c] })) };
  }
  if (o.kind === "bar" || o.kind === "pie") {
    const groups = new Map<string, number[][]>();
    for (const r of body) {
      const k = (r[o.x] ?? "").trim() || "(empty)";
      if (!groups.has(k)) groups.set(k, ys.map(() => []));
      ys.forEach((yi, s) => {
        const n = numberOf(r[yi] ?? "");
        if (a === "count") groups.get(k)![s].push(1);
        else if (Number.isFinite(n)) groups.get(k)![s].push(n);
      });
    }
    let pts = [...groups.entries()].map(([label, vals], i) => ({ label, x: i, values: vals.map((v) => agg(v, a)) }));
    const max = o.kind === "pie" ? 6 : (o.maxCategories ?? 20);
    let note: string | undefined;
    if (pts.length > max) {
      pts.sort((p, q) => q.values[0] - p.values[0]);
      const rest = pts.slice(max - 1);
      pts = [...pts.slice(0, max - 1), { label: `Other (${rest.length})`, x: max - 1, values: ys.map((_, s) => (a === "avg" || a === "min" || a === "max" ? agg(rest.map((p) => p.values[s]), a) : rest.reduce((t, p) => t + p.values[s], 0))) }];
      note = `Showing the ${max - 1} largest groups; the other ${rest.length} are combined as “Other”.`;
    }
    if (o.kind === "pie" && pts.some((p) => p.values[0] < 0)) throw new Error("A pie chart can't show negative values. Use a bar chart instead.");
    return { kind: o.kind, series, xLabel: xName, yLabel: a === "count" ? "Count" : `${a === "avg" ? "Average" : a[0].toUpperCase() + a.slice(1)} of ${series.join(", ")}`, points: pts, note };
  }
  const xs = body.map((r) => {
    const raw = r[o.x] ?? "";
    const n = numberOf(raw);
    if (Number.isFinite(n)) return n;
    const t = Date.parse(raw);
    return Number.isNaN(t) ? NaN : t;
  });
  const isDate = body.some((r) => Number.isNaN(numberOf(r[o.x] ?? "")) && !Number.isNaN(Date.parse(r[o.x] ?? "")));
  const pts = body
    .map((r, i) => ({ label: (r[o.x] ?? "").trim(), x: xs[i], values: ys.map((yi) => numberOf(r[yi] ?? "")) }))
    .filter((p) => Number.isFinite(p.x) && p.values.some(Number.isFinite));
  if (!pts.length) throw new Error(`“${xName}” needs numbers or dates for a ${o.kind} chart. Pick a bar chart for categories.`);
  if (o.kind === "line") pts.sort((p, q) => p.x - q.x);
  return { kind: o.kind, series, xLabel: xName + (isDate ? " (date)" : ""), yLabel: series.join(", "), points: pts };
}

/** "Nice" axis ticks covering [min, max]. */
export function niceTicks(min: number, max: number, count = 5): number[] {
  if (min === max) return [min];
  const raw = (max - min) / count;
  const mag = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 2.5, 5, 10].map((m) => m * mag).find((s) => s >= raw) ?? 10 * mag;
  const start = Math.floor(min / step) * step;
  const out: number[] = [];
  for (let v = start; v <= max + step * 0.5; v += step) out.push(Number(v.toFixed(10)));
  return out;
}

/* ------------------------------------ JSON tools ----------------------------------- */

/** A JSONPath-style location for a node. */
export const jsonPathOf = (path: (string | number)[]) =>
  "$" + path.map((k) => (typeof k === "number" ? `[${k}]` : /^[A-Za-z_$][\w$]*$/.test(k) ? `.${k}` : `[${JSON.stringify(k)}]`)).join("");

/** Size of a JSON document: nodes by type and deepest nesting. */
export function jsonStats(v: unknown): { objects: number; arrays: number; values: number; depth: number } {
  const s = { objects: 0, arrays: 0, values: 0, depth: 0 };
  const walk = (x: unknown, d: number) => {
    s.depth = Math.max(s.depth, d);
    if (Array.isArray(x)) {
      s.arrays++;
      x.forEach((y) => walk(y, d + 1));
    } else if (x && typeof x === "object") {
      s.objects++;
      Object.values(x).forEach((y) => walk(y, d + 1));
    } else s.values++;
  };
  walk(v, 0);
  return s;
}

/** Paths whose key or value contains the search text (case-insensitive), up to a limit. */
export function searchJson(v: unknown, q: string, limit = 200): string[] {
  const needle = q.trim().toLowerCase();
  const out: string[] = [];
  if (!needle) return out;
  const walk = (x: unknown, path: (string | number)[]) => {
    if (out.length >= limit) return;
    if (Array.isArray(x)) x.forEach((y, i) => walk(y, [...path, i]));
    else if (x && typeof x === "object")
      for (const [k, y] of Object.entries(x)) {
        if (k.toLowerCase().includes(needle)) out.push(jsonPathOf([...path, k]));
        walk(y, [...path, k]);
      }
    else if (String(x).toLowerCase().includes(needle)) out.push(jsonPathOf(path));
  };
  walk(v, []);
  return [...new Set(out)];
}

/** Line and column of a JSON.parse error, from the position engines report. */
export function jsonErrorLocation(text: string, message: string): { line: number; column: number } | null {
  let pos: number | null = null;
  const m1 = /position (\d+)/i.exec(message);
  const m2 = /line (\d+) column (\d+)/i.exec(message);
  if (m2) return { line: Number(m2[1]), column: Number(m2[2]) };
  if (m1) pos = Number(m1[1]);
  if (pos === null) return null;
  const before = text.slice(0, pos).split("\n");
  return { line: before.length, column: before[before.length - 1].length + 1 };
}

/** JSON → YAML (block style; strings quoted only when they need it). */
export function toYaml(v: unknown, indent = 0): string {
  const pad = "  ".repeat(indent);
  const scalar = (x: unknown): string => {
    if (x === null) return "null";
    if (typeof x === "boolean" || typeof x === "number") return String(x);
    const s = String(x);
    const plain = /^[A-Za-z_][\w .\/-]*$/.test(s) && !/^(true|false|null|yes|no|on|off|~)$/i.test(s) && !/\s$/.test(s) && !/: /.test(s);
    return plain ? s : JSON.stringify(s);
  };
  if (Array.isArray(v)) {
    if (!v.length) return "[]";
    return v
      .map((x) => {
        if (x && typeof x === "object" && Object.keys(x).length) {
          const inner = toYaml(x, indent + 1).replace(/^\s+/, "");
          return `${pad}- ${inner}`;
        }
        return `${pad}- ${x && typeof x === "object" ? (Array.isArray(x) ? "[]" : "{}") : scalar(x)}`;
      })
      .join("\n");
  }
  if (v && typeof v === "object") {
    const entries = Object.entries(v);
    if (!entries.length) return "{}";
    return entries
      .map(([k, x]) => {
        const key = /^[A-Za-z_][\w-]*$/.test(k) ? k : JSON.stringify(k);
        if (x && typeof x === "object" && (Array.isArray(x) ? x.length : Object.keys(x).length)) return `${pad}${key}:\n${toYaml(x, indent + 1)}`;
        return `${pad}${key}: ${x && typeof x === "object" ? (Array.isArray(x) ? "[]" : "{}") : scalar(x)}`;
      })
      .join("\n");
  }
  return pad + scalar(v);
}

/** An array of objects → CSV (nested values become JSON text). */
export function jsonToCsvText(v: unknown, delimiter = ","): string {
  const arr = Array.isArray(v) ? v : [v];
  if (!arr.length || !arr.every((x) => x && typeof x === "object" && !Array.isArray(x))) throw new Error("CSV needs an array of objects, like [{\"id\": 1}, {\"id\": 2}].");
  const cols: string[] = [];
  for (const o of arr as Record<string, unknown>[]) for (const k of Object.keys(o)) if (!cols.includes(k)) cols.push(k);
  const cell = (x: unknown) => (x === null || x === undefined ? "" : typeof x === "object" ? JSON.stringify(x) : String(x));
  return writeCsv([cols, ...(arr as Record<string, unknown>[]).map((o) => cols.map((c) => cell(o[c])))], { delimiter });
}
