import { describe, expect, it } from "vitest";
import { parseCsv, writeCsv, alignTable, parseTsv, formatCsv, validateCsv, resolveColumns, findDuplicateRows, mergeColumns, splitColumn, cleanCsv, missingReport, parseNumbers, quantile, describeData, t95, fmtNum, jsonToSchema, mergeSchema, columnType, profileColumns, compareCells, queryRows, chartData, niceTicks, jsonPathOf, jsonStats, searchJson, jsonErrorLocation, toYaml, jsonToCsvText } from "@/features/kit/data/engines";
import { SPECS } from "@/features/kit/data/specs";
import { COMPONENTS } from "@/features/kit/data/components";
import { kitDataDefs } from "@/data/kit/data";
import { devTools } from "@/data/devTools";
import { textTools } from "@/data/textTools";
import { imageTools } from "@/data/imageTools";
import { utilityTools } from "@/data/utilityTools";
import { PDF_TOOLS } from "@/data/pdfTools";
import { asResult, defaultOptions, defaultValues, type FormToolSpec, type TextToolSpec } from "@/features/kit/types";

/** Run a text spec on an input with its default options plus overrides. */
export async function runText(slug: string, input: string, over: Record<string, string | number | boolean> = {}, second = "") {
  const spec = SPECS[slug] as TextToolSpec;
  return asResult(await spec.run(input, { ...defaultOptions(spec.options ?? []), ...over }, second));
}

/** Run a form spec with its defaults plus overrides. */
export async function runForm(slug: string, over: Record<string, string | number | boolean> = {}) {
  const spec = SPECS[slug] as FormToolSpec;
  return spec.compute({ ...defaultValues(spec.fields), __seed: 0, __tick: 0, ...over });
}

describe("kit data registry", () => {
  it("every kit developer tool has a spec, and every spec a tool", () => {
    expect(new Set(kitDataDefs.map((d) => d.slug))).toEqual(new Set(Object.keys(SPECS)));
  });

  it("kit tools reach the developer registry (Data filter) with a kit marker", () => {
    for (const d of kitDataDefs) expect(devTools.find((t) => t.slug === d.slug)?.kit, d.slug).toBe("data");
  });

  it("slugs are unique across every registry", () => {
    const all = [...devTools, ...textTools, ...imageTools, ...utilityTools, ...PDF_TOOLS].map((t) => t.slug);
    expect(all.length).toBe(new Set(all).size);
  });

  it("every text spec runs its sample without an error", async () => {
    for (const [slug, spec] of Object.entries(SPECS)) {
      if (spec.kind === "form" || spec.kind === "component") continue;
      const r = await runText(slug, spec.sample ?? "", {}, (spec as TextToolSpec).second?.sample ?? "");
      expect(r.error, `${slug}: ${r.note}`).toBeFalsy();
    }
  });

  it("every form computes its defaults without an error", async () => {
    for (const [slug, spec] of Object.entries(SPECS)) {
      if (spec.kind !== "form") continue;
      const r = await runForm(slug);
      expect(r.error, `${slug}: ${r.note}`).toBeFalsy();
    }
  });

  it("every component spec names an existing component", () => {
    for (const spec of Object.values(SPECS)) if (spec.kind === "component") expect(COMPONENTS[spec.component]).toBeTypeOf("function");
  });
});

describe("csv core", () => {
  it("parses quoted values, line breaks and BOMs, and detects delimiters", () => {
    const p = parseCsv('\uFEFFa;b\n"x;y";"line\nbreak"\n');
    expect(p).toMatchObject({ rows: [["a", "b"], ["x;y", "line\nbreak"]], delimiter: ";", bom: true });
    expect(parseCsv("a\tb\n1\t2").delimiter).toBe("\t");
    expect(parseCsv("a|b\n1|2").delimiter).toBe("|");
    expect(parseCsv('a,b\n"open,2\n3,4').errors[0].message).toMatch(/never closed/);
  });
  it("writes with the right quoting", () => {
    const rows = [["a", "b c", 'say "hi"', "1,5", "42", " pad"]];
    expect(writeCsv(rows)).toBe('a,b c,"say ""hi""","1,5",42," pad"');
    expect(writeCsv(rows, { quote: "all", delimiter: ";" })).toBe('"a";"b c";"say ""hi""";"1,5";"42";" pad"');
    expect(writeCsv([["x", "7"]], { quote: "nonnumeric" })).toBe('"x",7');
    expect(writeCsv([["a"], ["b"]], { eol: "\r\n" })).toBe("a\r\nb");
    expect(alignTable([["id", "name"], ["10", "Ada"]])).toBe("id  name\n10  Ada");
  });
  it("converts delimiters", async () => {
    const r = await runText("csv-delimiter-converter", 'a;b\n"x;y";1,5');
    expect(r.output).toBe('a,b\nx;y,"1,5"');
  });
});

describe("csv to tsv", () => {
  it("converts and flattens", async () => {
    expect((await runText("csv-to-tsv", 'a,b\n"x, y","1\n2"')).output).toBe("a\tb\nx, y\t1 2");
    expect((await runText("csv-to-tsv", 'a,b\n"x\ty",2', { flatten: false })).output).toBe('a\tb\n"x\ty"\t2');
  });
});

describe("tsv to csv", () => {
  it("splits on tabs and quotes correctly", async () => {
    expect(parseTsv('a\tb\n"q"\tx, y\n')).toEqual([["a", "b"], ['"q"', "x, y"]]);
    expect((await runText("tsv-to-csv", 'a\tb\n"q"\tx, y')).output).toBe('a,b\n"""q""","x, y"');
    expect((await runText("tsv-to-csv", '"a\tb"\tc', { quoted: true })).output).toBe('a\tb,c');
  });
});

describe("csv formatter", () => {
  it("trims, drops empty rows and pads", () => {
    const r = formatCsv([["a ", "b"], ["", ""], [" 1"]], { trim: true, dropEmptyRows: true, padRows: true });
    expect(r.rows).toEqual([["a", "b"], ["1", ""]]);
    expect(r.changes).toEqual(["trimmed 2 values", "removed 1 empty row", "filled out 1 short row"]);
  });
  it("formats the sample", async () => {
    const r = await runText("csv-formatter", "a , b\n1,2", { eol: "crlf" });
    expect(r.output).toBe("a,b\r\n1,2");
  });
});

describe("csv validator", () => {
  it("finds the usual problems", () => {
    const r = validateCsv('id,name,,name\n1,a,b,c\n2,b\n\n3,"c,d",e,f,g\r\n');
    expect(r.ok).toBe(false);
    expect(r.problems).toEqual([
      "Column 3 has no name in the header.",
      "Column 4 (“name”) has the same name as column 2.",
      "Row 3 has 2 values; the header has 4.",
      "Row 5 has 5 values; the header has 4.",
    ]);
    expect(r.notes.join(" ")).toMatch(/1 empty row/);
    expect(r.notes.join(" ")).toMatch(/Mixed line endings/);
    expect(validateCsv("a,b\n1,2").ok).toBe(true);
    expect(validateCsv('a,b\n"1,2').problems[0]).toMatch(/never closed/);
  });
});

describe("duplicate rows", () => {
  const rows = [["email", "name"], ["a@x.com", "A"], ["b@x.com", "B"], ["A@X.com ", "A2"], ["b@x.com", "B"]];
  it("resolves columns", () => {
    expect(resolveColumns(["id", "Email"], "email, 1")).toEqual([1, 0]);
    expect(() => resolveColumns(["id"], "mail")).toThrow(/no column called “mail”/);
    expect(() => resolveColumns(["id"], "3")).toThrow(/no column 3/);
  });
  it("finds duplicates by whole row or columns", () => {
    expect(findDuplicateRows(rows).removed).toBe(1);
    const byEmail = findDuplicateRows(rows, { columns: "email", ignoreCase: true });
    expect(byEmail.removed).toBe(2);
    expect(byEmail.unique).toEqual([["email", "name"], ["a@x.com", "A"], ["b@x.com", "B"]]);
    expect(byEmail.groups).toEqual([[2, 4], [3, 5]]);
    expect(byEmail.duplicates).toHaveLength(5);
  });
});

describe("merge columns", () => {
  const rows = [["id", "first", "mid", "last"], ["1", "Ada", "", "Lovelace"]];
  it("merges in place, skipping blanks", () => {
    expect(mergeColumns(rows, "first, mid, last", { name: "name" })).toEqual([["id", "name"], ["1", "Ada Lovelace"]]);
    expect(mergeColumns(rows, "last, first", { sep: ", ", keep: true })).toEqual([["id", "first", "mid", "last", "last_first"], ["1", "Ada", "", "Lovelace", "Lovelace, Ada"]]);
    expect(() => mergeColumns(rows, "first")).toThrow(/at least two/);
  });
});

describe("split column", () => {
  const rows = [["id", "name"], ["1", "Grace Brewster Hopper"], ["2", "Ada"]];
  it("splits with limits and names", () => {
    expect(splitColumn(rows, "name", { max: 2, names: "first, last" })).toEqual([["id", "first", "last"], ["1", "Grace", "Brewster Hopper"], ["2", "Ada", ""]]);
    expect(splitColumn(rows, "2", { keep: true })[0]).toEqual(["id", "name", "name_1", "name_2", "name_3"]);
    expect(splitColumn([["loc"], ["a/b"]], "loc", { sep: "/" })).toEqual([["loc_1", "loc_2"], ["a", "b"]]);
  });
});

describe("csv cleaner", () => {
  it("applies every step and reports it", () => {
    const rows = [["Customer ID", " Full Name ", "Notes", "Total Spent"], ["1", "  Ada   Lovelace ", "", "$1,250.50"], ["", "", "", ""], ["2", "Grace", "", "2,000"], ["2", "Grace", "", "2,000"]];
    const r = cleanCsv(rows, { trim: true, collapse: true, emptyRows: true, emptyCols: true, dedupe: true, numbers: true, snakeHeaders: true, rename: "Total Spent=total" });
    expect(r.rows).toEqual([["customer_id", "full_name", "total"], ["1", "Ada Lovelace", "1250.50"], ["2", "Grace", "2000"]]);
    expect(r.changes).toEqual(["Values tidied: 2", "Numbers with thousands separators simplified: 3", "Empty rows removed: 1", "Empty columns removed: 1", "Duplicate rows removed: 1", "Columns renamed: 1", "Column names changed to snake_case"]);
    expect(cleanCsv([["a"], ["1,5"]], { numbers: true }).rows[1][0]).toBe("1,5");
    expect(() => cleanCsv([["a"]], { rename: "a" })).toThrow(/old=new/);
  });
});

describe("missing values", () => {
  it("counts per column and complete rows", () => {
    const r = missingReport([["a", "b", "c"], ["1", "", "x"], ["2", "N/A", "y"], ["3", "z", ""]]);
    expect(r.cols.map((c) => [c.name, c.missing])).toEqual([["a", 0], ["b", 2], ["c", 1]]);
    expect([r.rows, r.complete, r.rowsWithMissing]).toEqual([3, 0, 3]);
    expect(missingReport([["b"], ["N/A"]], false).cols[0].missing).toBe(0);
  });
});

describe("statistics", () => {
  const ten = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
  it("parses numbers from pasted text", () => {
    expect(parseNumbers("1, 2.5\n-3; $4 5% 1e3 abc")).toEqual({ values: [1, 2.5, -3, 4, 5, 1000], bad: ["abc"] });
  });
  it("matches Excel's quantile methods", () => {
    expect(quantile(ten, 0.25)).toBeCloseTo(3.25);
    expect(quantile(ten, 0.9)).toBeCloseTo(9.1);
    expect(quantile(ten, 0.25, "exclusive")).toBeCloseTo(2.75);
    expect(quantile(ten, 0.9, "exclusive")).toBeCloseTo(9.9);
    expect(quantile(ten, 0.99, "exclusive")).toBeNull();
    expect([quantile(ten, 0.25, "nearest"), quantile(ten, 0.9, "nearest"), quantile(ten, 0, "nearest")]).toEqual([3, 9, 1]);
  });
  it("describes data", () => {
    const d = describeData([2, 4, 4, 4, 5, 5, 7, 9]);
    expect([d.mean, d.median, d.sd]).toEqual([5, 4.5, 2]);
    expect(d.sampleSd).toBeCloseTo(2.13809, 5);
    expect(d.modes).toEqual([4]);
    expect(d.skewness).toBeGreaterThan(0);
    expect(describeData([12, 15, 15, 18, 21, 22, 24, 25, 27, 29, 31, 34, 35, 38, 72]).outliers).toEqual([72]);
    expect(t95(1)).toBe(12.706);
    expect(t95(50)).toBeCloseTo(2.0105, 3);
    expect(t95(10000)).toBeCloseTo(1.96, 2);
    const ci = describeData([10, 12, 14]).ci95;
    expect(ci[0]).toBeCloseTo(12 - 4.303 * (2 / Math.sqrt(3)), 6);
    expect(fmtNum(2.1380899352993947)).toBe("2.1381");
    expect(fmtNum(0.000123456)).toBe("0.0001235");
    expect(fmtNum(5)).toBe("5");
  });
  it("draws a box plot", async () => {
    const r = await runForm("statistics-calculator");
    expect(r.svg).toMatch(/^<svg[\s\S]*<circle[\s\S]*<\/svg>$/);
    expect(r.results?.[0]).toMatchObject({ label: "Mean", value: "27.8667" });
  });
});

describe("standard deviation", () => {
  it("shows sample and population working", async () => {
    const s = await runForm("standard-deviation");
    expect(s.results?.[0]).toMatchObject({ label: "Sample standard deviation (s)", value: "2.1381" });
    expect(s.results?.[4].value).toBe("Sum of squared differences 32 ÷ 7 = 4.5714; √4.5714 = 2.1381");
    expect(s.table?.rows.at(-1)).toEqual(["", "", "Total", "32"]);
    const p = await runForm("standard-deviation", { kind: "population" });
    expect(p.results?.[0].value).toBe("2");
    expect((await runForm("standard-deviation", { data: "5" })).error).toBe(true);
  });
});

describe("percentile calculator", () => {
  it("computes percentiles, ranks and the table", async () => {
    const r = await runForm("percentile-calculator", { data: "1 2 3 4 5 6 7 8 9 10", p: 90, value: "4" });
    expect(r.results?.[0]).toMatchObject({ label: "90th percentile", value: "9.1" });
    expect(r.results?.[1]).toMatchObject({ value: "35%" });
    expect(r.table?.rows[1]).toEqual(["P25 (Q1)", "3.25"]);
    expect((await runForm("percentile-calculator", { data: "1 2 3 4 5 6 7 8 9 10", p: 99, method: "exclusive" })).results?.[0].value).toBe("Not defined for this many values");
  });
});

describe("json schema", () => {
  it("infers types, formats, nesting and required fields", () => {
    const s = jsonToSchema(
      [
        { id: 1, email: "a@x.com", tags: ["x"], at: "2024-01-01T00:00:00Z", items: [{ sku: "a", qty: 1 }, { sku: "b", price: 2.5 }], note: null },
        { id: 2.5, email: "b@x.com", tags: [], at: "2024-01-02T00:00:00Z", items: [] },
      ],
      { samples: true }
    ) as Record<string, any>;
    expect(s.$schema).toBe("https://json-schema.org/draft/2020-12/schema");
    expect(s.properties.id).toEqual({ type: "number" });
    expect(s.properties.email).toEqual({ type: "string", format: "email" });
    expect(s.properties.at.format).toBe("date-time");
    expect(s.properties.tags).toEqual({ type: "array", items: { type: "string" } });
    expect(s.properties.items.items.required).toEqual(["sku"]);
    expect(s.properties.items.items.properties.price).toEqual({ type: "number" });
    expect(s.required).toEqual(["id", "email", "tags", "at", "items"]);
    expect(s.properties.note).toEqual({ type: "null" });
  });
  it("handles mixed types and options", () => {
    expect(mergeSchema({ type: "string" }, { type: "null" })).toEqual({ type: ["null", "string"] });
    expect(mergeSchema({ type: "object", properties: {}, required: [] }, { type: "string" })).toEqual({ anyOf: [{ type: "object", properties: {}, required: [] }, { type: "string" }] });
    const strict = jsonToSchema({ a: 1 }, { draft: "07", title: "T", strict: true }) as Record<string, any>;
    expect(strict).toEqual({ $schema: "http://json-schema.org/draft-07/schema#", title: "T", type: "object", properties: { a: { type: "integer" } }, required: ["a"], additionalProperties: false });
    expect(jsonToSchema([1, "a"]) as Record<string, any>).toMatchObject({ type: "array", items: { type: ["integer", "string"] } });
  });
});

describe("data exploration engines", () => {
  const rows = [
    ["name", "age", "city", "joined", "score"],
    ["Ada", "36", "London", "2024-01-05", "9.5"],
    ["Grace", "", "New York", "2024-02-10", "8"],
    ["Linus", "28", "Portland", "2024-02-11", "7.25"],
    ["Tim", "41", "London", "2024-03-01", "120"],
  ];
  it("detects column types and profiles", () => {
    expect([columnType(["1", "2", ""]), columnType(["1.5", "$1,200"]), columnType(["yes", "No"]), columnType(["2024-01-01", "2024-02-28T10:00"]), columnType(["a@b.co"]), columnType(["https://x.com"]), columnType(["1", "x"]), columnType(["", "NA"])]).toEqual([
      "integer", "number", "boolean", "date", "email", "url", "text", "empty",
    ]);
    const p = profileColumns(rows);
    expect(p[1]).toMatchObject({ name: "age", type: "integer", missing: 1, unique: 3 });
    expect(p[1].numeric).toMatchObject({ min: 28, max: 41, median: 36 });
    expect(p[2].top[0]).toEqual({ value: "London", count: 2 });
    expect(p[2].length).toEqual({ min: 6, max: 8 });
    expect(p[3].type).toBe("date");
  });
  it("sorts and filters", () => {
    const body = rows.slice(1);
    expect(compareCells("10", "9")).toBeGreaterThan(0);
    expect(compareCells("item2", "item10")).toBeLessThan(0);
    expect(queryRows(body, { sortCol: 1, sortDir: 1 }).map((r) => r[0])).toEqual(["Linus", "Ada", "Tim", "Grace"]);
    expect(queryRows(body, { sortCol: 1, sortDir: -1 }).map((r) => r[0])).toEqual(["Tim", "Ada", "Linus", "Grace"]);
    expect(queryRows(body, { search: "london" })).toHaveLength(2);
    expect(queryRows(body, { filters: [{ col: 4, op: "gt", value: "8" }] }).map((r) => r[0])).toEqual(["Ada", "Tim"]);
    expect(queryRows(body, { filters: [{ col: 1, op: "empty", value: "" }] }).map((r) => r[0])).toEqual(["Grace"]);
  });
  it("prepares chart data", () => {
    const bar = chartData(rows, { kind: "bar", x: 2, y: [4], aggregate: "sum" });
    expect(bar.points.map((p) => [p.label, p.values[0]])).toEqual([["London", 129.5], ["New York", 8], ["Portland", 7.25]]);
    expect(chartData(rows, { kind: "bar", x: 2, y: [4], aggregate: "count" }).points[0].values).toEqual([2]);
    const line = chartData(rows, { kind: "line", x: 3, y: [4] });
    expect(line.points.map((p) => p.values[0])).toEqual([9.5, 8, 7.25, 120]);
    expect(line.xLabel).toBe("joined (date)");
    expect(chartData(rows, { kind: "histogram", x: 0, y: [1], bins: 2 }).points.map((p) => p.values[0])).toEqual([1, 2]);
    const many = [["k", "v"], ...Array.from({ length: 25 }, (_, i) => [`k${i}`, String(i)])];
    const b = chartData(many, { kind: "bar", x: 0, y: [1] });
    expect(b.points).toHaveLength(20);
    expect(b.points[19].label).toBe("Other (6)");
    expect(() => chartData(rows, { kind: "scatter", x: 0, y: [1] })).toThrow(/needs numbers or dates/);
    expect(niceTicks(0, 129.5)).toEqual([0, 50, 100, 150]);
    expect(niceTicks(0, 10)).toEqual([0, 2, 4, 6, 8, 10]);
  });
});

describe("json viewer engines", () => {
  const doc = { store: { book: [{ title: "Moby Dick", "first name": "Herman" }], open: true } };
  it("paths, stats and search", () => {
    expect(jsonPathOf(["store", "book", 0, "first name"])).toBe('$.store.book[0]["first name"]');
    expect(jsonStats(doc)).toEqual({ objects: 3, arrays: 1, values: 3, depth: 4 });
    expect(searchJson(doc, "moby")).toEqual(["$.store.book[0].title"]);
    expect(searchJson(doc, "OPEN")).toEqual(["$.store.open"]);
  });
  it("locates parse errors", () => {
    expect(jsonErrorLocation('{\n  "a": 1,\n}', "Unexpected token } in JSON at position 12")).toEqual({ line: 3, column: 1 });
    expect(jsonErrorLocation("x", "Expected ',' or '}' after property value in JSON at line 2 column 5")).toEqual({ line: 2, column: 5 });
    expect(jsonErrorLocation("x", "weird")).toBeNull();
  });
});

describe("json studio conversions", () => {
  it("writes YAML", () => {
    expect(toYaml({ name: "Ada", age: 36, admin: true, note: null, tags: ["x", "yes"], address: { city: "New York" }, empty: [], "odd key": "a: b" })).toBe(
      'name: Ada\nage: 36\nadmin: true\nnote: null\ntags:\n  - x\n  - "yes"\naddress:\n  city: New York\nempty: []\n"odd key": "a: b"'
    );
    expect(toYaml([{ a: 1, b: 2 }, 3])).toBe("- a: 1\n  b: 2\n- 3");
  });
  it("writes CSV from objects", () => {
    expect(jsonToCsvText([{ a: 1, b: { c: 2 } }, { a: "x,y" }])).toBe('a,b\n1,"{""c"":2}"\n"x,y",');
    expect(() => jsonToCsvText([1, 2])).toThrow(/array of objects/);
  });
});
