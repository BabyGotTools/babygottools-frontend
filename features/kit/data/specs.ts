/** Workspace specs for the kit Data tools, keyed by slug. Loaded only on Data tool pages. */
import type { FormResult, TextResult, TextToolSpec, ToolSpec } from "../types";
import { parseCsv, writeCsv, DELIMITERS, DELIMITERS_AUTO, QUOTE_MODES, delimiterName, type QuoteMode, parseTsv, formatCsv, alignTable, validateCsv, findDuplicateRows, mergeColumns, splitColumn, cleanCsv, missingReport, parseNumbers, describeData, fmtNum, boxPlotSvg, quantile, QUANTILE_METHODS, type QuantileMethod, jsonToSchema, parseJsonData } from "./engines";

/** Shared: a plain "please enter…" result for missing or invalid input. */
const need = (what: string): FormResult => ({ note: `Enter ${what} to see the result.` });

/** Shared: turn a thrown engine error into a readable error result for text tools. */
const fail = (e: unknown): TextResult => ({ output: "", error: true, note: e instanceof Error ? e.message : String(e) });

export const SPECS: Record<string, ToolSpec> = {
  "csv-delimiter-converter": {
    kind: "text",
    sample: 'name;city;amount\nAda Lovelace;London;1250,50\n"Hopper; Grace";New York;980,00',
    inputLabel: "Delimited text",
    outputLabel: "Converted",
    mono: true,
    downloadName: "converted.csv",
    options: [
      { id: "from", label: "From", type: "select", options: DELIMITERS_AUTO, default: "auto" },
      { id: "to", label: "To", type: "select", options: DELIMITERS, default: "," },
      { id: "quote", label: "Quotes", type: "select", options: QUOTE_MODES, default: "minimal" },
    ],
    run: (input, o) => {
      if (!input.trim()) return { output: "" };
      const p = parseCsv(input, String(o.from));
      const out = writeCsv(p.rows, { delimiter: String(o.to), quote: String(o.quote) as QuoteMode });
      return {
        output: out,
        stats: [{ label: "Rows", value: p.rows.length }, { label: "Read as", value: delimiterName(p.delimiter) }],
        note: p.errors[0] ? `Row ${p.errors[0].row}: ${p.errors[0].message}` : undefined,
        error: p.errors.length > 0,
      };
    },
  },
  "csv-to-tsv": {
    kind: "text",
    sample: 'id,name,notes\n1,Ada Lovelace,"Wrote the first program, 1843"\n2,Grace Hopper,"Coined ""bug""\nfor computers"',
    inputLabel: "CSV",
    outputLabel: "TSV",
    mono: true,
    downloadName: "data.tsv",
    options: [
      { id: "from", label: "Input separator", type: "select", options: DELIMITERS_AUTO, default: "auto" },
      { id: "flatten", label: "Replace tabs and line breaks inside values with spaces", type: "toggle", default: true },
    ],
    run: (input, o) => {
      if (!input.trim()) return { output: "" };
      const p = parseCsv(input, String(o.from));
      const flat = Boolean(o.flatten);
      let changed = 0;
      const rows = p.rows.map((r) =>
        r.map((c) => {
          if (!flat || !/[\t\r\n]/.test(c)) return c;
          changed++;
          return c.replace(/[\t\r\n]+/g, " ");
        })
      );
      const out = flat ? rows.map((r) => r.join("\t")).join("\n") : writeCsv(rows, { delimiter: "\t" });
      return {
        output: out,
        stats: [{ label: "Rows", value: rows.length }],
        note: changed ? `${changed} value${changed === 1 ? "" : "s"} had tabs or line breaks, now spaces, so every row stays on one line.` : undefined,
      };
    },
  },
  "tsv-to-csv": {
    kind: "text",
    sample: "id\tname\tcity\tnotes\n1\tAda Lovelace\tLondon\tWrote the first program, 1843\n2\tGrace Hopper\tNew York\tSaid \"it's easier to ask forgiveness\"",
    inputLabel: "TSV (or cells copied from a spreadsheet)",
    outputLabel: "CSV",
    mono: true,
    downloadName: "data.csv",
    options: [
      { id: "to", label: "Output separator", type: "select", options: DELIMITERS.filter((d) => d.value !== "\t"), default: "," },
      { id: "quote", label: "Quotes", type: "select", options: QUOTE_MODES, default: "minimal" },
      { id: "quoted", label: "Input has quoted cells", type: "toggle", default: false },
    ],
    run: (input, o) => {
      if (!input.trim()) return { output: "" };
      const rows = parseTsv(input, Boolean(o.quoted));
      return { output: writeCsv(rows, { delimiter: String(o.to), quote: String(o.quote) as QuoteMode }), stats: [{ label: "Rows", value: rows.length }] };
    },
  },
  "csv-formatter": {
    kind: "text",
    sample: 'id , name , email\n1, Ada Lovelace ,ada@example.com\n\n2,"Grace Hopper",\n3,Linus Torvalds,linus@example.org,extra',
    inputLabel: "CSV",
    outputLabel: "Formatted",
    mono: true,
    downloadName: "formatted.csv",
    options: [
      { id: "trim", label: "Trim spaces around values", type: "toggle", default: true },
      { id: "empty", label: "Remove empty rows", type: "toggle", default: true },
      { id: "pad", label: "Give every row the same number of columns", type: "toggle", default: true },
      { id: "quote", label: "Quotes", type: "select", options: QUOTE_MODES, default: "minimal" },
      { id: "eol", label: "Line endings", type: "select", options: [{ value: "lf", label: "LF (Mac, Linux)" }, { value: "crlf", label: "CRLF (Windows, Excel)" }], default: "lf" },
      { id: "view", label: "Output", type: "select", options: [{ value: "csv", label: "CSV" }, { value: "aligned", label: "Aligned columns (for reading)" }], default: "csv" },
    ],
    run: (input, o) => {
      if (!input.trim()) return { output: "" };
      const p = parseCsv(input);
      const f = formatCsv(p.rows, { trim: Boolean(o.trim), dropEmptyRows: Boolean(o.empty), padRows: Boolean(o.pad) });
      const output = o.view === "aligned" ? alignTable(f.rows) : writeCsv(f.rows, { delimiter: p.delimiter, quote: String(o.quote) as QuoteMode, eol: o.eol === "crlf" ? "\r\n" : "\n" });
      return { output, stats: [{ label: "Rows", value: f.rows.length }], note: f.changes.length ? `Changes: ${f.changes.join(", ")}.` : "Already tidy; nothing needed changing." };
    },
  },
  "csv-validator": {
    kind: "text",
    sample: 'id,name,email,name\n1,Ada Lovelace,ada@example.com,x\n2,Grace Hopper,grace@example.com\n3,"Linus, T",linus@example.org,y,z',
    inputLabel: "CSV",
    outputLabel: "Report",
    run: (input) => {
      if (!input.trim()) return { output: "", note: "Paste a CSV file to check it." };
      const r = validateCsv(input);
      const lines = [
        r.ok ? "No problems found: every row has the same number of values as the header." : `${r.problems.length} problem${r.problems.length === 1 ? "" : "s"} found:`,
        ...r.problems.map((p) => `• ${p}`),
        "",
        `Separator: ${delimiterName(r.delimiter)}`,
        `Columns: ${r.columns}`,
        `Data rows: ${r.rows}`,
        ...(r.notes.length ? ["", "Worth knowing:", ...r.notes.map((n) => `• ${n}`)] : []),
      ];
      return { output: lines.join("\n"), stats: [{ label: "Problems", value: r.problems.length }, { label: "Rows", value: r.rows }], note: r.ok ? "Valid CSV." : undefined };
    },
  },
  "csv-duplicates": {
    kind: "text",
    sample: "email,name,plan\nada@example.com,Ada Lovelace,pro\ngrace@example.com,Grace Hopper,free\nADA@example.com ,Ada L.,pro\nlinus@example.org,Linus Torvalds,team\ngrace@example.com,Grace Hopper,free",
    inputLabel: "CSV",
    outputLabel: "Result",
    mono: true,
    downloadName: "deduplicated.csv",
    options: [
      { id: "show", label: "Show", type: "select", options: [{ value: "unique", label: "Rows without duplicates" }, { value: "dups", label: "Only the duplicated rows" }], default: "unique" },
      { id: "columns", label: "Compare columns (blank = whole row)", type: "text", default: "email", placeholder: "email or 1, 3" },
      { id: "ignoreCase", label: "Ignore upper/lower case", type: "toggle", default: true },
      { id: "header", label: "First row is the header", type: "toggle", default: true },
    ],
    run: (input, o) => {
      if (!input.trim()) return { output: "" };
      try {
        const p = parseCsv(input);
        const r = findDuplicateRows(p.rows, { header: Boolean(o.header), columns: String(o.columns ?? ""), ignoreCase: Boolean(o.ignoreCase) });
        return {
          output: writeCsv(o.show === "dups" ? r.duplicates : r.unique, { delimiter: p.delimiter }),
          stats: [{ label: "Duplicate rows", value: r.removed }, { label: "Groups", value: r.groups.length }],
          note: r.groups.length ? `Duplicates found at rows ${r.groups.slice(0, 5).map((g) => g.join(" = ")).join("; ")}${r.groups.length > 5 ? "; …" : ""} (the first of each is kept).` : "No duplicate rows.",
        };
      } catch (e) {
        return fail(e);
      }
    },
  },
  "csv-merge-columns": {
    kind: "text",
    sample: "id,first_name,middle,last_name,city\n1,Ada,,Lovelace,London\n2,Grace,Brewster,Hopper,New York",
    inputLabel: "CSV",
    outputLabel: "Merged",
    mono: true,
    downloadName: "merged.csv",
    options: [
      { id: "columns", label: "Columns to merge", type: "text", default: "first_name, middle, last_name", placeholder: "first_name, last_name" },
      { id: "sep", label: "Separator", type: "text", default: " ", placeholder: "space, -, /" },
      { id: "name", label: "New column name", type: "text", default: "full_name", placeholder: "full_name" },
      { id: "keep", label: "Keep the original columns", type: "toggle", default: false },
    ],
    run: (input, o) => {
      if (!input.trim()) return { output: "" };
      try {
        const p = parseCsv(input);
        const rows = mergeColumns(p.rows, String(o.columns ?? ""), { sep: String(o.sep ?? " "), name: String(o.name ?? ""), keep: Boolean(o.keep) });
        return { output: writeCsv(rows, { delimiter: p.delimiter }), stats: [{ label: "Rows", value: rows.length - 1 }] };
      } catch (e) {
        return fail(e);
      }
    },
  },
  "csv-split-column": {
    kind: "text",
    sample: "id,full_name,location\n1,Ada Lovelace,London/United Kingdom\n2,Grace Brewster Hopper,New York/United States\n3,Linus Torvalds,Portland/United States",
    inputLabel: "CSV",
    outputLabel: "Split",
    mono: true,
    downloadName: "split.csv",
    options: [
      { id: "column", label: "Column to split", type: "text", default: "full_name", placeholder: "name or number" },
      { id: "sep", label: "Split on", type: "text", default: " ", placeholder: "space, /, -" },
      { id: "max", label: "At most this many parts (0 = all)", type: "number", default: 2, min: 0, max: 50 },
      { id: "names", label: "New column names", type: "text", default: "first_name, last_name", placeholder: "first, last (optional)" },
      { id: "keep", label: "Keep the original column", type: "toggle", default: false },
    ],
    run: (input, o) => {
      if (!input.trim()) return { output: "" };
      try {
        const p = parseCsv(input);
        const rows = splitColumn(p.rows, String(o.column ?? ""), { sep: String(o.sep || " "), names: String(o.names ?? ""), max: Number(o.max) || 0, keep: Boolean(o.keep) });
        return { output: writeCsv(rows, { delimiter: p.delimiter }), stats: [{ label: "New columns", value: rows[0].length - p.rows[0].length + (o.keep ? 0 : 1) }] };
      } catch (e) {
        return fail(e);
      }
    },
  },
  "csv-cleaner": {
    kind: "text",
    sample: 'Customer ID, Full Name ,Notes,Total Spent,Internal\n1,  Ada   Lovelace ,,"$1,250.50",\n\n2,Grace Hopper,VIP,"2,000",\n2,Grace Hopper,VIP,"2,000",\n3,Linus  Torvalds,,980,',
    inputLabel: "CSV",
    outputLabel: "Cleaned",
    mono: true,
    downloadName: "cleaned.csv",
    options: [
      { id: "trim", label: "Trim spaces", type: "toggle", default: true },
      { id: "collapse", label: "Collapse double spaces", type: "toggle", default: true },
      { id: "emptyRows", label: "Remove empty rows", type: "toggle", default: true },
      { id: "emptyCols", label: "Remove empty columns", type: "toggle", default: true },
      { id: "dedupe", label: "Remove duplicate rows", type: "toggle", default: true },
      { id: "numbers", label: "Turn 1,250.50 into 1250.50", type: "toggle", default: true },
      { id: "snake", label: "Column names in snake_case", type: "toggle", default: true },
      { id: "rename", label: "Rename (old=new, …)", type: "text", default: "", placeholder: "Total Spent=total" },
      { id: "drop", label: "Remove columns", type: "text", default: "", placeholder: "Internal, Notes" },
    ],
    run: (input, o) => {
      if (!input.trim()) return { output: "" };
      try {
        const p = parseCsv(input);
        const r = cleanCsv(p.rows, {
          trim: Boolean(o.trim),
          collapse: Boolean(o.collapse),
          emptyRows: Boolean(o.emptyRows),
          emptyCols: Boolean(o.emptyCols),
          dedupe: Boolean(o.dedupe),
          numbers: Boolean(o.numbers),
          snakeHeaders: Boolean(o.snake),
          rename: String(o.rename ?? ""),
          drop: String(o.drop ?? ""),
        });
        return { output: writeCsv(r.rows, { delimiter: p.delimiter }), stats: [{ label: "Rows", value: r.rows.length - 1 }, { label: "Columns", value: r.rows[0]?.length ?? 0 }], note: r.changes.length ? r.changes.join(" · ") : "Nothing needed cleaning." };
      } catch (e) {
        return fail(e);
      }
    },
  },
  "csv-missing": {
    kind: "text",
    sample: "id,name,email,phone,city,plan\n1,Ada Lovelace,ada@example.com,,London,pro\n2,Grace Hopper,,N/A,New York,free\n3,Linus Torvalds,linus@example.org,+1 555 0100,,team\n4,Margaret Hamilton,,null,Boston,\n5,Tim Berners-Lee,tim@example.net,-,Geneva,pro",
    inputLabel: "CSV",
    outputLabel: "Missing values by column",
    mono: true,
    options: [{ id: "loose", label: "Count NA, N/A, null, - and ? as missing", type: "toggle", default: true }],
    run: (input, o) => {
      if (!input.trim()) return { output: "" };
      const r = missingReport(parseCsv(input).rows, Boolean(o.loose));
      const bar = (pct: number) => "█".repeat(Math.round(pct / 10)).padEnd(10, "·");
      const table = alignTable([["Column", "Missing", "Filled", "% missing", ""], ...r.cols.map((c) => [c.name, String(c.missing), String(c.filled), `${c.pct.toFixed(1)}%`, bar(c.pct)])]);
      return {
        output: `${table}\n\n${r.complete} of ${r.rows} rows are complete; ${r.rowsWithMissing} have at least one missing value.`,
        stats: [{ label: "Rows", value: r.rows }, { label: "Complete rows", value: r.complete }],
      };
    },
  },
  "statistics-calculator": {
    kind: "form",
    fields: [
      { id: "data", label: "Numbers", type: "textarea", rows: 6, default: "12, 15, 15, 18, 21, 22, 24, 25, 27, 29, 31, 34, 35, 38, 72", hint: "Separated by commas, spaces or new lines; a spreadsheet column pastes fine" },
    ],
    compute: (v) => {
      const { values, bad } = parseNumbers(String(v.data));
      if (!values.length) return need("some numbers");
      const d = describeData(values);
      const f = fmtNum;
      return {
        results: [
          { label: "Mean", value: f(d.mean), primary: true },
          { label: "Median", value: f(d.median) },
          { label: "Mode", value: d.modes.length ? d.modes.map(f).join(", ") : "None (no value repeats)" },
          { label: "Standard deviation (sample)", value: f(d.sampleSd), hint: `Population: ${f(d.sd)}` },
          { label: "Variance (sample)", value: f(d.sampleVariance), hint: `Population: ${f(d.variance)}` },
          { label: "Count", value: String(d.n) },
          { label: "Sum", value: f(d.sum) },
          { label: "Range", value: `${f(d.range)} (${f(d.min)} to ${f(d.max)})` },
          { label: "Quartiles", value: `Q1 ${f(d.q1)} · Q3 ${f(d.q3)}`, hint: `IQR ${f(d.iqr)}` },
          { label: "Outliers (1.5 × IQR)", value: d.outliers.length ? d.outliers.map(f).join(", ") : "None", hint: `Outside ${f(d.lowerFence)} to ${f(d.upperFence)}` },
          { label: "Skewness", value: f(d.skewness), hint: d.skewness > 0.5 ? "Long tail to the right" : d.skewness < -0.5 ? "Long tail to the left" : "Roughly symmetric" },
          { label: "Excess kurtosis", value: f(d.kurtosis) },
          { label: "Coefficient of variation", value: Number.isFinite(d.cv) ? `${f(d.cv * 100)}%` : "—" },
          { label: "Standard error of the mean", value: f(d.sem) },
          { label: "95% confidence interval for the mean", value: d.n > 1 ? `${f(d.ci95[0])} to ${f(d.ci95[1])}` : "Needs at least 2 values" },
        ],
        svg: boxPlotSvg(d, values),
        note: bad.length ? `Ignored (not numbers): ${bad.slice(0, 8).join(", ")}${bad.length > 8 ? "…" : ""}` : undefined,
      };
    },
  },
  "standard-deviation": {
    kind: "form",
    fields: [
      { id: "data", label: "Numbers", type: "textarea", rows: 5, default: "2, 4, 4, 4, 5, 5, 7, 9", hint: "Separated by commas, spaces or new lines" },
      { id: "kind", label: "Treat as", type: "select", options: [{ value: "sample", label: "A sample (divide by n − 1)" }, { value: "population", label: "The whole population (divide by n)" }], default: "sample" },
    ],
    compute: (v) => {
      const { values, bad } = parseNumbers(String(v.data));
      if (!values.length) return need("some numbers");
      const d = describeData(values);
      const sample = v.kind !== "population";
      if (sample && d.n < 2) return { note: "A sample needs at least two numbers. Switch to population for a single value.", error: true };
      const f = fmtNum;
      const ss = d.variance * d.n;
      const divisor = sample ? d.n - 1 : d.n;
      const rows = values.slice(0, 200).map((x, i) => [String(i + 1), f(x), f(x - d.mean), f((x - d.mean) ** 2)]);
      return {
        results: [
          { label: sample ? "Sample standard deviation (s)" : "Population standard deviation (σ)", value: f(sample ? d.sampleSd : d.sd), primary: true },
          { label: sample ? "Sample variance (s²)" : "Population variance (σ²)", value: f(sample ? d.sampleVariance : d.variance) },
          { label: sample ? "Population SD, for comparison" : "Sample SD, for comparison", value: f(sample ? d.sd : d.sampleSd) },
          { label: "Mean", value: f(d.mean) },
          { label: "How it's worked out", value: `Sum of squared differences ${f(ss)} ÷ ${divisor} = ${f(ss / divisor)}; √${f(ss / divisor)} = ${f(Math.sqrt(ss / divisor))}` },
        ],
        table: { caption: `Each value's difference from the mean (${f(d.mean)})`, columns: ["#", "Value", "Value − mean", "Squared"], rows: [...rows, ["", "", "Total", f(ss)]] },
        note: [bad.length ? `Ignored: ${bad.slice(0, 8).join(", ")}` : "", values.length > 200 ? "The table shows the first 200 values; the result uses all of them." : ""].filter(Boolean).join(" ") || undefined,
      };
    },
  },
  "percentile-calculator": {
    kind: "form",
    fields: [
      { id: "data", label: "Numbers", type: "textarea", rows: 5, default: "48, 52, 55, 58, 61, 63, 64, 66, 68, 70, 71, 73, 75, 78, 81, 84, 88, 92, 95, 99", hint: "Separated by commas, spaces or new lines" },
      { id: "p", label: "Percentile", type: "number", default: 90, min: 0, max: 100, suffix: "th" },
      { id: "method", label: "Method", type: "select", options: QUANTILE_METHODS, default: "inclusive" },
      { id: "value", label: "Percentile rank of a value (optional)", type: "text", default: "75", placeholder: "e.g. 75" },
    ],
    compute: (v) => {
      const { values, bad } = parseNumbers(String(v.data));
      if (!values.length) return need("some numbers");
      const s = [...values].sort((a, b) => a - b);
      const method = String(v.method) as QuantileMethod;
      const p = Math.min(100, Math.max(0, Number(v.p) || 0));
      const at = (pp: number) => {
        const q = quantile(s, pp / 100, method);
        return q === null ? "Not defined for this many values" : fmtNum(q);
      };
      const results: { label: string; value: string; primary?: boolean; hint?: string }[] = [{ label: `${p}th percentile`, value: at(p), primary: true }];
      const target = String(v.value ?? "").trim();
      if (target) {
        const x = Number(target);
        if (Number.isFinite(x)) {
          const below = s.filter((y) => y < x).length;
          const equal = s.filter((y) => y === x).length;
          results.push({ label: `Percentile rank of ${fmtNum(x)}`, value: `${fmtNum(((below + 0.5 * equal) / s.length) * 100)}%`, hint: `${below} of ${s.length} values are lower${equal ? `, ${equal} equal` : ""}` });
        }
      }
      const q1 = quantile(s, 0.25, method);
      const q3 = quantile(s, 0.75, method);
      if (q1 !== null && q3 !== null) results.push({ label: "Interquartile range (IQR)", value: fmtNum(q3 - q1), hint: `Q1 ${fmtNum(q1)} to Q3 ${fmtNum(q3)}` });
      return {
        results,
        table: { caption: "Common percentiles", columns: ["Percentile", "Value"], rows: [10, 25, 50, 75, 90, 95, 99].map((pp) => [`P${pp}${pp === 25 ? " (Q1)" : pp === 50 ? " (median)" : pp === 75 ? " (Q3)" : ""}`, at(pp)]) },
        note: bad.length ? `Ignored (not numbers): ${bad.slice(0, 8).join(", ")}` : undefined,
      };
    },
  },
  "json-schema": {
    kind: "text",
    sample: JSON.stringify(
      [
        { id: 101, name: "Ada Lovelace", email: "ada@example.com", website: "https://example.com/ada", signed_up: "2024-03-01T10:15:00Z", tags: ["admin"], score: 98.5, manager: null },
        { id: 102, name: "Grace Hopper", email: "grace@example.com", signed_up: "2024-05-17T08:00:00Z", tags: [], score: 77 },
      ],
      null,
      2
    ),
    inputLabel: "Sample JSON",
    outputLabel: "JSON Schema",
    mono: true,
    downloadName: "schema.json",
    options: [
      { id: "samples", label: "A top-level array is a list of examples", type: "toggle", default: true },
      { id: "draft", label: "Version", type: "select", options: [{ value: "2020-12", label: "2020-12 (current)" }, { value: "07", label: "Draft 07" }], default: "2020-12" },
      { id: "title", label: "Title", type: "text", default: "", placeholder: "User" },
      { id: "formats", label: "Detect formats (email, date-time, uri…)", type: "toggle", default: true },
      { id: "allRequired", label: "Make every field required", type: "toggle", default: false },
      { id: "strict", label: "Forbid extra fields", type: "toggle", default: false },
    ],
    run: (input, o) => {
      try {
        const s = jsonToSchema(parseJsonData(input), {
          samples: Boolean(o.samples),
          draft: o.draft === "07" ? "07" : "2020-12",
          title: String(o.title ?? ""),
          formats: Boolean(o.formats),
          allRequired: Boolean(o.allRequired),
          strict: Boolean(o.strict),
        });
        return { output: JSON.stringify(s, null, 2) };
      } catch (e) {
        return fail(e);
      }
    },
  },
  "csv-analyzer": { kind: "component", component: "CsvAnalyzer" },
  "csv-sort-filter": { kind: "component", component: "CsvSortFilter" },
  "csv-chart": { kind: "component", component: "CsvChart" },
  "json-viewer": { kind: "component", component: "JsonViewer" },
  "json-studio": { kind: "component", component: "JsonStudio" },
  "csv-studio": { kind: "component", component: "CsvStudio" },
};
