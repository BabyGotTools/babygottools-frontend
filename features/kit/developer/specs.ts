/** Workspace specs for the kit Developer tools, keyed by slug. Loaded only on Developer tool pages. */
import type { FormResult, TextResult, TextToolSpec, ToolSpec } from "../types";
import { utf8Bytes, bytesToText, formatBytes, parseBytes, SEPARATORS, sepOf, type ByteBase, base32Encode, base32Decode, type Base32Alphabet, textBytesConvert, toCodePoints, fromCodePoints, type CodePointStyle, escapeUnicode, unescapeUnicode, type EscapeFlavor, encodeHtmlEntities, type EntityMode, decodeHtmlEntities, jsonEscape, jsonUnescape, escapeRegexLines, type RegexFlavor, rotate, type RotKind, toMorse, fromMorse, looksLikeMorse, parseJson, flattenJson, unflattenJson, parseFlatInput, sortKeysDeep, INDENTS, indentOf, jsonToTypeScript, queryJsonPath, buildInserts, jsonRows, SQL_DIALECTS, type SqlDialect, parseDelimited, inferCell, type SqlConflict, splitRow, sqlInClause, minifySql, minifyHtml, formatXml, minifyXml, XmlError, xmlReport, compileRegex, extractRegexMatches, type MatchOutput, regexSplit, parseUrlLoose, urlBreakdown, cleanUrl, stripUtm, buildUtmUrl, buildQueryString, parseQueryString, parseGitHubUrl, gitHubLinks, parseUserAgent, uaRows, mimeLookup, parseIPv4Cidr, subnetInfo, ipv4ToString, ipv4Scope, bin32, splitCidr, rangeToCidrs, parseIPv4, anyToIPv4, ipv4Forms, ipv6Info, REQUEST_FIELDS, generatorResult, toCurl, toFetch, toAxios, toHttpie, parseCurl, toPython, toGo, toPhp, COMMIT_TYPES, buildCommit, gitCommitCommand, gitBranchName, parseSemver, formatSemver, compareSemver, bumpSemver, satisfiesRange, type BumpKind, TS_ZONES, parseAnyTime, timestampFormats, parseColumns, mockRows, toCsvText, seedFrom, fakeTypeList, mockFromTemplate, MOCK_DATASETS, mockDataset, type MockFormat } from "./engines";

/** Shared: a plain "please enter…" result for missing or invalid input. */
const need = (what: string): FormResult => ({ note: `Enter ${what} to see the result.` });

/** Shared: turn a thrown engine error into a readable error result for text tools. */
const fail = (e: unknown): TextResult => ({ output: "", error: true, note: e instanceof Error ? e.message : String(e) });

/** Shared by Text ⇄ Binary / Octal / ASCII codes: one direction toggle, one separator choice. */
const bytesSpec = (base: ByteBase, name: string, sample: string, example: string): TextToolSpec => ({
  kind: "text",
  sample,
  inputLabel: "Input",
  outputLabel: "Output",
  mono: true,
  placeholder: `Text, or ${name} such as ${example}`,
  options: [
    { id: "mode", label: "Direction", type: "select", options: [{ value: "encode", label: `Text to ${name}` }, { value: "decode", label: `${name[0].toUpperCase()}${name.slice(1)} to text` }], default: "encode" },
    {
      id: "sep",
      label: "Between bytes",
      type: "select",
      options: SEPARATORS.filter((s) => base === 2 || s.value !== "none").map(({ value, label }) => ({ value, label })),
      default: "space",
    },
  ],
  run: (input, o) => {
    try {
      const r = textBytesConvert(input, o.mode === "decode", base, sepOf(o.sep));
      const nonAscii = base === 10 && o.mode !== "decode" && /[^\x00-\x7f]/.test(input);
      return {
        output: r.output,
        stats: [{ label: "Bytes", value: r.bytes }],
        note: nonAscii ? "Characters outside ASCII are shown as their UTF-8 bytes (values above 127)." : undefined,
      };
    } catch (e) {
      return fail(e);
    }
  },
});

export const SPECS: Record<string, ToolSpec> = {
  "hex-encoder": {
    kind: "text",
    sample: "Hello, world! 👋",
    inputLabel: "Text",
    outputLabel: "Hex",
    mono: true,
    options: [
      { id: "sep", label: "Between bytes", type: "select", options: SEPARATORS.map(({ value, label }) => ({ value, label })), default: "space" },
      { id: "prefix", label: "Prefix", type: "select", options: [{ value: "none", label: "None" }, { value: "0x", label: "0x" }, { value: "\\x", label: "\\x" }, { value: "%", label: "% (URL)" }], default: "none" },
      { id: "upper", label: "Uppercase", type: "toggle", default: false },
    ],
    run: (input, o) => {
      const bytes = utf8Bytes(input);
      return {
        output: formatBytes(bytes, 16, { sep: sepOf(o.sep), prefix: String(o.prefix), upper: Boolean(o.upper) }),
        stats: [
          { label: "Characters", value: Array.from(input).length },
          { label: "Bytes", value: bytes.length },
        ],
      };
    },
  },
  "hex-decoder": {
    kind: "text",
    sample: "48 65 6c 6c 6f 2c 20 77 6f 72 6c 64 21 20 f0 9f 91 8b",
    inputLabel: "Hex",
    outputLabel: "Text",
    placeholder: "48 65 6c 6c 6f, 0x48 0x65, \\x48\\x65 or 48656c6c6f",
    run: (input) => {
      try {
        const bytes = parseBytes(input, 16);
        return { output: bytesToText(bytes), stats: [{ label: "Bytes", value: bytes.length }] };
      } catch (e) {
        return fail(e);
      }
    },
  },
  "base32-encoder": {
    kind: "text",
    sample: "Hello, world!",
    inputLabel: "Input",
    outputLabel: "Output",
    mono: true,
    options: [
      { id: "mode", label: "Direction", type: "select", options: [{ value: "encode", label: "Text to Base32" }, { value: "decode", label: "Base32 to text" }], default: "encode" },
      { id: "alphabet", label: "Alphabet", type: "select", options: [{ value: "standard", label: "Standard (A–Z, 2–7)" }, { value: "hex", label: "Base32hex (0–9, A–V)" }], default: "standard" },
      { id: "pad", label: "Add = padding", type: "toggle", default: true },
    ],
    run: (input, o) => {
      const a = String(o.alphabet) as Base32Alphabet;
      try {
        if (o.mode === "decode") {
          const bytes = base32Decode(input, a);
          return { output: bytesToText(bytes), stats: [{ label: "Bytes", value: bytes.length }] };
        }
        const bytes = utf8Bytes(input);
        const out = base32Encode(bytes, a, Boolean(o.pad));
        return { output: out, stats: [{ label: "Bytes in", value: bytes.length }, { label: "Characters out", value: out.length }] };
      } catch (e) {
        return fail(e);
      }
    },
  },
  "binary-converter": bytesSpec(2, "binary", "Hi!", "01001000 01101001 00100001"),
  "octal-converter": bytesSpec(8, "octal", "Hi!", "110 151 041"),
  "ascii-converter": bytesSpec(10, "ASCII codes", "Hello!", "72 101 108 108 111 33"),
  "code-point-converter": {
    kind: "text",
    sample: "Hi 👋 é",
    inputLabel: "Input",
    outputLabel: "Output",
    mono: true,
    options: [
      { id: "mode", label: "Direction", type: "select", options: [{ value: "encode", label: "Text to code points" }, { value: "decode", label: "Code points to text" }], default: "encode" },
      {
        id: "style",
        label: "Notation",
        type: "select",
        options: [
          { value: "u", label: "U+0041" },
          { value: "hex", label: "0x41" },
          { value: "dec", label: "Decimal 65" },
          { value: "html", label: "HTML &#x41;" },
          { value: "css", label: "CSS \\41" },
          { value: "js", label: "JavaScript \\u0041" },
        ],
        default: "u",
      },
    ],
    run: (input, o) => {
      try {
        if (o.mode === "decode") {
          const out = fromCodePoints(input);
          return { output: out, stats: [{ label: "Characters", value: Array.from(out).length }] };
        }
        return { output: toCodePoints(input, String(o.style) as CodePointStyle), stats: [{ label: "Characters", value: Array.from(input).length }] };
      } catch (e) {
        return fail(e);
      }
    },
  },
  "unicode-converter": {
    kind: "text",
    sample: "Café ☕ costs €3 👋",
    inputLabel: "Input",
    outputLabel: "Output",
    mono: true,
    options: [
      { id: "mode", label: "Direction", type: "select", options: [{ value: "encode", label: "Escape" }, { value: "decode", label: "Unescape" }], default: "encode" },
      {
        id: "flavor",
        label: "Syntax",
        type: "select",
        options: [
          { value: "js", label: "JavaScript, JSON, Java (\\u00e9)" },
          { value: "es6", label: "Modern JavaScript (\\u{e9})" },
          { value: "python", label: "Python (\\xe9, \\U0001f44b)" },
          { value: "css", label: "CSS (\\0000e9)" },
          { value: "html", label: "HTML (&#xe9;)" },
        ],
        default: "js",
      },
      { id: "all", label: "Escape plain ASCII too", type: "toggle", default: false },
    ],
    run: (input, o) => {
      if (o.mode === "decode") {
        const r = unescapeUnicode(input, o.flavor === "css");
        return { output: r.output, stats: [{ label: "Escapes read", value: r.count }], note: input && !r.count ? "No escape sequences found in this text." : undefined };
      }
      const r = escapeUnicode(input, String(o.flavor) as EscapeFlavor, Boolean(o.all));
      return { output: r.output, stats: [{ label: "Characters escaped", value: r.count }] };
    },
  },
  "html-entities": {
    kind: "text",
    sample: `<p class="note">Fish & chips: £4.50 — “café” price</p>`,
    inputLabel: "Text",
    outputLabel: "Escaped HTML",
    mono: true,
    options: [
      {
        id: "mode",
        label: "Escape",
        type: "select",
        options: [
          { value: "basic", label: "Only & < > \" '" },
          { value: "named", label: "Also non-ASCII, by name where possible" },
          { value: "numeric", label: "Also non-ASCII, as numbers" },
        ],
        default: "basic",
      },
      { id: "hex", label: "Numbers in hex (&#xE9;)", type: "toggle", default: true },
    ],
    run: (input, o) => {
      const r = encodeHtmlEntities(input, String(o.mode) as EntityMode, Boolean(o.hex));
      return { output: r.output, stats: [{ label: "Characters escaped", value: r.count }] };
    },
  },
  "html-decode": {
    kind: "text",
    sample: "Fish &amp; chips: &pound;4.50 &mdash; &ldquo;caf&eacute;&rdquo; &#x1F41F; &#150; &lt;b&gt;",
    inputLabel: "HTML with entities",
    outputLabel: "Text",
    run: (input) => {
      const r = decodeHtmlEntities(input);
      return {
        output: r.output,
        stats: [{ label: "Entities decoded", value: r.count }],
        note: r.unknown.length ? `Left as written (not an HTML entity name): ${r.unknown.slice(0, 6).join(" ")}${r.unknown.length > 6 ? " …" : ""}` : undefined,
      };
    },
  },
  "json-escape": {
    kind: "text",
    sample: 'She said "hi"\nPath: C:\\Users\\me\tTab · café',
    inputLabel: "Text",
    outputLabel: "JSON string",
    mono: true,
    options: [
      { id: "quotes", label: "Wrap in quotes", type: "toggle", default: true },
      { id: "ascii", label: "Escape non-ASCII as \\u", type: "toggle", default: false },
    ],
    run: (input, o) => ({ output: jsonEscape(input, { quotes: Boolean(o.quotes), ascii: Boolean(o.ascii) }) }),
  },
  "json-unescape": {
    kind: "text",
    sample: '"She said \\"hi\\"\\nPath: C:\\\\Users\\\\me\\tTab \\u00b7 caf\\u00e9"',
    inputLabel: "JSON string",
    outputLabel: "Text",
    run: (input) => {
      try {
        return { output: jsonUnescape(input) };
      } catch (e) {
        return fail(e);
      }
    },
  },
  "regex-escape": {
    kind: "text",
    sample: "price: $9.99 (incl. tax)?\nfile[1].txt\nC:\\temp\\*.log",
    inputLabel: "Text to match",
    outputLabel: "Pattern",
    mono: true,
    options: [
      { id: "join", label: "Lines", type: "select", options: [{ value: "whole", label: "Whole text is one pattern" }, { value: "lines", label: "One pattern per line" }, { value: "any", label: "Match any of the lines" }], default: "whole" },
      { id: "flavor", label: "Syntax", type: "select", options: [{ value: "standard", label: "JavaScript, Python, Java, PHP, Go, .NET" }, { value: "bre", label: "grep / sed basic" }], default: "standard" },
      { id: "slash", label: "Escape / for /regex/ literals", type: "toggle", default: false },
    ],
    run: (input, o) => ({ output: escapeRegexLines(input, String(o.flavor) as RegexFlavor, Boolean(o.slash), String(o.join) as "whole" | "lines" | "any") }),
  },
  rot13: {
    kind: "text",
    sample: "Why did the chicken cross the road? Gb trg gb gur bgure fvqr!",
    inputLabel: "Text",
    outputLabel: "Result",
    options: [
      {
        id: "kind",
        label: "Cipher",
        type: "select",
        options: [
          { value: "rot13", label: "ROT13 (letters)" },
          { value: "rot5", label: "ROT5 (digits)" },
          { value: "rot18", label: "ROT18 (letters and digits)" },
          { value: "rot47", label: "ROT47 (all printable ASCII)" },
          { value: "caesar", label: "Caesar shift (choose below)" },
        ],
        default: "rot13",
      },
      { id: "shift", label: "Caesar shift", type: "number", default: 3, min: -25, max: 25 },
    ],
    run: (input, o) => {
      const kind = String(o.kind) as RotKind;
      const out = rotate(input, kind, Math.trunc(Number(o.shift) || 0));
      return {
        output: out,
        note: kind === "caesar" ? `To decode, shift by ${-Math.trunc(Number(o.shift) || 0)}.` : "Run the result through again to get the original back.",
      };
    },
  },
  "morse-code": {
    kind: "text",
    sample: "SOS, help is on the way!",
    inputLabel: "Text or Morse",
    outputLabel: "Result",
    mono: true,
    placeholder: "Type text, or paste Morse like ... --- ...",
    options: [{ id: "mode", label: "Direction", type: "select", options: [{ value: "auto", label: "Detect automatically" }, { value: "encode", label: "Text to Morse" }, { value: "decode", label: "Morse to text" }], default: "auto" }],
    run: (input, o) => {
      const decode = o.mode === "decode" || (o.mode === "auto" && looksLikeMorse(input));
      if (decode) {
        const r = fromMorse(input);
        return { output: r.output, note: r.unknown.length ? `Not a Morse character, shown as ?: ${r.unknown.slice(0, 6).join("  ")}` : undefined };
      }
      const r = toMorse(input);
      return { output: r.output, note: r.skipped.length ? `No Morse code for: ${r.skipped.join(" ")} (left out)` : undefined };
    },
  },
  "json-flatten": {
    kind: "text",
    sample: JSON.stringify({ user: { name: "Ada", address: { city: "London", zip: "N1" } }, roles: ["admin", "dev"], settings: {} }, null, 2),
    inputLabel: "Nested JSON",
    outputLabel: "Flat JSON",
    mono: true,
    downloadName: "flat.json",
    options: [
      { id: "sep", label: "Separator", type: "text", default: ".", placeholder: "." },
      { id: "arrays", label: "Array items", type: "select", options: [{ value: "index", label: "As keys (roles.0)" }, { value: "brackets", label: "In brackets (roles[0])" }], default: "index" },
      { id: "format", label: "Output", type: "select", options: [{ value: "json", label: "JSON object" }, { value: "lines", label: "key = value lines" }], default: "json" },
    ],
    run: (input, o) => {
      try {
        const flat = flattenJson(parseJson(input), String(o.sep ?? ".") || ".", o.arrays === "brackets");
        const keys = Object.keys(flat);
        const output = o.format === "lines" ? keys.map((k) => `${k} = ${JSON.stringify(flat[k])}`).join("\n") : JSON.stringify(flat, null, 2);
        return { output, stats: [{ label: "Keys", value: keys.length }] };
      } catch (e) {
        return fail(e);
      }
    },
  },
  "json-unflatten": {
    kind: "text",
    sample: JSON.stringify({ "user.name": "Ada", "user.address.city": "London", "roles.0": "admin", "roles.1": "dev" }, null, 2),
    inputLabel: "Flat JSON or key = value lines",
    outputLabel: "Nested JSON",
    mono: true,
    downloadName: "nested.json",
    options: [
      { id: "sep", label: "Separator", type: "text", default: ".", placeholder: "." },
      { id: "arrays", label: "Number keys make arrays", type: "toggle", default: true },
    ],
    run: (input, o) => {
      try {
        const flat = parseFlatInput(input);
        return { output: JSON.stringify(unflattenJson(flat, String(o.sep ?? ".") || ".", Boolean(o.arrays)), null, 2), stats: [{ label: "Keys read", value: Object.keys(flat).length }] };
      } catch (e) {
        return fail(e);
      }
    },
  },
  "json-sort-keys": {
    kind: "text",
    sample: JSON.stringify({ zebra: 1, apple: { delta: true, beta: [3, 1, 2], alpha: null }, item10: "b", item2: "a" }, null, 2),
    inputLabel: "JSON",
    outputLabel: "Sorted JSON",
    mono: true,
    downloadName: "sorted.json",
    options: [
      { id: "order", label: "Order", type: "select", options: [{ value: "asc", label: "A to Z" }, { value: "desc", label: "Z to A" }], default: "asc" },
      { id: "natural", label: "Natural number order (item2 before item10)", type: "toggle", default: true },
      { id: "arrays", label: "Also sort lists of plain values", type: "toggle", default: false },
      { id: "indent", label: "Indent", type: "select", options: INDENTS, default: "2" },
    ],
    run: (input, o) => {
      try {
        const sorted = sortKeysDeep(parseJson(input), { desc: o.order === "desc", natural: Boolean(o.natural), arrays: Boolean(o.arrays) });
        return { output: JSON.stringify(sorted, null, indentOf(o.indent)) };
      } catch (e) {
        return fail(e);
      }
    },
  },
  "json-to-typescript": {
    kind: "text",
    sample: JSON.stringify(
      { id: 42, name: "Ada", email: "ada@example.com", tags: ["admin", "beta"], address: { city: "London", zip: null }, orders: [{ id: "A1", total: 19.5, paid: true }, { id: "A2", total: 7 }] },
      null,
      2
    ),
    inputLabel: "JSON sample",
    outputLabel: "TypeScript",
    mono: true,
    downloadName: "types.ts",
    options: [
      { id: "root", label: "Root name", type: "text", default: "Root", placeholder: "Root" },
      { id: "style", label: "Declare as", type: "select", options: [{ value: "interface", label: "interface" }, { value: "type", label: "type" }], default: "interface" },
      { id: "exported", label: "export", type: "toggle", default: true },
    ],
    run: (input, o) => {
      try {
        return { output: jsonToTypeScript(parseJson(input), { root: String(o.root || "Root"), style: o.style === "type" ? "type" : "interface", exported: Boolean(o.exported) }) };
      } catch (e) {
        return fail(e);
      }
    },
  },
  "json-path": {
    kind: "text",
    sample: JSON.stringify(
      {
        store: {
          book: [
            { category: "reference", author: "Nigel Rees", title: "Sayings of the Century", price: 8.95 },
            { category: "fiction", author: "Evelyn Waugh", title: "Sword of Honour", price: 12.99 },
            { category: "fiction", author: "Herman Melville", title: "Moby Dick", isbn: "0-553-21311-3", price: 8.99 },
            { category: "fiction", author: "J. R. R. Tolkien", title: "The Lord of the Rings", isbn: "0-395-19395-8", price: 22.99 },
          ],
          bicycle: { color: "red", price: 399 },
        },
      },
      null,
      2
    ),
    inputLabel: "JSON",
    outputLabel: "Matches",
    mono: true,
    options: [
      { id: "query", label: "Path", type: "text", default: "$.store.book[?(@.price < 10)].title", placeholder: "$.store.book[*].author" },
      { id: "show", label: "Show", type: "select", options: [{ value: "values", label: "Values as JSON" }, { value: "both", label: "Path and value" }, { value: "paths", label: "Paths only" }], default: "values" },
    ],
    run: (input, o) => {
      try {
        const m = queryJsonPath(parseJson(input), String(o.query ?? ""));
        const stats = [{ label: "Matches", value: m.length }];
        const note = m.length ? undefined : "Nothing matches this path.";
        if (o.show === "paths") return { output: m.map((x) => x.path).join("\n"), stats, note };
        if (o.show === "both") return { output: m.map((x) => `${x.path}\t${JSON.stringify(x.value)}`).join("\n"), stats, note, items: m.map((x) => ({ label: x.path, value: JSON.stringify(x.value, null, 2) })) };
        return { output: JSON.stringify(m.map((x) => x.value), null, 2), stats, note };
      } catch (e) {
        return fail(e);
      }
    },
  },
  "json-to-sql": {
    kind: "text",
    sample: JSON.stringify(
      [
        { id: 1, name: "Ada Lovelace", email: "ada@example.com", active: true, joined: "2024-03-01", meta: { plan: "pro" } },
        { id: 2, name: "Charles O'Brien", email: null, active: false, joined: "2024-05-17" },
      ],
      null,
      2
    ),
    inputLabel: "JSON array of objects",
    outputLabel: "SQL",
    mono: true,
    downloadName: "insert.sql",
    options: [
      { id: "table", label: "Table", type: "text", default: "users", placeholder: "users" },
      { id: "dialect", label: "Database", type: "select", options: SQL_DIALECTS, default: "postgres" },
      { id: "batch", label: "Rows per INSERT", type: "number", default: 100, min: 1, max: 5000 },
      { id: "create", label: "Add CREATE TABLE", type: "toggle", default: false },
    ],
    run: (input, o) => {
      try {
        const { columns, rows } = jsonRows(parseJson(input));
        const r = buildInserts(columns, rows, { table: String(o.table ?? ""), dialect: String(o.dialect) as SqlDialect, batch: Number(o.batch), create: Boolean(o.create) });
        return { output: r.sql, stats: [{ label: "Rows", value: rows.length }, { label: "Columns", value: columns.length }, { label: "Statements", value: r.statements }] };
      } catch (e) {
        return fail(e);
      }
    },
  },
  "csv-to-sql": {
    kind: "text",
    sample: "id,name,email,signup_date,score\n1,Ada Lovelace,ada@example.com,2024-03-01,98.5\n2,Charles O'Brien,,2024-05-17,77\n3,Grace Hopper,grace@example.com,2024-06-30,100",
    inputLabel: "CSV",
    outputLabel: "SQL",
    mono: true,
    downloadName: "insert.sql",
    options: [
      { id: "table", label: "Table", type: "text", default: "people", placeholder: "people" },
      { id: "dialect", label: "Database", type: "select", options: SQL_DIALECTS, default: "postgres" },
      { id: "header", label: "First row is column names", type: "toggle", default: true },
      { id: "types", label: "Detect numbers, true/false and empty cells", type: "toggle", default: true },
      { id: "create", label: "Add CREATE TABLE", type: "toggle", default: true },
      { id: "batch", label: "Rows per INSERT", type: "number", default: 100, min: 1, max: 5000 },
    ],
    run: (input, o) => {
      try {
        const { columns, rows } = parseDelimited(input, Boolean(o.header));
        const typed = rows.map((r) => r.map((c) => (o.types ? inferCell(c) : c)));
        const r = buildInserts(columns, typed, { table: String(o.table ?? ""), dialect: String(o.dialect) as SqlDialect, batch: Number(o.batch), create: Boolean(o.create) });
        return { output: r.sql, stats: [{ label: "Rows", value: rows.length }, { label: "Columns", value: columns.length }] };
      } catch (e) {
        return fail(e);
      }
    },
  },
  "sql-insert-generator": {
    kind: "form",
    fields: [
      { id: "table", label: "Table", type: "text", default: "customers", placeholder: "customers" },
      { id: "columns", label: "Columns", type: "text", default: "id, name, email, active", placeholder: "id, name, email", hint: "Separated by commas" },
      {
        id: "rows",
        label: "Rows",
        type: "textarea",
        rows: 6,
        default: "1, Ada Lovelace, ada@example.com, true\n2, Grace Hopper, grace@example.com, true\n3, \"Lin, Alan\", , false",
        hint: "One row per line, values separated by commas or tabs. Paste straight from a spreadsheet.",
      },
      { id: "dialect", label: "Database", type: "select", options: SQL_DIALECTS, default: "postgres" },
      { id: "batch", label: "Rows per INSERT", type: "number", default: 500, min: 1, max: 5000 },
      { id: "conflict", label: "If the row already exists", type: "select", options: [{ value: "none", label: "Fail (plain INSERT)" }, { value: "ignore", label: "Skip it" }, { value: "update", label: "Update it (upsert)" }], default: "none" },
      { id: "key", label: "Key column", type: "text", default: "id", placeholder: "id", hint: "Used to match existing rows" },
      { id: "transaction", label: "Wrap in a transaction", type: "toggle", default: true },
      { id: "types", label: "Detect numbers, true/false and empty cells", type: "toggle", default: true },
    ],
    compute: (v) => {
      const columns = String(v.columns).split(",").map((c) => c.trim()).filter(Boolean);
      if (!columns.length) return need("the column names");
      if (!String(v.rows).trim()) return need("at least one row");
      const parsed = String(v.rows).split(/\r?\n/).filter((l) => l.trim()).map(splitRow);
      const tooWide = parsed.findIndex((r) => r.slice(columns.length).some((c) => c.trim() !== ""));
      if (tooWide >= 0) return { note: `Row ${tooWide + 1} has more values than there are columns (${columns.length}).`, error: true };
      const rows = parsed.map((r) => columns.map((_, i) => (v.types ? inferCell(r[i] ?? "") : (r[i] ?? "").trim())));
      const conflict = String(v.conflict) as SqlConflict;
      const r = buildInserts(columns, rows, {
        table: String(v.table),
        dialect: String(v.dialect) as SqlDialect,
        batch: Number(v.batch),
        conflict,
        key: conflict === "none" ? undefined : String(v.key),
        transaction: Boolean(v.transaction),
      });
      return {
        results: [
          { label: "Rows", value: String(rows.length) },
          { label: "Statements", value: String(r.statements) },
        ],
        code: { label: "SQL", text: r.sql },
        note: r.note,
        download: { filename: `${String(v.table).trim() || "insert"}.sql`, content: r.sql, mime: "application/sql" },
      };
    },
  },
  "sql-in-clause": {
    kind: "text",
    sample: "ada@example.com\ngrace@example.com\nlin@example.com\nada@example.com",
    inputLabel: "Values (one per line, or separated by commas)",
    outputLabel: "SQL",
    mono: true,
    options: [
      { id: "column", label: "Column", type: "text", default: "email", placeholder: "email" },
      { id: "quote", label: "Quotes", type: "select", options: [{ value: "auto", label: "Auto (none for numbers)" }, { value: "always", label: "Always" }, { value: "never", label: "Never" }], default: "auto" },
      { id: "unique", label: "Remove duplicates", type: "toggle", default: true },
      { id: "multiline", label: "One value per line", type: "toggle", default: false },
      { id: "chunk", label: "Max values per IN (0 = no limit)", type: "number", default: 0, min: 0, max: 100000 },
    ],
    run: (input, o) => {
      const r = sqlInClause(input, { column: String(o.column ?? ""), quote: String(o.quote) as "auto", unique: Boolean(o.unique), multiline: Boolean(o.multiline), chunk: Number(o.chunk) || 0 });
      return { output: r.sql, stats: [{ label: "Values", value: r.count }, { label: "Duplicates removed", value: r.removed }] };
    },
  },
  "sql-minifier": {
    kind: "text",
    sample: "-- Active customers and their order totals\nSELECT  c.id,\n        c.name,\n        SUM(o.total) AS total   /* gross */\nFROM    customers c\n  JOIN  orders o ON o.customer_id = c.id\nWHERE   c.status = 'active  -- not a comment'\nGROUP BY c.id, c.name\nORDER BY total DESC;",
    inputLabel: "SQL",
    outputLabel: "Minified SQL",
    mono: true,
    options: [{ id: "comments", label: "Keep comments", type: "toggle", default: false }],
    run: (input, o) => {
      const out = minifySql(input, Boolean(o.comments));
      return { output: out, stats: [{ label: "Characters before", value: input.length }, { label: "After", value: out.length }] };
    },
  },
  "html-minifier": {
    kind: "text",
    sample:
      '<!DOCTYPE html>\n<html lang="en">\n  <head>\n    <!-- Page setup -->\n    <meta charset="utf-8">\n    <link rel="stylesheet"   type="text/css" href="site.css">\n  </head>\n  <body>\n    <p>Hello,   <b>world</b>!</p>\n    <input type="checkbox" checked="checked">\n    <pre>  keep\n    this  </pre>\n    <script type="text/javascript">\n      console.log("hi");\n    </script>\n  </body>\n</html>',
    inputLabel: "HTML",
    outputLabel: "Minified HTML",
    mono: true,
    downloadName: "index.min.html",
    options: [
      { id: "comments", label: "Remove comments", type: "toggle", default: true },
      { id: "whitespace", label: "Collapse whitespace", type: "toggle", default: true },
      { id: "attributes", label: "Tidy attributes", type: "toggle", default: true },
    ],
    run: (input, o) => {
      const out = minifyHtml(input, { comments: Boolean(o.comments), whitespace: Boolean(o.whitespace), attributes: Boolean(o.attributes) });
      const saved = input.length ? Math.round((1 - out.length / input.length) * 100) : 0;
      return { output: out, stats: [{ label: "Characters before", value: input.length }, { label: "After", value: out.length }, { label: "Saved", value: `${saved}%` }] };
    },
  },
  "xml-formatter": {
    kind: "text",
    sample: '<?xml version="1.0" encoding="UTF-8"?><catalog><!-- New titles --><book id="bk101" lang="en"><author>Gambardella, Matthew</author><title>XML Developer\'s Guide</title><price currency="USD">44.95</price><tags><tag>xml</tag><tag>reference</tag></tags><notes/></book></catalog>',
    inputLabel: "XML",
    outputLabel: "Result",
    mono: true,
    downloadName: "formatted.xml",
    options: [
      { id: "mode", label: "Action", type: "select", options: [{ value: "format", label: "Pretty-print" }, { value: "minify", label: "Minify" }], default: "format" },
      { id: "indent", label: "Indent", type: "select", options: INDENTS.filter((x) => x.value !== "0"), default: "2" },
      { id: "comments", label: "Keep comments when minifying", type: "toggle", default: false },
    ],
    run: (input, o) => {
      try {
        const out = o.mode === "minify" ? minifyXml(input, Boolean(o.comments)) : formatXml(input, indentOf(o.indent));
        return { output: out, stats: [{ label: "Characters", value: out.length }] };
      } catch (e) {
        return { output: "", error: true, note: e instanceof XmlError || e instanceof Error ? e.message : String(e) };
      }
    },
  },
  "xml-validator": {
    kind: "text",
    sample: '<?xml version="1.0" encoding="UTF-8"?>\n<note>\n  <to>Tove</to>\n  <from>Jani</from>\n  <heading>Reminder</heading>\n  <body>Don\'t forget me this weekend!</body>\n</note>',
    inputLabel: "XML",
    outputLabel: "Report",
    mono: true,
    run: (input) => {
      const r = xmlReport(input);
      if (r.ok) return { output: r.text, note: "Well-formed: every tag is closed and nested correctly.", stats: [{ label: "Elements", value: r.summary!.elements }, { label: "Depth", value: r.summary!.depth }] };
      return { output: r.text, error: true, note: r.message };
    },
  },
  "regex-match-extractor": {
    kind: "text",
    sample: "Order #1042 shipped to Ada, total $19.50\nOrder #1043 pending, total $7.25\nRefund for order #1042, total $19.50",
    inputLabel: "Text to search",
    outputLabel: "Matches",
    mono: true,
    options: [
      { id: "pattern", label: "Pattern", type: "text", default: "#(\\d+).*?total \\$(?<amount>[\\d.]+)", placeholder: "\\d+ or /\\w+@\\w+/i" },
      { id: "output", label: "Show", type: "select", options: [{ value: "match", label: "Whole match" }, { value: "group", label: "One group" }, { value: "groups", label: "All groups (tab-separated)" }, { value: "named", label: "Named groups as JSON" }], default: "groups" },
      { id: "group", label: "Group number", type: "number", default: 1, min: 1, max: 99 },
      { id: "i", label: "Ignore case", type: "toggle", default: true },
      { id: "m", label: "^ and $ match each line", type: "toggle", default: false },
      { id: "unique", label: "Remove duplicates", type: "toggle", default: false },
    ],
    run: (input, o) => {
      try {
        const re = compileRegex(String(o.pattern ?? ""), `${o.i ? "i" : ""}${o.m ? "m" : ""}`);
        const r = extractRegexMatches(input, re, String(o.output) as MatchOutput, Number(o.group) || 1, Boolean(o.unique));
        return {
          output: r.values.join("\n"),
          stats: [{ label: "Matches", value: r.total }, { label: "Shown", value: r.values.length }],
          note: r.truncated ? "Stopped after 10,000 matches." : r.total ? undefined : "No matches.",
        };
      } catch (e) {
        return fail(e);
      }
    },
  },
  "regex-splitter": {
    kind: "text",
    sample: "apples, oranges;bananas |  kiwis\n\npears",
    inputLabel: "Text",
    outputLabel: "Parts, one per line",
    mono: true,
    options: [
      { id: "pattern", label: "Split on", type: "text", default: "[,;|\\n]", placeholder: ",\\s* or \\s+" },
      { id: "trim", label: "Trim each part", type: "toggle", default: true },
      { id: "empty", label: "Drop empty parts", type: "toggle", default: true },
      { id: "groups", label: "Keep text matched by ( ) groups", type: "toggle", default: false },
      { id: "i", label: "Ignore case", type: "toggle", default: false },
    ],
    run: (input, o) => {
      try {
        const parts = regexSplit(input, compileRegex(String(o.pattern ?? ""), o.i ? "i" : ""), { trim: Boolean(o.trim), removeEmpty: Boolean(o.empty), keepGroups: Boolean(o.groups) });
        return { output: parts.join("\n"), stats: [{ label: "Parts", value: parts.length }] };
      } catch (e) {
        return fail(e);
      }
    },
  },
  "regex-library": { kind: "component", component: "RegexLibrary" },
  "url-parser": {
    kind: "text",
    sample: "https://user:pa%24s@shop.example.com:8443/en/products/blue%20mug?color=blue&size=L&tags=gift+idea#reviews",
    inputLabel: "URL",
    outputLabel: "Parts",
    mono: true,
    run: (input) => {
      try {
        const { url, assumed } = parseUrlLoose(input);
        const rows = urlBreakdown(url);
        const notes = [assumed ? "No scheme was given, so https:// is assumed." : "", url.hostname.includes("xn--") ? "The host is shown in its punycode (xn--) form, as browsers send it." : ""].filter(Boolean);
        return { output: rows.map((r) => `${r.label}: ${r.value}`).join("\n"), items: rows, note: notes.join(" ") || undefined };
      } catch (e) {
        return fail(e);
      }
    },
  },
  "url-cleaner": {
    kind: "text",
    sample:
      "https://shop.example.com/shoes?color=red&utm_source=newsletter&utm_medium=email&fbclid=IwAR0abc&gclid=Cj0KCQ\nhttps://www.youtube.com/watch?v=dQw4w9WgXcQ&si=AbC123xyz&feature=shared\nhttps://www.google.com/url?q=https://example.org/article%3Fid%3D7%26utm_campaign%3Dspring&sa=D\nhttps://www.amazon.com/Coffee-Grinder-Stainless/dp/B07XYZ1234/ref=sr_1_3?crid=2X&keywords=grinder&qid=1700000000",
    inputLabel: "Links, one per line",
    outputLabel: "Clean links",
    mono: true,
    options: [{ id: "referral", label: "Also remove referral tags (ref, source, via)", type: "toggle", default: false }],
    run: (input, o) => {
      let removed = 0;
      let changed = 0;
      const bad: number[] = [];
      const out = input.split(/\r?\n/).map((line, i) => {
        if (!line.trim()) return line;
        try {
          const r = cleanUrl(line, { referral: Boolean(o.referral) });
          removed += r.removed.length;
          if (r.removed.length || r.unwrapped) changed++;
          return r.url;
        } catch {
          bad.push(i + 1);
          return line;
        }
      });
      return {
        output: out.join("\n"),
        stats: [{ label: "Links cleaned", value: changed }, { label: "Parameters removed", value: removed }],
        note: bad.length ? `Line ${bad.slice(0, 5).join(", ")}${bad.length > 5 ? "…" : ""} isn't a link and was left as it is.` : undefined,
      };
    },
  },
  "utm-cleaner": {
    kind: "text",
    sample:
      "Hi team, the new pricing page is live: https://example.com/pricing?plan=pro&utm_source=newsletter&utm_medium=email&utm_campaign=spring.\nDocs (https://docs.example.com/start?utm_source=twitter#install) are updated too.",
    inputLabel: "Text or links",
    outputLabel: "Without UTM tags",
    run: (input) => {
      const r = stripUtm(input);
      return { output: r.output, stats: [{ label: "Links changed", value: r.links }, { label: "UTM tags removed", value: r.removed }] };
    },
  },
  "utm-builder": {
    kind: "form",
    fields: [
      { id: "url", label: "Page URL", type: "text", default: "https://example.com/pricing", placeholder: "https://example.com/page" },
      { id: "source", label: "Source (utm_source)", type: "text", default: "newsletter", placeholder: "google, newsletter, facebook", hint: "Where the visitor comes from" },
      { id: "medium", label: "Medium (utm_medium)", type: "text", default: "email", placeholder: "cpc, email, social", hint: "The kind of link" },
      { id: "campaign", label: "Campaign (utm_campaign)", type: "text", default: "Spring Sale", placeholder: "spring_sale" },
      { id: "term", label: "Term (utm_term)", type: "text", default: "", placeholder: "Paid search keyword", hint: "Optional" },
      { id: "content", label: "Content (utm_content)", type: "text", default: "", placeholder: "header_button", hint: "Optional: tells apart links in one email" },
      { id: "id", label: "Campaign ID (utm_id)", type: "text", default: "", placeholder: "Optional", hint: "Optional" },
      { id: "spaces", label: "Spaces become", type: "select", options: [{ value: "_", label: "Underscore _" }, { value: "-", label: "Hyphen -" }, { value: "%20", label: "%20 (keep spaces)" }], default: "_" },
      { id: "lower", label: "Lowercase everything", type: "toggle", default: true },
    ],
    compute: (v) => {
      if (!String(v.url).trim()) return need("the page URL");
      const missing = ["source", "medium", "campaign"].filter((k) => !String(v[k]).trim());
      const url = buildUtmUrl(
        String(v.url),
        { utm_source: String(v.source), utm_medium: String(v.medium), utm_campaign: String(v.campaign), utm_term: String(v.term), utm_content: String(v.content), utm_id: String(v.id) },
        { lower: Boolean(v.lower), spaces: String(v.spaces) as "_" }
      );
      return {
        code: { label: "Campaign URL", text: url },
        results: [{ label: "Length", value: `${url.length} characters` }],
        note: missing.length ? `Add ${missing.join(" and ")} too: analytics tools group visits by source, medium and campaign.` : undefined,
      };
    },
  },
  "query-string-builder": {
    kind: "text",
    sample: "q = coffee grinder\ncategory = kitchen & dining\nprice_max = 100\nsort = price:asc\nin_stock",
    inputLabel: "key = value, one per line (or a query string to read)",
    outputLabel: "Result",
    mono: true,
    options: [
      { id: "mode", label: "Direction", type: "select", options: [{ value: "build", label: "Build a query string" }, { value: "parse", label: "Read a query string" }], default: "build" },
      { id: "plus", label: "Spaces as +", type: "toggle", default: false },
      { id: "prefix", label: "Start with ?", type: "toggle", default: true },
      { id: "skipEmpty", label: "Skip empty values", type: "toggle", default: false },
      { id: "sort", label: "Sort keys", type: "toggle", default: false },
    ],
    run: (input, o) => {
      if (o.mode === "parse") {
        const pairs = parseQueryString(input);
        return { output: pairs.map(([k, v]) => (v === null ? k : `${k} = ${v}`)).join("\n"), stats: [{ label: "Parameters", value: pairs.length }] };
      }
      const out = buildQueryString(input, { plus: Boolean(o.plus), prefix: Boolean(o.prefix), skipEmpty: Boolean(o.skipEmpty), sort: Boolean(o.sort) });
      return { output: out, stats: [{ label: "Characters", value: out.length }] };
    },
  },
  "github-url-parser": {
    kind: "text",
    sample: "https://github.com/vercel/next.js/blob/canary/packages/next/package.json",
    inputLabel: "GitHub link",
    outputLabel: "Parts and links",
    mono: true,
    run: (input) => {
      try {
        const p = parseGitHubUrl(input);
        const rows = gitHubLinks(p);
        const slashy = p.kind === "tree" || p.kind === "blob";
        return {
          output: rows.map((r) => `${r.label}: ${r.value}`).join("\n"),
          items: rows,
          note: slashy ? "If the branch name contains a slash (like feature/login), the first part is read as the branch and the rest as the path." : undefined,
        };
      } catch (e) {
        return fail(e);
      }
    },
  },
  "user-agent": {
    kind: "text",
    sample: "Mozilla/5.0 (Linux; Android 14; SM-S918B) AppleWebKit/537.36 (KHTML, like Gecko) SamsungBrowser/25.0 Chrome/121.0.0.0 Mobile Safari/537.36",
    inputLabel: "User-Agent strings, one per line",
    outputLabel: "Details",
    mono: true,
    run: (input) => {
      const lines = input.split(/\r?\n/).filter((l) => l.trim());
      if (!lines.length) return { output: "", note: "Paste a User-Agent string, for example from your server logs." };
      const blocks = lines.map((l) => uaRows(parseUserAgent(l)));
      return {
        output: blocks.map((rows) => rows.map((r) => `${r.label}: ${r.value}`).join("\n")).join("\n\n"),
        items: blocks.length === 1 ? blocks[0] : undefined,
        stats: [{ label: "Strings", value: lines.length }],
        note: /Chrome\/\d+\.0\.0\.0|Mac OS X 10[._]15[._]7|Windows NT 10\.0/.test(input)
          ? "Modern browsers freeze parts of the User-Agent (Chrome's minor version, macOS 10.15.7, Windows 10 for Windows 11), so some details can't be known from it."
          : undefined,
      };
    },
  },
  "mime-lookup": {
    kind: "text",
    sample: "photo.webp\n.docx\nmp4\napplication/json\nimage/*",
    inputLabel: "Extensions, file names or MIME types, one per line",
    outputLabel: "Result",
    mono: true,
    run: (input) => {
      const lines = input.split(/\r?\n/).filter((l) => l.trim());
      const found = lines.map(mimeLookup);
      const unknown = found.filter((f) => !f.results.length).map((f) => f.query);
      return {
        output: found.map((f) => `${f.query} → ${f.results.length ? f.results.join(f.results.length > 3 ? "\n    " : ", ") : "not in the list"}`).join("\n"),
        stats: [{ label: "Looked up", value: lines.length }],
        note: unknown.length ? `Not found: ${unknown.join(", ")}. Files of unknown type are usually sent as application/octet-stream.` : undefined,
      };
    },
  },
  "http-status": { kind: "component", component: "HttpStatus" },
  "http-headers-reference": { kind: "component", component: "HttpHeaders" },
  "subnet-calculator": {
    kind: "form",
    fields: [{ id: "cidr", label: "IP address with prefix or netmask", type: "text", default: "192.168.10.37/26", placeholder: "192.168.1.10/24 or 10.0.0.5 255.255.0.0", hint: "A bare address is treated as /32" }],
    compute: (v) => {
      if (!String(v.cidr).trim()) return need("an IP address");
      const { ip, prefix } = parseIPv4Cidr(String(v.cidr));
      const s = subnetInfo(ip, prefix);
      const n = (x: number) => x.toLocaleString("en-US");
      const first = ip >>> 24;
      return {
        results: [
          { label: "Network", value: `${ipv4ToString(s.network)}/${prefix}`, primary: true },
          { label: "Usable hosts", value: n(s.hosts), hint: prefix === 31 ? "Point-to-point link (RFC 3021)" : prefix === 32 ? "A single address" : undefined },
          { label: "First host", value: ipv4ToString(s.first) },
          { label: "Last host", value: ipv4ToString(s.last) },
          { label: "Broadcast", value: prefix >= 31 ? "None" : ipv4ToString(s.broadcast) },
          { label: "Netmask", value: ipv4ToString(s.mask) },
          { label: "Wildcard mask", value: ipv4ToString(s.wildcard) },
          { label: "Total addresses", value: n(s.size) },
          { label: "Address type", value: ipv4Scope(ip) },
          { label: "Class", value: first < 128 ? "A" : first < 192 ? "B" : first < 224 ? "C" : first < 240 ? "D (multicast)" : "E (reserved)" },
        ],
        table: {
          caption: "In binary (network bits | host bits)",
          columns: ["", "Binary"],
          rows: [
            ["Address", bin32(ip)],
            ["Netmask", bin32(s.mask)],
            ["Network", bin32(s.network)],
          ].map(([l, b]) => {
            const cut = prefix + Math.floor(Math.max(0, prefix - 1) / 8);
            return [l, prefix === 0 ? "| " + b : prefix === 32 ? b + " |" : `${b.slice(0, cut)} | ${b.slice(cut).replace(/^\./, "")}`];
          }),
        },
      };
    },
  },
  "cidr-splitter": {
    kind: "form",
    fields: [
      { id: "cidr", label: "Network to split", type: "text", default: "10.20.0.0/16", placeholder: "10.0.0.0/16" },
      { id: "mode", label: "Split", type: "select", options: [{ value: "count", label: "Into a number of subnets" }, { value: "prefix", label: "Into subnets of a prefix length" }], default: "count" },
      { id: "count", label: "Number of subnets", type: "number", default: 4, min: 2, max: 65536, hint: "Rounded up to a power of two" },
      { id: "prefix", label: "New prefix length", type: "number", default: 24, min: 1, max: 32, hint: "Used when splitting by prefix length" },
    ],
    compute: (v) => {
      if (!String(v.cidr).trim()) return need("a network like 10.0.0.0/16");
      const { ip, prefix } = parseIPv4Cidr(String(v.cidr));
      const count = Math.max(2, Math.floor(Number(v.count) || 2));
      const newPrefix = v.mode === "count" ? prefix + Math.ceil(Math.log2(count)) : Math.floor(Number(v.prefix));
      const { subnets, total } = splitCidr(ip, prefix, newPrefix);
      const rows = subnets.map((s, i) => [String(i + 1), `${ipv4ToString(s.network)}/${newPrefix}`, ipv4ToString(s.first), ipv4ToString(s.last), s.prefix >= 31 ? "None" : ipv4ToString(s.broadcast), s.hosts.toLocaleString("en-US")]);
      const notes = [
        v.mode === "count" && 2 ** Math.ceil(Math.log2(count)) !== count ? `${count} isn't a power of two, so the network is split into ${2 ** Math.ceil(Math.log2(count))}.` : "",
        total > subnets.length ? `Showing the first ${subnets.length.toLocaleString("en-US")} of ${total.toLocaleString("en-US")} subnets.` : "",
      ].filter(Boolean);
      const columns = ["#", "Subnet", "First host", "Last host", "Broadcast", "Hosts"];
      return {
        results: [
          { label: "Subnets", value: `${total.toLocaleString("en-US")} × /${newPrefix}`, primary: true },
          { label: "Addresses each", value: (2 ** (32 - newPrefix)).toLocaleString("en-US") },
          { label: "Usable hosts each", value: subnets[0].hosts.toLocaleString("en-US") },
        ],
        table: { columns, rows },
        note: notes.join(" ") || undefined,
        download: { filename: "subnets.csv", content: [columns, ...rows].map((r) => r.join(",")).join("\n"), mime: "text/csv" },
      };
    },
  },
  "ip-range-to-cidr": {
    kind: "text",
    sample: "192.168.1.10 - 192.168.1.200\n10.0.0.0 - 10.0.3.255\n172.16.0.0/22",
    inputLabel: "Ranges (first - last), or CIDR blocks to expand",
    outputLabel: "Result",
    mono: true,
    run: (input) => {
      const out: string[] = [];
      let blocks = 0;
      try {
        for (const line of input.split(/\r?\n/).filter((l) => l.trim())) {
          const r = /^\s*(\S+)\s*(?:-|–|to|,)\s*(\S+)\s*$/i.exec(line);
          if (r) {
            const cidrs = rangeToCidrs(parseIPv4(r[1]), parseIPv4(r[2]));
            blocks += cidrs.length;
            out.push(`# ${r[1]} – ${r[2]}`, ...cidrs, "");
          } else {
            const { ip, prefix } = parseIPv4Cidr(line);
            const s = subnetInfo(ip, prefix);
            out.push(`# ${line.trim()}`, `${ipv4ToString(s.network)} - ${ipv4ToString(s.broadcast)}`, "");
          }
        }
      } catch (e) {
        return fail(e);
      }
      return { output: out.join("\n").trim(), stats: [{ label: "CIDR blocks", value: blocks }] };
    },
  },
  "ip-converter": {
    kind: "text",
    sample: "192.168.1.10",
    inputLabel: "IPv4 addresses in any form, one per line",
    outputLabel: "Every form",
    mono: true,
    run: (input) => {
      const lines = input.split(/\r?\n/).filter((l) => l.trim());
      try {
        const blocks = lines.map((l) => ipv4Forms(anyToIPv4(l)));
        return { output: blocks.map((b) => b.map((r) => `${r.label}: ${r.value}`).join("\n")).join("\n\n"), items: blocks.length === 1 ? blocks[0] : undefined };
      } catch (e) {
        return fail(e);
      }
    },
  },
  "ipv6-calculator": {
    kind: "text",
    sample: "2001:0DB8:0000:0000:0008:0800:200C:417A/48",
    inputLabel: "IPv6 address, optionally with /prefix",
    outputLabel: "Details",
    mono: true,
    run: (input) => {
      const lines = input.split(/\r?\n/).filter((l) => l.trim());
      try {
        const blocks = lines.map(ipv6Info);
        return { output: blocks.map((b) => b.map((r) => `${r.label}: ${r.value}`).join("\n")).join("\n\n"), items: blocks.length === 1 ? blocks[0] : undefined };
      } catch (e) {
        return fail(e);
      }
    },
  },
  "chmod-calculator": { kind: "component", component: "ChmodCalculator" },
  "curl-generator": {
    kind: "form",
    fields: [...REQUEST_FIELDS, { id: "multiline", label: "One option per line", type: "toggle", default: true }],
    compute: (v) => {
      if (!String(v.url).trim()) return need("the URL to call");
      return generatorResult(v, "curl", (r) => toCurl(r, Boolean(v.multiline)));
    },
  },
  "fetch-generator": {
    kind: "form",
    fields: [...REQUEST_FIELDS, { id: "style", label: "Style", type: "select", options: [{ value: "await", label: "async / await" }, { value: "then", label: ".then() chain" }], default: "await" }],
    compute: (v) => {
      if (!String(v.url).trim()) return need("the URL to call");
      return generatorResult(v, "JavaScript", (r) => toFetch(r, v.style === "then" ? "then" : "await"));
    },
  },
  "axios-generator": {
    kind: "form",
    fields: REQUEST_FIELDS,
    compute: (v) => {
      if (!String(v.url).trim()) return need("the URL to call");
      return generatorResult(v, "JavaScript (Axios)", toAxios);
    },
  },
  "httpie-generator": {
    kind: "form",
    fields: REQUEST_FIELDS,
    compute: (v) => {
      if (!String(v.url).trim()) return need("the URL to call");
      return generatorResult(v, "HTTPie", toHttpie);
    },
  },
  "curl-converter": {
    kind: "text",
    sample: `curl -X POST 'https://api.example.com/v1/orders?expand=items' \\\n  -H 'Authorization: Bearer YOUR_TOKEN' \\\n  -H 'Content-Type: application/json' \\\n  --data-raw '{"customer":"Ada Lovelace","items":[{"sku":"MUG-01","qty":2}],"gift":true}'`,
    inputLabel: "curl command",
    outputLabel: "Code",
    mono: true,
    options: [
      {
        id: "target",
        label: "Convert to",
        type: "select",
        options: [
          { value: "fetch", label: "JavaScript fetch" },
          { value: "axios", label: "JavaScript Axios" },
          { value: "python", label: "Python requests" },
          { value: "go", label: "Go net/http" },
          { value: "php", label: "PHP cURL" },
          { value: "httpie", label: "HTTPie" },
        ],
        default: "fetch",
      },
    ],
    run: (input, o) => {
      try {
        const r = parseCurl(input);
        const gen = { fetch: toFetch, axios: toAxios, python: toPython, go: toGo, php: toPhp, httpie: toHttpie }[String(o.target) as "fetch"] ?? toFetch;
        return { output: gen(r), note: r.notes.join(" ") || undefined, stats: [{ label: "Method", value: r.method }, { label: "Headers", value: r.headers.length }] };
      } catch (e) {
        return fail(e);
      }
    },
  },
  "http-client": { kind: "component", component: "HttpClient" },
  "conventional-commit": {
    kind: "form",
    fields: [
      { id: "type", label: "Type", type: "select", options: COMMIT_TYPES, default: "feat" },
      { id: "scope", label: "Scope", type: "text", default: "checkout", placeholder: "api, auth, ui", hint: "Optional: the part of the code it touches" },
      { id: "description", label: "Description", type: "text", default: "add gift wrapping option", placeholder: "add password reset email" },
      { id: "body", label: "Details", type: "textarea", rows: 4, default: "Customers can now choose gift wrapping at checkout. The price is added as its own line on the order so refunds stay simple.", hint: "Optional: what changed and why" },
      { id: "breaking", label: "Breaking change", type: "toggle", default: false },
      { id: "breakingNote", label: "What breaks", type: "textarea", rows: 2, default: "", placeholder: "The /orders endpoint now requires a currency field." },
      { id: "refs", label: "Issues", type: "text", default: "Closes #482", placeholder: "Closes #12, Refs: PROJ-7" },
      { id: "wrap", label: "Wrap details at 72 characters", type: "toggle", default: true },
    ],
    compute: (v) => {
      const r = buildCommit({
        type: String(v.type),
        scope: String(v.scope),
        description: String(v.description),
        body: String(v.body),
        breaking: Boolean(v.breaking),
        breakingNote: String(v.breakingNote),
        refs: String(v.refs),
        wrap: Boolean(v.wrap),
      });
      return {
        code: { label: "Commit message", text: r.message },
        results: [{ label: "As a git command", value: gitCommitCommand(r.message) }, { label: "First line", value: `${r.header.length} characters` }],
        note: r.warnings.join(" ") || undefined,
      };
    },
  },
  "git-branch-name": {
    kind: "form",
    fields: [
      {
        id: "type",
        label: "Type",
        type: "select",
        options: ["feature", "fix", "hotfix", "bugfix", "chore", "docs", "refactor", "release", "none"].map((t) => ({ value: t, label: t === "none" ? "No prefix" : `${t}/` })),
        default: "feature",
      },
      { id: "ticket", label: "Ticket", type: "text", default: "SHOP-142", placeholder: "PROJ-123 or #482", hint: "Optional" },
      { id: "description", label: "Description", type: "text", default: "Add gift wrapping at checkout", placeholder: "What the branch is for" },
      { id: "sep", label: "Word separator", type: "select", options: [{ value: "-", label: "Hyphen -" }, { value: "_", label: "Underscore _" }], default: "-" },
      { id: "max", label: "Maximum length", type: "number", default: 50, min: 15, max: 120 },
      { id: "lower", label: "Lowercase", type: "toggle", default: true },
    ],
    compute: (v) => {
      const name = gitBranchName({ type: String(v.type), ticket: String(v.ticket), description: String(v.description), sep: v.sep === "_" ? "_" : "-", max: Number(v.max), lower: Boolean(v.lower) });
      return {
        results: [
          { label: "Branch name", value: name, primary: true },
          { label: "Create and switch", value: `git switch -c ${name}` },
          { label: "Older git", value: `git checkout -b ${name}` },
          { label: "Push and track", value: `git push -u origin ${name}` },
        ],
      };
    },
  },
  "git-commands": { kind: "component", component: "GitCommands" },
  "gitignore-generator": { kind: "component", component: "GitignoreGenerator" },
  "semver-parser": {
    kind: "text",
    sample: "2.0.0\n1.10.0\n1.2.3-beta.11\nv1.2.3-beta.2\n1.2.3\n1.0.0-rc.1+build.42",
    inputLabel: "Versions, one per line",
    outputLabel: "Parts",
    mono: true,
    options: [{ id: "sort", label: "Sort", type: "select", options: [{ value: "none", label: "Keep order" }, { value: "asc", label: "Oldest first" }, { value: "desc", label: "Newest first" }], default: "asc" }],
    run: (input, o) => {
      const lines = input.split(/\r?\n/).filter((l) => l.trim());
      try {
        let vs = lines.map((l) => ({ raw: l.trim(), v: parseSemver(l) }));
        if (o.sort !== "none") vs = [...vs].sort((a, b) => compareSemver(a.v, b.v) * (o.sort === "desc" ? -1 : 1));
        const out = vs.map(({ raw, v }) =>
          [
            `${formatSemver(v, true)}${v.loose ? `   (written as ${raw})` : ""}`,
            `  major ${v.major} · minor ${v.minor} · patch ${v.patch}`,
            v.pre.length ? `  pre-release: ${v.pre.join(".")}  (comes before ${v.major}.${v.minor}.${v.patch})` : "  stable release",
            v.build.length ? `  build: ${v.build.join(".")}  (ignored when comparing)` : "",
          ]
            .filter(Boolean)
            .join("\n")
        );
        return { output: out.join("\n\n"), stats: [{ label: "Versions", value: vs.length }, { label: "Pre-releases", value: vs.filter((x) => x.v.pre.length).length }] };
      } catch (e) {
        return fail(e);
      }
    },
  },
  "semver-calculator": {
    kind: "form",
    fields: [
      { id: "version", label: "Version", type: "text", default: "1.4.2", placeholder: "1.2.3" },
      { id: "other", label: "Compare with", type: "text", default: "1.10.0", placeholder: "Optional second version" },
      { id: "bump", label: "Bump", type: "select", options: ["major", "minor", "patch", "premajor", "preminor", "prepatch", "prerelease"].map((k) => ({ value: k, label: k })), default: "minor" },
      { id: "preid", label: "Pre-release name", type: "text", default: "beta", placeholder: "alpha, beta, rc", hint: "Used by the pre… bumps" },
      { id: "range", label: "Range to check", type: "text", default: "^1.2.0", placeholder: "^1.2.0, ~2.1, >=1.0.0 <2.0.0, 1.x || 2.x" },
    ],
    compute: (v) => {
      if (!String(v.version).trim()) return need("a version");
      const a = parseSemver(String(v.version));
      const kind = String(v.bump) as BumpKind;
      const next = bumpSemver(a, kind, kind.startsWith("pre") ? String(v.preid).trim() : "");
      const rows: { label: string; value: string; primary?: boolean; hint?: string }[] = [{ label: `After a ${kind} bump`, value: formatSemver(next), primary: true, hint: `npm version ${kind}${kind.startsWith("pre") && String(v.preid).trim() ? ` --preid ${String(v.preid).trim()}` : ""}` }];
      if (String(v.other).trim()) {
        const b = parseSemver(String(v.other));
        const d = compareSemver(a, b);
        rows.push({ label: "Comparison", value: d === 0 ? `${formatSemver(a)} and ${formatSemver(b)} are equal` : `${formatSemver(a)} is ${d < 0 ? "older" : "newer"} than ${formatSemver(b)}` });
      }
      if (String(v.range).trim()) {
        const r = satisfiesRange(a, String(v.range));
        rows.push({ label: `Matches ${String(v.range).trim()}?`, value: r.ok ? "Yes" : "No", hint: `Means: ${r.expanded}` });
      }
      return { results: rows, note: a.loose ? "The leading v was ignored; it isn't part of the version itself." : undefined };
    },
  },
  "timestamp-converter": {
    kind: "text",
    sample: "1773567000",
    inputLabel: "Timestamps or dates, one per line",
    outputLabel: "Every format",
    mono: true,
    placeholder: "1773567000, 1773567000000, 2026-03-15T09:30:00Z, 2026-03-15 15:00, Sun, 15 Mar 2026 09:30:00 GMT",
    options: [{ id: "zone", label: "Time zone", type: "select", options: TS_ZONES.map((z) => ({ value: z, label: z === "local" ? "Your time zone" : z.replace(/_/g, " ") })), default: "UTC" }],
    run: (input, o) => {
      const zone = String(o.zone || "UTC");
      const lines = input.split(/\r?\n/).filter((l) => l.trim());
      try {
        const blocks = lines.map((l) => {
          const p = parseAnyTime(l, zone);
          return { p, rows: timestampFormats(p.ms, zone) };
        });
        const notes = [...new Set(blocks.map((b) => b.p.lost).filter(Boolean))];
        return {
          output: blocks.map((b, i) => [`# ${lines[i].trim()}  (read as ${b.p.read})`, ...b.rows.map((r) => `${r.label}: ${r.value}`)].join("\n")).join("\n\n"),
          items: blocks.length === 1 ? blocks[0].rows : undefined,
          note: [blocks.length === 1 ? `Read as ${blocks[0].p.read}.` : "", ...notes].filter(Boolean).join(" ") || undefined,
        };
      } catch (e) {
        return fail(e);
      }
    },
  },
  "hash-generator": { kind: "component", component: "HashGenerator" },
  "jwt-generator": { kind: "component", component: "JwtGenerator" },
  "mock-csv": {
    kind: "text",
    sample: "id: id\nname: name\nemail: email\ncity: city\nsigned_up: date\nplan: enum free|pro|team\nseats: int 1 50\nmonthly_spend: price 0 500",
    inputLabel: "Columns (name: type), one per line",
    outputLabel: "CSV",
    mono: true,
    random: true,
    downloadName: "mock-data.csv",
    options: [
      { id: "rows", label: "Rows", type: "number", default: 20, min: 1, max: 10000 },
      { id: "delimiter", label: "Separator", type: "select", options: [{ value: ",", label: "Comma" }, { value: ";", label: "Semicolon" }, { value: "\t", label: "Tab" }, { value: "|", label: "Pipe" }], default: "," },
      { id: "header", label: "Header row", type: "toggle", default: true },
      { id: "seed", label: "Seed (0 = new data each time)", type: "number", default: 0, min: 0 },
    ],
    run: (input, o) => {
      try {
        const rows = mockRows(parseColumns(input), Number(o.rows), seedFrom(o.seed));
        return { output: toCsvText(rows, String(o.delimiter ?? ","), Boolean(o.header)), stats: [{ label: "Rows", value: rows.length }] };
      } catch (e) {
        const r = fail(e);
        return /Unknown field type/.test(r.note ?? "") ? { ...r, output: `Field types you can use:\n\n${fakeTypeList()}` } : r;
      }
    },
  },
  "mock-json": {
    kind: "text",
    sample: JSON.stringify(
      {
        id: "{{uuid}}",
        name: "{{name}}",
        email: "{{email}}",
        age: "{{int 18 80}}",
        verified: "{{bool}}",
        address: { city: "{{city}}", country: "{{country}}" },
        tags: ["{{repeat 1 3}}", "{{word}}"],
        profile_url: "https://example.com/u/{{username}}",
        joined: "{{datetime}}",
      },
      null,
      2
    ),
    inputLabel: "Template for one record",
    outputLabel: "JSON",
    mono: true,
    random: true,
    downloadName: "mock.json",
    options: [
      { id: "count", label: "Records", type: "number", default: 5, min: 1, max: 5000 },
      { id: "indent", label: "Indent", type: "select", options: INDENTS, default: "2" },
      { id: "seed", label: "Seed (0 = new data each time)", type: "number", default: 0, min: 0 },
    ],
    run: (input, o) => {
      try {
        const out = mockFromTemplate(parseJson(input), Number(o.count), seedFrom(o.seed));
        return { output: JSON.stringify(out, null, indentOf(o.indent)), stats: [{ label: "Records", value: out.length }] };
      } catch (e) {
        const r = fail(e);
        return /Unknown field type/.test(r.note ?? "") ? { ...r, output: `Field types you can use:\n\n${fakeTypeList()}` } : r;
      }
    },
  },
  "mock-data-generator": {
    kind: "form",
    random: true,
    fields: [
      { id: "kind", label: "Data", type: "select", options: Object.entries(MOCK_DATASETS).map(([value, d]) => ({ value, label: d.label })), default: "users" },
      { id: "count", label: "Records", type: "number", default: 10, min: 1, max: 5000 },
      { id: "format", label: "Format", type: "select", options: [{ value: "json", label: "JSON" }, { value: "ndjson", label: "NDJSON (one per line)" }, { value: "csv", label: "CSV" }, { value: "sql", label: "SQL INSERT (PostgreSQL)" }, { value: "typescript", label: "TypeScript" }], default: "json" },
      { id: "seed", label: "Seed", type: "number", default: 0, min: 0, hint: "0 gives new data each time; any other number repeats the same data" },
    ],
    compute: (v) => {
      const seed = Number(v.seed) > 0 ? Number(v.seed) : Number(v.__seed ?? 0) * 7919 + 1 + Math.floor(Math.random() * 1e9);
      const format = String(v.format) as MockFormat;
      const text = mockDataset(String(v.kind), Number(v.count), format, seed);
      const ext = { json: "json", ndjson: "ndjson", csv: "csv", sql: "sql", typescript: "ts" }[format];
      return {
        code: { label: MOCK_DATASETS[String(v.kind)]?.label ?? "Data", text },
        download: { filename: `${String(v.kind)}.${ext}`, content: text, mime: format === "csv" ? "text/csv" : "text/plain" },
      };
    },
  },
  "ascii-table": { kind: "component", component: "AsciiTable" },
  "keyboard-tester": { kind: "component", component: "KeyboardInspector" },
  "browser-info": { kind: "component", component: "BrowserInfo" },
  "html-playground": { kind: "component", component: "HtmlPlayground" },
  "css-playground": { kind: "component", component: "CssPlayground" },
  "javascript-playground": { kind: "component", component: "JsPlayground" },
  "code-to-image": { kind: "component", component: "CodeToImage" },
};
