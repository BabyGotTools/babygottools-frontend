import { describe, expect, it } from "vitest";
import { base32Encode, base32Decode, toCodePoints, fromCodePoints, escapeUnicode, unescapeUnicode, encodeHtmlEntities, decodeHtmlEntities, jsonEscape, jsonUnescape, escapeRegex, escapeRegexLines, rotate, toMorse, fromMorse, looksLikeMorse, parseJson, flattenJson, unflattenJson, parseFlatInput, sortKeysDeep, jsonToTypeScript, queryJsonPath, formatJsonPath, buildInserts, jsonRows, sqlLiteral, sqlColumnType, quoteTable, parseDelimited, inferCell, splitRow, sqlInClause, minifySql, minifyHtml, formatXml, minifyXml, checkXml, XmlError, xmlReport, compileRegex, extractRegexMatches, groupCount, regexSplit, REGEX_LIBRARY, parseUrlLoose, urlBreakdown, cleanUrl, filterQueryString, stripUtm, buildUtmUrl, buildQueryString, parseQueryString, parseGitHubUrl, gitHubLinks, parseUserAgent, mimeLookup, MIME_BY_EXT, HTTP_STATUS, HTTP_HEADERS, parseIPv4, parseIPv4Cidr, subnetInfo, ipv4ToString, ipv4Scope, prefixFromMask, maskOf, splitCidr, rangeToCidrs, anyToIPv4, ipv4Forms, parseIPv6, compressIPv6, expandIPv6, ipv6Info, ipv6Scope, parseOctalMode, toSymbolicMode, parseSymbolicMode, chmodSymbolicArg, describeMode, umaskFor, formatOctalMode, parseHeaderLines, parseFormFields, requestFromForm, toCurl, toFetch, toAxios, toHttpie, shellSplit, parseCurl, toPython, toGo, toPhp, buildCommit, gitCommitCommand, wrapText, gitBranchName, GIT_COMMANDS, GITIGNORE, buildGitignore, parseSemver, formatSemver, compareSemver, bumpSemver, satisfiesRange, parseAnyTime, timestampFormats, zoneOffsetMs, md5, digest, bytesToHex, bytesToBase64, normaliseChecksum, signJwt, verifyJwt, generateJwtKeyPair, pemToDer, JWT_ALGS, makeRng, mockRows, parseColumns, toCsvText, fakeValue, FAKE_TYPES, mockFromTemplate, fillTemplate, mockDataset, MOCK_DATASETS, ASCII_TABLE, keyCombo, shortcutMeaning, keyLocationName, formatConsoleValue, buildPlaygroundDoc, buildWorkerSource, mapWorkerLines, exportPlaygroundHtml, CONSOLE_SHIM, CODE_THEMES, codeThemeCss } from "@/features/kit/developer/engines";
import { SPECS } from "@/features/kit/developer/specs";
import { COMPONENTS } from "@/features/kit/developer/components";
import { kitDeveloperDefs } from "@/data/kit/developer";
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

describe("kit developer registry", () => {
  it("every kit developer tool has a spec, and every spec a tool", () => {
    expect(new Set(kitDeveloperDefs.map((d) => d.slug))).toEqual(new Set(Object.keys(SPECS)));
  });

  it("kit tools reach the developer registry with a kit marker", () => {
    for (const d of kitDeveloperDefs) expect(devTools.find((t) => t.slug === d.slug)?.kit, d.slug).toBe("developer");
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

describe("hex encoder", () => {
  it("encodes UTF-8 bytes", async () => {
    expect((await runText("hex-encoder", "Hi é")).output).toBe("48 69 20 c3 a9");
    expect((await runText("hex-encoder", "👋", { sep: "none", upper: true })).output).toBe("F09F918B");
    expect((await runText("hex-encoder", "AB", { prefix: "0x", sep: "comma" })).output).toBe("0x41, 0x42");
    expect((await runText("hex-encoder", "")).output).toBe("");
  });
});

describe("hex decoder", () => {
  it("decodes many hex styles", async () => {
    expect((await runText("hex-decoder", "48 69 20 c3 a9")).output).toBe("Hi é");
    expect((await runText("hex-decoder", "0x48,0x69")).output).toBe("Hi");
    expect((await runText("hex-decoder", "\\x48\\x69")).output).toBe("Hi");
    expect((await runText("hex-decoder", "4869F09F918B")).output).toBe("Hi👋");
    expect((await runText("hex-decoder", "48:69")).output).toBe("Hi");
  });
  it("reports bad input", async () => {
    expect((await runText("hex-decoder", "486")).error).toBe(true);
    expect((await runText("hex-decoder", "zz")).note).toContain("not a hex");
    expect((await runText("hex-decoder", "c3")).note).toContain("UTF-8");
  });
});

describe("base32", () => {
  const enc = (s: string, a: "standard" | "hex" = "standard") => base32Encode(Array.from(new TextEncoder().encode(s)), a);
  it("matches the RFC 4648 test vectors", () => {
    expect(["", "f", "fo", "foo", "foob", "fooba", "foobar"].map((s) => enc(s))).toEqual(["", "MY======", "MZXQ====", "MZXW6===", "MZXW6YQ=", "MZXW6YTB", "MZXW6YTBOI======"]);
    expect(enc("foobar", "hex")).toBe("CPNMUOJ1E8======");
  });
  it("decodes, ignoring case, spaces and padding", () => {
    expect(new TextDecoder().decode(new Uint8Array(base32Decode("mzxw 6ytb oi")))).toBe("foobar");
    expect(() => base32Decode("M")).toThrow(/cut short/);
    expect(() => base32Decode("MZ1")).toThrow(/alphabet/);
  });
  it("runs both directions", async () => {
    expect((await runText("base32-encoder", "foo", { pad: false })).output).toBe("MZXW6");
    expect((await runText("base32-encoder", "MZXW6===", { mode: "decode" })).output).toBe("foo");
  });
});

describe("binary converter", () => {
  it("converts both ways", async () => {
    expect((await runText("binary-converter", "Hi")).output).toBe("01001000 01101001");
    expect((await runText("binary-converter", "0100100001101001", { mode: "decode" })).output).toBe("Hi");
    expect((await runText("binary-converter", "0b1001000 1101001", { mode: "decode" })).output).toBe("Hi");
    expect((await runText("binary-converter", "01001000011", { mode: "decode" })).error).toBe(true);
  });
});

describe("octal converter", () => {
  it("converts both ways", async () => {
    expect((await runText("octal-converter", "Hi!")).output).toBe("110 151 041");
    expect((await runText("octal-converter", "\\110\\151", { mode: "decode" })).output).toBe("Hi");
    expect((await runText("octal-converter", "400", { mode: "decode" })).note).toContain("bigger than one byte");
  });
});

describe("ascii converter", () => {
  it("converts both ways and flags non-ASCII", async () => {
    expect((await runText("ascii-converter", "Hi!")).output).toBe("72 105 33");
    expect((await runText("ascii-converter", "72, 105, 33", { mode: "decode" })).output).toBe("Hi!");
    expect((await runText("ascii-converter", "é")).note).toContain("UTF-8");
  });
});

describe("code points", () => {
  it("writes every notation", () => {
    expect(toCodePoints("A👋")).toBe("U+0041 U+1F44B");
    expect(toCodePoints("A👋", "js")).toBe("\\u0041\\u{1F44B}");
    expect(toCodePoints("A", "html")).toBe("&#x41;");
    expect(toCodePoints("A", "dec")).toBe("65");
  });
  it("reads them back", () => {
    expect(fromCodePoints("U+0048 U+0069 U+1F44B")).toBe("Hi👋");
    expect(fromCodePoints("&#72;&#x69;")).toBe("Hi");
    expect(fromCodePoints("\\u0048\\u{1F44B}")).toBe("H👋");
    expect(fromCodePoints("72, 105")).toBe("Hi");
    expect(fromCodePoints("\\uD83D\\uDC4B")).toBe("👋");
    expect(() => fromCodePoints("U+110000")).toThrow(/U\+10FFFF/);
    expect(() => fromCodePoints("hello")).toThrow(/Couldn't read/);
  });
});

describe("unicode escapes", () => {
  it("escapes in each syntax", () => {
    expect(escapeUnicode("é👋").output).toBe("\\u00e9\\ud83d\\udc4b");
    expect(escapeUnicode("é👋", "es6").output).toBe("\\u{e9}\\u{1f44b}");
    expect(escapeUnicode("é€👋", "python").output).toBe("\\xe9\\u20ac\\U0001f44b");
    expect(escapeUnicode("é", "css").output).toBe("\\0000e9");
    expect(escapeUnicode("aé", "html").output).toBe("a&#xe9;");
    expect(escapeUnicode("ab", "js", true).output).toBe("\\u0061\\u0062");
  });
  it("unescapes mixed text and surrogate pairs", () => {
    expect(unescapeUnicode("Caf\\u00e9 \\ud83d\\udc4b \\u{1F600} \\xe9 \\U0001f44b &#233;").output).toBe("Café 👋 😀 é 👋 é");
    expect(unescapeUnicode("C:\\data").output).toBe("C:\\data");
    expect(unescapeUnicode("\\0000e9", true).output).toBe("é");
  });
});

describe("html encoder", () => {
  it("escapes the five specials, then non-ASCII if asked", () => {
    expect(encodeHtmlEntities(`<a href="x">Tom & Jerry's</a>`).output).toBe("&lt;a href=&quot;x&quot;&gt;Tom &amp; Jerry&#39;s&lt;/a&gt;");
    expect(encodeHtmlEntities("café €5 👋", "named").output).toBe("caf&eacute; &euro;5 &#x1F44B;");
    expect(encodeHtmlEntities("é", "numeric", false).output).toBe("&#233;");
    expect(encodeHtmlEntities("é").output).toBe("é");
  });
});

describe("html decoder", () => {
  it("decodes named, numeric and Windows-1252 references", () => {
    expect(decodeHtmlEntities("&lt;b&gt; &amp;amp; &eacute;&Eacute; &#x1F41F; &#39; &#150; &#0;").output).toBe("<b> &amp; éÉ 🐟 ' – \ufffd");
    expect(decodeHtmlEntities("&alpha;&Omega;&rang;&hearts;").output).toBe("αΩ⟩♥");
  });
  it("keeps and reports unknown names", () => {
    const r = decodeHtmlEntities("&foo; &EACUTE; &amp;");
    expect(r.output).toBe("&foo; &EACUTE; &");
    expect(r.unknown).toEqual(["&foo;", "&EACUTE;"]);
  });
  it("round-trips the encoder", () => {
    const s = `<a title="Ünïcödé — ‘quotes’ € ♥">x & y</a>`;
    expect(decodeHtmlEntities(encodeHtmlEntities(s, "named").output).output).toBe(s);
  });
});

describe("json escape", () => {
  it("produces valid JSON strings", () => {
    const s = 'a "b"\n\\c\té';
    expect(jsonEscape(s)).toBe('"a \\"b\\"\\n\\\\c\\té"');
    expect(JSON.parse(jsonEscape(s))).toBe(s);
    expect(jsonEscape("é👋", { ascii: true, quotes: false })).toBe("\\u00e9\\ud83d\\udc4b");
    expect(JSON.parse(jsonEscape("é👋", { ascii: true }))).toBe("é👋");
  });
});

describe("json unescape", () => {
  it("reads escapes with or without quotes", () => {
    expect(jsonUnescape('"a \\"b\\"\\n\\\\c\\t\\u00e9\\ud83d\\udc4b"')).toBe('a "b"\n\\c\té👋');
    expect(jsonUnescape("line1\\nline2")).toBe("line1\nline2");
    expect(jsonUnescape("  keep spaces  ")).toBe("  keep spaces  ");
  });
  it("rejects bad escapes clearly", () => {
    expect(() => jsonUnescape("\\q")).toThrow(/not a JSON escape/);
    expect(() => jsonUnescape("\\u12")).toThrow(/four hex digits/);
    expect(() => jsonUnescape("end\\")).toThrow(/lone backslash/);
  });
});

describe("regex escape", () => {
  it("escapes so the text matches itself literally", () => {
    const s = "a.b*c+d?e^f$g{h}i(j)k|l[m]n\\o";
    expect(new RegExp(`^${escapeRegex(s)}$`).test(s)).toBe(true);
    expect(escapeRegex("a/b", "standard", true)).toBe("a\\/b");
    expect(escapeRegex("a+b.c", "bre")).toBe("a+b\\.c");
  });
  it("joins lines", () => {
    expect(escapeRegexLines("a.b\nc?d\n", "standard", false, "any")).toBe("(?:a\\.b|c\\?d)");
    expect(new RegExp(escapeRegexLines("1+1\n2*2", "standard", false, "any")).test("x 2*2 y")).toBe(true);
    expect(escapeRegexLines("a.b\nc", "bre", false, "any")).toBe("a\\.b\\|c");
  });
});

describe("rot ciphers", () => {
  it("rotates and round-trips", () => {
    expect(rotate("Hello, World! 123")).toBe("Uryyb, Jbeyq! 123");
    expect(rotate(rotate("Any text 42"))).toBe("Any text 42");
    expect(rotate("123", "rot5")).toBe("678");
    expect(rotate("Hello 123", "rot18")).toBe("Uryyb 678");
    expect(rotate("Hello!", "rot47")).toBe("w6==@P");
    expect(rotate(rotate("Hello!", "rot47"), "rot47")).toBe("Hello!");
    expect(rotate("xyz", "caesar", 3)).toBe("abc");
    expect(rotate("abc", "caesar", -3)).toBe("xyz");
  });
});

describe("morse code", () => {
  it("encodes and decodes", () => {
    expect(toMorse("SOS help").output).toBe("... --- ... / .... . .-.. .--.");
    expect(toMorse("Café 1!").output).toBe("-.-. .- ..-. . / .---- -.-.--");
    expect(toMorse("a # b").skipped).toEqual(["#"]);
    expect(fromMorse("... --- ... / .... . .-.. .--.").output).toBe("SOS HELP");
    expect(fromMorse("·· —·   ·").output).toBe("IN E");
    expect(fromMorse("...---...").unknown).toEqual(["...---..."]);
    expect(looksLikeMorse("... ---")).toBe(true);
    expect(looksLikeMorse("hi - there")).toBe(false);
  });
  it("auto-detects direction", async () => {
    expect((await runText("morse-code", "-- --- .-. ... .")).output).toBe("MORSE");
    expect((await runText("morse-code", "morse")).output).toBe("-- --- .-. ... .");
  });
});

describe("json flatten", () => {
  const doc = { a: { b: 1, c: [1, { d: null }] }, e: [], f: {}, g: "x" };
  it("flattens with dots or brackets", () => {
    expect(flattenJson(doc)).toEqual({ "a.b": 1, "a.c.0": 1, "a.c.1.d": null, e: [], f: {}, g: "x" });
    expect(Object.keys(flattenJson(doc, "/", true))).toEqual(["a/b", "a/c[0]", "a/c[1]/d", "e", "f", "g"]);
    expect(flattenJson([{ x: 1 }])).toEqual({ "0.x": 1 });
    expect(() => flattenJson(5)).toThrow(/object or an array/);
    expect(Object.keys(flattenJson(JSON.parse('{"__proto__":{"x":1}}')))).toEqual(["__proto__.x"]);
  });
  it("reports invalid JSON", async () => {
    expect((await runText("json-flatten", "{a:1}")).note).toMatch(/isn't valid JSON/);
    expect((await runText("json-flatten", '{"a":{"b":1}}', { format: "lines" })).output).toBe("a.b = 1");
  });
});

describe("json unflatten", () => {
  it("rebuilds nesting and round-trips flatten", () => {
    const doc = { a: { b: 1, c: [1, { d: null }] }, e: [], f: {}, g: "x" };
    expect(unflattenJson(flattenJson(doc))).toEqual(doc);
    expect(unflattenJson(flattenJson(doc, "/", true), "/")).toEqual(doc);
    expect(unflattenJson({ "0.x": 1, "1.x": 2 })).toEqual([{ x: 1 }, { x: 2 }]);
    expect(unflattenJson({ "2024.total": 5 }, ".", false)).toEqual({ 2024: { total: 5 } });
  });
  it("explains clashes and reads lines", () => {
    expect(() => unflattenJson({ "a.b": 1, "a.b.c": 2 })).toThrow(/already holds a value/);
    expect(parseFlatInput("a.b = 1\nname: Ada\nok = true")).toEqual({ "a.b": 1, name: "Ada", ok: true });
  });
});

describe("json sort keys", () => {
  it("sorts every level", () => {
    const v = { b: 1, a: { d: [3, 1, 2], c: { z: 1, y: 2 } }, item10: 0, item2: 0 };
    expect(JSON.stringify(sortKeysDeep(v, { natural: true }))).toBe('{"a":{"c":{"y":2,"z":1},"d":[3,1,2]},"b":1,"item2":0,"item10":0}');
    expect(Object.keys(sortKeysDeep(v) as object)).toEqual(["a", "b", "item10", "item2"]);
    expect(Object.keys(sortKeysDeep(v, { desc: true }) as object)).toEqual(["item2", "item10", "b", "a"]);
    expect(sortKeysDeep([3, 10, 2], { arrays: true })).toEqual([2, 3, 10]);
    expect(sortKeysDeep([{ b: 1, a: 2 }], { arrays: true })).toEqual([{ a: 2, b: 1 }]);
  });
  it("respects indent", async () => {
    expect((await runText("json-sort-keys", '{"b":1,"a":2}', { indent: "0" })).output).toBe('{"a":2,"b":1}');
  });
});

describe("json to typescript", () => {
  it("infers interfaces, optional fields and unions", () => {
    const ts = jsonToTypeScript({ id: 1, name: "A", tags: ["x"], owner: { login: "a", site: null }, items: [{ sku: "a", qty: 1 }, { sku: "b" }], "first-name": "x", mixed: [1, "a", null], none: [] });
    expect(ts).toBe(
      [
        "export interface Root {\n  id: number;\n  name: string;\n  tags: string[];\n  owner: Owner;\n  items: Item[];\n  \"first-name\": string;\n  mixed: (string | number | null)[];\n  none: unknown[];\n}",
        "export interface Owner {\n  login: string;\n  site: null;\n}",
        "export interface Item {\n  sku: string;\n  qty?: number;\n}",
      ].join("\n\n")
    );
  });
  it("handles arrays at the root, shared shapes and type style", () => {
    expect(jsonToTypeScript([{ a: 1 }], { root: "users" })).toBe("export type Users = User[];\n\nexport interface User {\n  a: number;\n}");
    expect(jsonToTypeScript({ from: { x: 1 }, to: { x: 2 } }, { style: "type", exported: false })).toBe("type Root = {\n  from: From;\n  to: From;\n};\n\ntype From = {\n  x: number;\n};");
    expect(jsonToTypeScript("hi")).toBe("export type Root = string;");
    expect(jsonToTypeScript({ categories: [{ n: 1 }], boxes: [{ m: 1 }] })).toContain("interface Category");
  });
});

describe("jsonpath", () => {
  const store = {
    store: {
      book: [
        { category: "reference", author: "Nigel Rees", title: "Sayings of the Century", price: 8.95 },
        { category: "fiction", author: "Evelyn Waugh", title: "Sword of Honour", price: 12.99 },
        { category: "fiction", author: "Herman Melville", title: "Moby Dick", isbn: "0-553-21311-3", price: 8.99 },
        { category: "fiction", author: "J. R. R. Tolkien", title: "The Lord of the Rings", isbn: "0-395-19395-8", price: 22.99, done: false },
      ],
      bicycle: { color: "red", price: 399 },
    },
  };
  const v = (q: string) => queryJsonPath(store, q).map((m) => m.value);
  it("selects by name, index, wildcard and descendants", () => {
    expect(v("$.store.book[*].author")).toEqual(["Nigel Rees", "Evelyn Waugh", "Herman Melville", "J. R. R. Tolkien"]);
    expect(v("$..author")).toHaveLength(4);
    expect(v("$.store.*")).toHaveLength(2);
    expect(v("$.store..price")).toEqual([8.95, 12.99, 8.99, 22.99, 399]);
    expect(v("$..book[2].title")).toEqual(["Moby Dick"]);
    expect(v("$..book[-1].title")).toEqual(["The Lord of the Rings"]);
    expect(v("$..book[0,1].title")).toHaveLength(2);
    expect(v("$..book[:2].title")).toEqual(["Sayings of the Century", "Sword of Honour"]);
    expect(v("$..book[::-1].price")).toEqual([22.99, 8.99, 12.99, 8.95]);
    expect(v("$['store']['bicycle']['color']")).toEqual(["red"]);
    expect(v("store.bicycle.color")).toEqual(["red"]);
  });
  it("filters", () => {
    expect(v("$..book[?(@.isbn)].title")).toEqual(["Moby Dick", "The Lord of the Rings"]);
    expect(v("$..book[?(@.price<10)].title")).toEqual(["Sayings of the Century", "Moby Dick"]);
    expect(v("$..book[?(@.author =~ /tolkien/i)].title")).toEqual(["The Lord of the Rings"]);
    expect(v("$..book[?(@.category=='fiction' && @.price > 20)].title")).toEqual(["The Lord of the Rings"]);
    expect(v("$..book[?(!@.isbn)].title")).toHaveLength(2);
    expect(v("$..book[?(@.done)].title")).toEqual(["The Lord of the Rings"]);
    expect(v("$..book[?(@.price > $.store.book[0].price)]")).toHaveLength(3);
    expect(v("$.store[?(@.length > 3)]")).toHaveLength(1);
  });
  it("gives paths and clear errors", () => {
    expect(queryJsonPath(store, "$..color")[0].path).toBe("$.store.bicycle.color");
    expect(formatJsonPath(["a b", 0, "it's"])).toBe("$['a b'][0]['it\\'s']");
    expect(() => queryJsonPath(store, "$.store[")).toThrow(/character/);
    expect(() => queryJsonPath(store, "$..book[?(@.price <)]")).toThrow(/Expected a value/);
  });
});

describe("sql inserts", () => {
  it("quotes identifiers and literals per dialect", () => {
    expect(quoteTable("app.users", "postgres")).toBe('"app"."users"');
    expect(quoteTable("users", "mysql")).toBe("`users`");
    expect(quoteTable("users", "mssql")).toBe("[users]");
    expect(sqlLiteral("O'Brien \\ x", "mysql")).toBe("'O''Brien \\\\ x'");
    expect(sqlLiteral("O'Brien \\ x", "postgres")).toBe("'O''Brien \\ x'");
    expect(sqlLiteral("café", "mssql")).toBe("N'café'");
    expect([sqlLiteral(true, "postgres"), sqlLiteral(true, "sqlite"), sqlLiteral(null, "mysql"), sqlLiteral({ a: 1 }, "postgres")]).toEqual(["TRUE", "1", "NULL", `'{"a":1}'`]);
  });
  it("infers column types", () => {
    expect(sqlColumnType([1, 2, null], "postgres")).toBe("INTEGER");
    expect(sqlColumnType([1.5, 2], "mysql")).toBe("DOUBLE");
    expect(sqlColumnType(["2024-01-01"], "postgres")).toBe("DATE");
    expect(sqlColumnType(["2024-01-01T10:00:00Z"], "mssql")).toBe("DATETIME2");
    expect(sqlColumnType(["a".repeat(300)], "mysql")).toBe("TEXT");
    expect(sqlColumnType([true], "mssql")).toBe("BIT");
  });
  it("builds batched inserts, upserts and transactions", () => {
    const rows = [[1, "a"], [2, "b"], [3, "c"]];
    const r = buildInserts(["id", "name"], rows, { table: "t", dialect: "postgres", batch: 2 });
    expect(r.statements).toBe(2);
    expect(r.sql).toBe(`INSERT INTO "t" ("id", "name") VALUES\n  (1, 'a'),\n  (2, 'b');\n\nINSERT INTO "t" ("id", "name") VALUES (3, 'c');`);
    expect(buildInserts(["id", "name"], [[1, "a"]], { table: "t", dialect: "postgres", conflict: "update", key: "id" }).sql).toBe(
      `INSERT INTO "t" ("id", "name") VALUES (1, 'a')\nON CONFLICT ("id") DO UPDATE SET "name" = EXCLUDED."name";`
    );
    expect(buildInserts(["id", "name"], [[1, "a"]], { table: "t", dialect: "mysql", conflict: "update", key: "id" }).sql).toContain("ON DUPLICATE KEY UPDATE `name` = VALUES(`name`)");
    expect(buildInserts(["id"], [[1]], { table: "t", dialect: "sqlite", conflict: "ignore" }).sql).toBe(`INSERT OR IGNORE INTO "t" ("id") VALUES (1);`);
    expect(buildInserts(["id"], [[1]], { table: "t", dialect: "mssql", conflict: "ignore", transaction: true }).note).toMatch(/MERGE/);
    expect(buildInserts(["id"], [[1]], { table: "t", dialect: "mysql", transaction: true }).sql).toMatch(/^START TRANSACTION;[\s\S]*COMMIT;$/);
    expect(() => buildInserts(["id"], [[1]], { table: "t", dialect: "postgres", conflict: "update" })).toThrow(/key column/);
    expect(buildInserts(["id", "n"], [[1, 2.5]], { table: "t", dialect: "postgres", create: true, key: "id" }).sql).toContain('CREATE TABLE IF NOT EXISTS "t" (\n  "id" INTEGER PRIMARY KEY,\n  "n" NUMERIC\n);');
  });
  it("reads JSON rows", () => {
    expect(jsonRows([{ a: 1 }, { b: 2 }])).toEqual({ columns: ["a", "b"], rows: [[1, null], [null, 2]] });
    expect(() => jsonRows([1, 2])).toThrow(/array of objects/);
    expect(() => jsonRows([])).toThrow(/empty/);
  });
});

describe("csv to sql", () => {
  it("parses CSV and TSV with quoted fields", () => {
    expect(parseDelimited('a,b\n1,"x, y"\n2,"line\nbreak"')).toEqual({ columns: ["a", "b"], rows: [["1", "x, y"], ["2", "line\nbreak"]] });
    expect(parseDelimited("a\tb\n1\t2").rows).toEqual([["1", "2"]]);
    expect(parseDelimited("x,x,\n1,2,3").columns).toEqual(["x", "x_2", "column_3"]);
    expect(parseDelimited("1,2", false).columns).toEqual(["column_1", "column_2"]);
  });
  it("types cells", () => {
    expect(["42", "-3.5", "007", "", "NULL", "true", "abc", "12345678901234567890"].map((c) => inferCell(c))).toEqual([42, -3.5, "007", null, null, true, "abc", "12345678901234567890"]);
  });
  it("produces SQL", async () => {
    const r = await runText("csv-to-sql", "id,name\n1,O'Brien\n2,", { create: false });
    expect(r.output).toBe(`INSERT INTO "people" ("id", "name") VALUES\n  (1, 'O''Brien'),\n  (2, NULL);`);
  });
});

describe("sql insert generator", () => {
  it("splits typed rows", () => {
    expect(splitRow('3, "Lin, Alan", , false')).toEqual(["3", "Lin, Alan", "", "false"]);
    expect(splitRow('a,"say ""hi""",')).toEqual(["a", 'say "hi"', ""]);
    expect(splitRow("1\tx, y\t")).toEqual(["1", "x, y", ""]);
  });
  it("builds from the form", async () => {
    const r = await runForm("sql-insert-generator");
    expect(r.code?.text).toContain(`INSERT INTO "customers" ("id", "name", "email", "active") VALUES\n  (1, 'Ada Lovelace', 'ada@example.com', TRUE),`);
    expect(r.code?.text).toContain(`(3, 'Lin, Alan', NULL, FALSE);`);
    expect(r.code?.text).toMatch(/^BEGIN;/);
    const up = await runForm("sql-insert-generator", { conflict: "update", dialect: "sqlite", transaction: false });
    expect(up.code?.text).toContain(`ON CONFLICT ("id") DO UPDATE SET "name" = excluded."name"`);
    expect((await runForm("sql-insert-generator", { rows: "1,2,3,4,5" })).error).toBe(true);
    expect((await runForm("sql-insert-generator", { columns: " " })).note).toMatch(/column names/);
  });
});

describe("sql in clause", () => {
  it("quotes, dedupes and chunks", () => {
    expect(sqlInClause("1\n2\n2\n3").sql).toBe("IN (1, 2, 3)");
    expect(sqlInClause("a, O'Neil ,'b'", { column: "name" }).sql).toBe("name IN ('a', 'O''Neil', 'b')");
    expect(sqlInClause("1,2,3", { quote: "always", unique: false }).sql).toBe("IN ('1', '2', '3')");
    expect(sqlInClause("1,2,3", { chunk: 2, column: "id" }).sql).toBe("(id IN (1, 2) OR id IN (3))");
    expect(sqlInClause("1,2", { multiline: true }).sql).toBe("IN (\n  1,\n  2\n)");
    expect(sqlInClause("x\nx").removed).toBe(1);
    expect(sqlInClause("").sql).toBe("");
  });
});

describe("sql minifier", () => {
  it("collapses code but not strings", () => {
    expect(minifySql("SELECT  a ,\n b  -- note\nFROM t\nWHERE x = 'a  -- b' AND y IN ( 1 , 2 ) ;")).toBe("SELECT a,b FROM t WHERE x = 'a  -- b' AND y IN(1,2);");
    expect(minifySql("SELECT /* c */ 1 /*+ INDEX(t) */")).toBe("SELECT 1 /*+ INDEX(t) */");
    expect(minifySql("SELECT 1 -- hi\n", true)).toBe("SELECT 1 /* hi */");
    expect(minifySql("SELECT $$ a  b $$, \"My  Col\"")).toBe('SELECT $$ a  b $$,"My  Col"');
  });
});

describe("html minifier", () => {
  it("minifies safely", () => {
    expect(minifyHtml("<div>\n  <p>Hello,   <b>world</b> !</p>\n  <!-- x -->\n</div>")).toBe("<div><p>Hello, <b>world</b> !</p></div>");
    expect(minifyHtml("<pre>  a\n  b </pre>\n<textarea> x  y </textarea>")).toBe("<pre>  a\n  b </pre><textarea> x  y </textarea>");
    expect(minifyHtml('<script type="text/javascript">\n  let a  =  1;\n</script>')).toBe("<script>\n  let a  =  1;\n</script>");
    expect(minifyHtml('<input  type="checkbox"   checked="checked" disabled=""  />')).toBe('<input type="checkbox" checked disabled/>');
    expect(minifyHtml("<!--[if IE]><p>x</p><![endif]--><!--! keep --><!-- drop -->")).toBe("<!--[if IE]><p>x</p><![endif]--><!--! keep -->");
    expect(minifyHtml("<p>a</p> <!-- c -->", { comments: false })).toBe("<p>a</p><!-- c -->");
  });
});

describe("xml formatter", () => {
  const x = '<?xml version="1.0"?><a x="1"><b>t</b><c/><d><e>1</e></d><!-- n --><f></f></a>';
  it("pretty-prints and minifies", () => {
    expect(formatXml(x)).toBe('<?xml version="1.0"?>\n<a x="1">\n  <b>t</b>\n  <c/>\n  <d>\n    <e>1</e>\n  </d>\n  <!-- n -->\n  <f></f>\n</a>');
    expect(formatXml("<a><b>x</b></a>", "\t")).toBe("<a>\n\t<b>x</b>\n</a>");
    expect(minifyXml(formatXml(x))).toBe('<?xml version="1.0"?><a x="1"><b>t</b><c/><d><e>1</e></d><f></f></a>');
    expect(minifyXml(x, true)).toContain("<!-- n -->");
    expect(formatXml("<a><![CDATA[ <x> ]]></a>")).toBe("<a><![CDATA[ <x> ]]></a>");
  });
  it("reports well-formedness errors with positions", () => {
    const err = (s: string) => {
      try {
        checkXml(s);
        return "ok";
      } catch (e) {
        return (e as Error).message;
      }
    };
    expect(err("<a>\n  <b></c>\n</a>")).toBe("Line 2, column 6: </c> doesn't match the open <b> from line 2.");
    expect(err("<a>")).toBe("Line 1, column 1: <a> is never closed.");
    expect(err("<a/><b/>")).toMatch(/second root/);
    expect(err("<a>fish & chips</a>")).toMatch(/column 9: A bare &/);
    expect(err('<a x="1" x="2"/>')).toMatch(/appears twice/);
    expect(err("<a x=1/>")).toMatch(/in quotes/);
    expect(err("<a>1 < 2</a>")).toMatch(/must start a tag/);
    expect(err("hello<a/>")).toMatch(/outside the root/);
    expect(err(' <?xml version="1.0"?><a/>')).toMatch(/very first/);
    expect(err('<?xml version="1.0"?>\n<a/>')).toBe("ok");
    expect(err("<a><!-- a -- b --></a>")).toMatch(/-- is not allowed/);
    expect(new XmlError("x", 1, 2).line).toBe(1);
  });
});

describe("xml validator", () => {
  it("its sample is well-formed and a typo is caught", async () => {
    const sample = (SPECS["xml-validator"] as TextToolSpec).sample;
    expect((await runText("xml-validator", sample)).output).toMatch(/^Well-formed XML/);
    expect((await runText("xml-validator", sample.replace("</body>", "</bodyy>"))).note).toMatch(/<\/bodyy> doesn't match the open <body>/);
  });
  it("summarises valid XML", () => {
    const r = xmlReport('<a x="1"><b><c/></b></a>');
    expect(r.ok).toBe(true);
    expect(r.summary).toEqual({ root: "a", elements: 3, attributes: 1, depth: 3 });
  });
  it("shows the line with a caret", () => {
    const r = xmlReport("<a>\n  <b>x</c>\n</a>");
    expect(r.ok).toBe(false);
    expect(r.message).toBe("Line 2, column 7: </c> doesn't match the open <b> from line 2.");
    expect(r.text).toBe("1 | <a>\n2 |   <b>x</c>\n  |       ^\n3 | </a>");
  });
});

describe("regex match extractor", () => {
  const text = "a1 b22 c333 b22";
  it("compiles plain patterns and literals", () => {
    expect(compileRegex("\\d+").flags).toBe("g");
    expect(compileRegex("/x/im").flags).toBe("gim");
    expect(() => compileRegex("(")).toThrow(/isn't a valid regular expression/);
    expect(() => compileRegex("")).toThrow(/Type a regular expression/);
    expect(groupCount(/(a)(?:b)(?<c>c)/)).toBe(2);
  });
  it("extracts matches, groups and named groups", () => {
    expect(extractRegexMatches(text, compileRegex("[a-z](\\d+)")).values).toEqual(["a1", "b22", "c333", "b22"]);
    expect(extractRegexMatches(text, compileRegex("([a-z])(\\d+)"), "group", 2, true).values).toEqual(["1", "22", "333"]);
    expect(extractRegexMatches(text, compileRegex("([a-z])(\\d+)"), "groups").values[0]).toBe("a\t1");
    expect(extractRegexMatches("2024-05", compileRegex("(?<y>\\d{4})-(?<m>\\d\\d)"), "named").values).toEqual(['{"y":"2024","m":"05"}']);
    expect(() => extractRegexMatches(text, compileRegex("\\d"), "group", 1)).toThrow(/no \( \) groups/);
    expect(() => extractRegexMatches(text, compileRegex("(\\d)"), "group", 3)).toThrow(/from 1 to 1/);
    expect(extractRegexMatches("aaaa", compileRegex("a"), "match", 1, false, 2)).toEqual({ values: ["a", "a"], total: 2, truncated: true });
  });
  it("runs the sample", async () => {
    expect((await runText("regex-match-extractor", (SPECS["regex-match-extractor"] as TextToolSpec).sample)).output).toBe("1042\t19.50\n1043\t7.25\n1042\t19.50");
  });
});

describe("regex splitter", () => {
  it("splits like String.split, with trim and empty options", () => {
    expect(regexSplit("a, b;;c", /[,;]/g)).toEqual(["a", " b", "", "c"]);
    expect(regexSplit("a, b;;c", /[,;]/g, { trim: true, removeEmpty: true })).toEqual(["a", "b", "c"]);
    expect(regexSplit("1+2-3", /([+-])/g, { keepGroups: true })).toEqual(["1", "+", "2", "-", "3"]);
    expect(regexSplit("abc", /(?:)/g)).toEqual("abc".split(""));
    expect(regexSplit("a b", /x/g)).toEqual(["a b"]);
  });
  it("runs the sample", async () => {
    expect((await runText("regex-splitter", (SPECS["regex-splitter"] as TextToolSpec).sample)).output).toBe("apples\noranges\nbananas\nkiwis\npears");
  });
});

describe("regex library", () => {
  it("every pattern matches its examples and rejects its counter-examples", () => {
    const ids = new Set<string>();
    for (const e of REGEX_LIBRARY) {
      expect(ids.has(e.id), e.id).toBe(false);
      ids.add(e.id);
      const re = new RegExp(e.pattern, e.flags.replace("g", ""));
      for (const m of e.matches) expect(re.test(m), `${e.id} should match ${m}`).toBe(true);
      for (const f of e.fails) expect(re.test(f), `${e.id} should not match ${f}`).toBe(false);
    }
    expect(REGEX_LIBRARY.length).toBeGreaterThanOrEqual(25);
  });
});

describe("url parser", () => {
  it("parses with or without a scheme", () => {
    expect(parseUrlLoose("example.com/a").assumed).toBe(true);
    expect(parseUrlLoose("localhost:3000/x").url.port).toBe("3000");
    expect(parseUrlLoose("mailto:a@b.co").url.protocol).toBe("mailto:");
    expect(() => parseUrlLoose("not a url")).toThrow(/doesn't look like a URL/);
  });
  it("breaks a URL into decoded parts", () => {
    const rows = urlBreakdown(new URL("https://u:p%24@ex.com/a%20b?x=1&y=two+words&flag#top"));
    const get = (l: string) => rows.find((r) => r.label === l)?.value;
    expect(get("Password")).toBe("p$");
    expect(get("Port")).toBe("443 (default)");
    expect(get("Path")).toBe("/a b");
    expect(get("?y")).toBe("two words");
    expect(get("?flag")).toBe("");
    expect(get("Fragment")).toBe("top");
    expect(get("Origin")).toBe("https://ex.com");
  });
});

describe("url cleaner", () => {
  it("filters query strings without re-encoding", () => {
    expect(filterQueryString("https://a.com/p?x=a%2Cb&utm_source=n&q=a+b#h", (k) => k.startsWith("utm_"))).toEqual({ url: "https://a.com/p?x=a%2Cb&q=a+b#h", removed: ["utm_source"] });
    expect(filterQueryString("https://a.com/p?utm_source=n#h", () => true).url).toBe("https://a.com/p#h");
    expect(filterQueryString("https://a.com/p", () => true).removed).toEqual([]);
  });
  it("cleans common tracking", () => {
    expect(cleanUrl("https://shop.com/x?color=red&utm_source=n&fbclid=1&gclid=2").url).toBe("https://shop.com/x?color=red");
    expect(cleanUrl("https://www.youtube.com/watch?v=abc&si=x&feature=shared").url).toBe("https://www.youtube.com/watch?v=abc");
    expect(cleanUrl("https://example.com/?feature=dark&si=1").url).toBe("https://example.com/?feature=dark&si=1");
    expect(cleanUrl("https://www.google.com/url?q=https://example.org/a%3Fid%3D7%26utm_campaign%3Ds&sa=D")).toEqual({ url: "https://example.org/a?id=7", removed: ["utm_campaign"], unwrapped: true });
    expect(cleanUrl("https://www.amazon.co.uk/Some-Title/dp/B07XYZ1234/ref=sr_1_3?keywords=x&qid=1").url).toBe("https://www.amazon.co.uk/dp/B07XYZ1234");
    expect(cleanUrl("https://blog.com/a?ref=hn").url).toBe("https://blog.com/a?ref=hn");
    expect(cleanUrl("https://blog.com/a?ref=hn", { referral: true }).url).toBe("https://blog.com/a");
  });
  it("cleans the sample line by line", async () => {
    const r = await runText("url-cleaner", (SPECS["url-cleaner"] as TextToolSpec).sample);
    expect(r.output.split("\n")).toEqual([
      "https://shop.example.com/shoes?color=red",
      "https://www.youtube.com/watch?v=dQw4w9WgXcQ",
      "https://example.org/article?id=7",
      "https://www.amazon.com/dp/B07XYZ1234",
    ]);
  });
});

describe("utm cleaner", () => {
  it("removes utm tags inside text", () => {
    expect(stripUtm("See https://a.com/x?utm_source=n&id=3, and (https://b.com/?utm_medium=e#top).")).toEqual({ output: "See https://a.com/x?id=3, and (https://b.com/#top).", removed: 2, links: 2 });
    expect(stripUtm("no links here").removed).toBe(0);
  });
});

describe("utm builder", () => {
  it("adds, replaces and normalises UTM tags", () => {
    expect(buildUtmUrl("https://ex.com/p", { utm_source: "News Letter", utm_medium: "Email", utm_campaign: "" })).toBe("https://ex.com/p?utm_source=news_letter&utm_medium=email");
    expect(buildUtmUrl("ex.com/p?id=1&utm_source=old#faq", { utm_source: "x" }, { lower: false, spaces: "-" })).toBe("https://ex.com/p?id=1&utm_source=x#faq");
    expect(buildUtmUrl("https://ex.com", { utm_campaign: "a b&c" }, { spaces: "%20" })).toBe("https://ex.com/?utm_campaign=a%20b%26c");
  });
  it("warns about missing core fields", async () => {
    expect((await runForm("utm-builder")).code?.text).toBe("https://example.com/pricing?utm_source=newsletter&utm_medium=email&utm_campaign=spring_sale");
    expect((await runForm("utm-builder", { medium: "" })).note).toMatch(/Add medium/);
  });
});

describe("query string builder", () => {
  it("builds encoded query strings", () => {
    expect(buildQueryString("q = a b\ncat = x&y\nflag\nempty =")).toBe("?q=a%20b&cat=x%26y&flag&empty=");
    expect(buildQueryString("b=2\na=1\nc=", { plus: true, prefix: false, skipEmpty: true, sort: true })).toBe("a=1&b=2");
    expect(buildQueryString("q=a b", { plus: true })).toBe("?q=a+b");
    expect(buildQueryString("")).toBe("");
  });
  it("reads them back", () => {
    expect(parseQueryString("https://x.com/s?q=a+b&cat=x%26y&flag#top")).toEqual([["q", "a b"], ["cat", "x&y"], ["flag", null]]);
    const lines = "q = coffee grinder\ntime = 10:30";
    expect(parseQueryString(buildQueryString(lines)).map(([k, v]) => `${k} = ${v}`).join("\n")).toBe(lines);
  });
});

describe("github url parser", () => {
  it("reads every kind of GitHub link", () => {
    expect(parseGitHubUrl("https://github.com/vercel/next.js/blob/canary/packages/next/package.json")).toEqual({ owner: "vercel", repo: "next.js", kind: "blob", ref: "canary", path: "packages/next/package.json" });
    expect(parseGitHubUrl("git@github.com:owner/repo.git")).toEqual({ owner: "owner", repo: "repo", kind: "repo" });
    expect(parseGitHubUrl("github.com/o/r.git")).toEqual({ owner: "o", repo: "r", kind: "repo" });
    expect(parseGitHubUrl("https://raw.githubusercontent.com/o/r/refs/heads/main/a/b.txt")).toEqual({ owner: "o", repo: "r", kind: "raw", ref: "main", path: "a/b.txt" });
    expect(parseGitHubUrl("https://github.com/o/r/pull/42").number).toBe("42");
    expect(parseGitHubUrl("https://github.com/o/r/releases/tag/v1.2.0")).toMatchObject({ kind: "release", ref: "v1.2.0" });
    expect(parseGitHubUrl("https://github.com/o/r/archive/refs/heads/dev.zip").ref).toBe("dev");
    expect(() => parseGitHubUrl("https://gitlab.com/o/r")).toThrow(/isn't a github.com link/);
  });
  it("builds links", () => {
    const rows = gitHubLinks(parseGitHubUrl("https://github.com/o/r/blob/main/src/a.ts"));
    const get = (l: string) => rows.find((r) => r.label === l)?.value;
    expect(get("Raw file")).toBe("https://raw.githubusercontent.com/o/r/main/src/a.ts");
    expect(get("CDN (jsDelivr)")).toBe("https://cdn.jsdelivr.net/gh/o/r@main/src/a.ts");
    expect(get("Download ZIP")).toBe("https://github.com/o/r/archive/main.zip");
    expect(gitHubLinks(parseGitHubUrl("github.com/o/r")).find((r) => r.label === "Download ZIP")?.value).toBe("https://github.com/o/r/archive/HEAD.zip");
  });
});

describe("user agent parser", () => {
  const ua = (s: string) => parseUserAgent(s);
  it("reads desktop browsers", () => {
    expect(ua("Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36")).toMatchObject({ browser: "Chrome", version: "131.0.0.0", engine: "Blink", os: "Windows", osVersion: "10 or 11", device: "Desktop" });
    expect(ua("Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36 Edg/126.0.2592.87")).toMatchObject({ browser: "Microsoft Edge", version: "126.0.2592.87" });
    expect(ua("Mozilla/5.0 (Macintosh; Intel Mac OS X 14.5; rv:127.0) Gecko/20100101 Firefox/127.0")).toMatchObject({ browser: "Firefox", version: "127.0", engine: "Gecko", os: "macOS", osVersion: "14.5", device: "Desktop" });
    expect(ua("Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Safari/605.1.15")).toMatchObject({ browser: "Safari", version: "17.5", engine: "WebKit" });
  });
  it("reads phones and tablets", () => {
    expect(ua("Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1")).toMatchObject({ browser: "Safari", os: "iOS", osVersion: "17.5", device: "Phone", vendor: "Apple" });
    expect(ua("Mozilla/5.0 (Linux; Android 14; SM-S918B) AppleWebKit/537.36 (KHTML, like Gecko) SamsungBrowser/25.0 Chrome/121.0.0.0 Mobile Safari/537.36")).toMatchObject({ browser: "Samsung Internet", version: "25.0", engine: "Blink", os: "Android", osVersion: "14", device: "Phone", vendor: "Samsung", model: "SM-S918B" });
    expect(ua("Mozilla/5.0 (iPad; CPU OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/126.0.6478.54 Mobile/15E148 Safari/604.1")).toMatchObject({ browser: "Chrome", engine: "WebKit", os: "iPadOS", device: "Tablet" });
    expect(ua("Mozilla/5.0 (Linux; Android 13; Pixel 7 Build/TQ3A.230805.001) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Mobile Safari/537.36")).toMatchObject({ vendor: "Google", model: "Pixel 7" });
    expect(ua("Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/125.0.0.0 Mobile Safari/537.36").model).toBeUndefined();
  });
  it("recognises bots and HTTP clients", () => {
    expect(ua("Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)")).toMatchObject({ browser: "Googlebot", version: "2.1", device: "Bot" });
    expect(ua("Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko; compatible; GPTBot/1.2; +https://openai.com/gptbot)")).toMatchObject({ browser: "GPTBot (OpenAI)", device: "Bot" });
    expect(ua("curl/8.5.0")).toMatchObject({ browser: "curl", version: "8.5.0", device: "Script or HTTP client" });
    expect(() => ua("  ")).toThrow(/Paste/);
  });
});

describe("mime lookup", () => {
  it("looks up both ways", () => {
    expect(mimeLookup("photo.WEBP").results).toEqual(["image/webp"]);
    expect(mimeLookup(".docx").results[0]).toMatch(/wordprocessingml/);
    expect(mimeLookup("text/html; charset=utf-8").results).toEqual([".html", ".htm"]);
    expect(mimeLookup("image/*").results.length).toBeGreaterThan(10);
    expect(mimeLookup("xyz").results).toEqual([]);
    expect(MIME_BY_EXT.js).toBe("text/javascript");
    expect(Object.values(MIME_BY_EXT).every((m) => /^[a-z]+\/[\w.+-]+$/.test(m))).toBe(true);
  });
});

describe("http status reference", () => {
  it("has every standard code once, grouped", () => {
    const codes = HTTP_STATUS.map((s) => Number(s.key));
    expect(new Set(codes).size).toBe(codes.length);
    for (const c of [100, 103, 200, 204, 206, 301, 302, 304, 307, 308, 400, 401, 403, 404, 409, 418, 422, 429, 451, 500, 502, 503, 504, 511]) expect(codes).toContain(c);
    expect(HTTP_STATUS.every((s) => s.title && s.desc && s.group.startsWith(s.key[0]))).toBe(true);
    expect(codes).toEqual([...codes].sort((a, b) => a - b));
  });
});

describe("http headers reference", () => {
  it("has unique headers with examples that start with the header name", () => {
    const names = HTTP_HEADERS.map((h) => h.key.toLowerCase());
    expect(new Set(names).size).toBe(names.length);
    expect(HTTP_HEADERS.length).toBeGreaterThanOrEqual(45);
    for (const h of HTTP_HEADERS) expect(h.example?.startsWith(h.key + ": "), h.key).toBe(true);
  });
});

describe("ipv4 subnets", () => {
  it("parses addresses strictly", () => {
    expect(parseIPv4("192.168.1.10")).toBe(3232235786);
    expect(ipv4ToString(3232235786)).toBe("192.168.1.10");
    expect(() => parseIPv4("192.168.01.1")).toThrow(/leading zero/);
    expect(() => parseIPv4("256.1.1.1")).toThrow(/bigger than 255/);
    expect(() => parseIPv4("1.2.3")).toThrow(/isn't an IPv4/);
  });
  it("reads prefixes and masks", () => {
    expect(parseIPv4Cidr("10.0.0.5 255.255.0.0").prefix).toBe(16);
    expect(parseIPv4Cidr("10.0.0.5").prefix).toBe(32);
    expect(prefixFromMask(0)).toBe(0);
    expect(maskOf(0)).toBe(0);
    expect(() => prefixFromMask(parseIPv4("255.0.255.0"))).toThrow(/contiguous/);
    expect(() => parseIPv4Cidr("1.2.3.4/33")).toThrow(/too long/);
  });
  it("computes subnet ranges", () => {
    const s = subnetInfo(parseIPv4("192.168.10.37"), 26);
    expect([s.network, s.first, s.last, s.broadcast].map(ipv4ToString)).toEqual(["192.168.10.0", "192.168.10.1", "192.168.10.62", "192.168.10.63"]);
    expect([s.hosts, s.size, ipv4ToString(s.wildcard)]).toEqual([62, 64, "0.0.0.63"]);
    expect(subnetInfo(parseIPv4("10.0.0.0"), 31).hosts).toBe(2);
    expect(subnetInfo(parseIPv4("10.0.0.9"), 32)).toMatchObject({ hosts: 1, size: 1 });
    expect(subnetInfo(parseIPv4("8.8.8.8"), 0).size).toBe(4294967296);
  });
  it("labels address types", () => {
    expect(["10.1.2.3", "172.20.0.1", "172.32.0.1", "100.64.1.1", "127.0.0.1", "203.0.113.9", "224.0.0.251", "255.255.255.255"].map((a) => ipv4Scope(parseIPv4(a)))).toEqual([
      "Private (RFC 1918)",
      "Private (RFC 1918)",
      "Public",
      "Carrier-grade NAT (RFC 6598)",
      "Loopback",
      "Documentation (TEST-NET-3)",
      "Multicast",
      "Broadcast",
    ]);
  });
  it("shows the binary split", async () => {
    const r = await runForm("subnet-calculator", { cidr: "192.168.1.10/24" });
    expect(r.table?.rows[1][1]).toBe("11111111.11111111.11111111 | 00000000");
  });
});

describe("cidr splitter", () => {
  it("splits evenly", () => {
    const r = splitCidr(parseIPv4("10.20.0.0"), 16, 18);
    expect(r.total).toBe(4);
    expect(r.subnets.map((s) => ipv4ToString(s.network))).toEqual(["10.20.0.0", "10.20.64.0", "10.20.128.0", "10.20.192.0"]);
    expect(splitCidr(parseIPv4("10.0.0.0"), 8, 24, 10)).toMatchObject({ total: 65536 });
    expect(() => splitCidr(parseIPv4("10.0.0.0"), 24, 24)).toThrow(/longer than \/24/);
  });
  it("rounds counts up to powers of two", async () => {
    const r = await runForm("cidr-splitter", { count: 3 });
    expect(r.table?.rows).toHaveLength(4);
    expect(r.note).toMatch(/isn't a power of two/);
  });
});

describe("ip range to cidr", () => {
  it("covers ranges exactly with the fewest blocks", () => {
    expect(rangeToCidrs(parseIPv4("10.0.0.0"), parseIPv4("10.0.3.255"))).toEqual(["10.0.0.0/22"]);
    expect(rangeToCidrs(parseIPv4("192.168.1.10"), parseIPv4("192.168.1.20"))).toEqual(["192.168.1.10/31", "192.168.1.12/30", "192.168.1.16/30", "192.168.1.20/32"]);
    expect(rangeToCidrs(parseIPv4("0.0.0.0"), parseIPv4("255.255.255.255"))).toEqual(["0.0.0.0/0"]);
    expect(rangeToCidrs(parseIPv4("1.2.3.4"), parseIPv4("1.2.3.4"))).toEqual(["1.2.3.4/32"]);
    expect(() => rangeToCidrs(2, 1)).toThrow(/after the last/);
  });
  it("expands CIDR lines", async () => {
    expect((await runText("ip-range-to-cidr", "172.16.0.0/22")).output).toBe("# 172.16.0.0/22\n172.16.0.0 - 172.16.3.255");
  });
});

describe("ip converter", () => {
  it("reads any form", () => {
    for (const f of ["192.168.1.10", "3232235786", "0xC0A8010A", "11000000101010000000000100001010", "11000000.10101000.00000001.00001010", "::ffff:192.168.1.10", "::ffff:c0a8:10a"]) expect(anyToIPv4(f), f).toBe(3232235786);
    expect(() => anyToIPv4("4294967296")).toThrow(/Couldn't read/);
  });
  it("writes every form", () => {
    const get = (l: string) => ipv4Forms(3232235786).find((r) => r.label === l)?.value;
    expect(get("Hex")).toBe("0xC0A8010A");
    expect(get("Dotted octal")).toBe("0300.0250.01.012");
    expect(get("IPv4-mapped IPv6 (hex)")).toBe("::ffff:c0a8:10a");
    expect(get("6to4 prefix")).toBe("2002:c0a8:010a::/48");
    expect(get("Reverse DNS")).toBe("10.1.168.192.in-addr.arpa");
  });
});

describe("ipv6", () => {
  it("parses and compresses (RFC 5952)", () => {
    const c = (s: string) => compressIPv6(parseIPv6(s));
    expect(c("2001:0DB8:0000:0000:0008:0800:200C:417A")).toBe("2001:db8::8:800:200c:417a");
    expect(c("2001:db8:0:0:1:0:0:1")).toBe("2001:db8::1:0:0:1");
    expect(c("2001:db8:0:1:1:1:1:1")).toBe("2001:db8:0:1:1:1:1:1");
    expect(c("0:0:0:0:0:0:0:0")).toBe("::");
    expect(c("::1")).toBe("::1");
    expect(c("fe80::1%eth0")).toBe("fe80::1");
    expect(c("[::ffff:192.0.2.1]")).toBe("::ffff:192.0.2.1");
    expect(expandIPv6(parseIPv6("2001:db8::1"))).toBe("2001:0db8:0000:0000:0000:0000:0000:0001");
    expect(() => parseIPv6("2001:db8:::1")).toThrow();
    expect(() => parseIPv6("1:2:3")).toThrow(/8 groups/);
    expect(() => parseIPv6("12345::")).toThrow(/1 to 4 hex digits/);
  });
  it("labels and analyses prefixes", () => {
    expect(["fe80::1", "fd12:3456::1", "2001:db8::5", "2606:4700::1111", "ff02::1", "::1"].map((a) => ipv6Scope(parseIPv6(a)))).toEqual(["Link-local", "Unique local (private)", "Documentation", "Global unicast (public)", "Multicast", "Loopback"]);
    const get = (l: string) => ipv6Info("2001:db8:abcd:12::99/48").find((r) => r.label === l)?.value;
    expect(get("Network")).toBe("2001:db8:abcd::/48");
    expect(get("Last address")).toBe("2001:db8:abcd:ffff:ffff:ffff:ffff:ffff");
    expect(get("/64 subnets")).toBe("65,536");
    expect(get("Reverse DNS")).toMatch(/^9\.9\.0\.0\..*\.8\.b\.d\.0\.1\.0\.0\.2\.ip6\.arpa$/);
    expect(() => ipv6Info("::1/129")).toThrow(/too long/);
  });
});

describe("chmod", () => {
  it("converts between octal and symbolic", () => {
    expect(toSymbolicMode(parseOctalMode("755"))).toBe("rwxr-xr-x");
    expect(toSymbolicMode(parseOctalMode("0644"))).toBe("rw-r--r--");
    expect(toSymbolicMode(parseOctalMode("4755"))).toBe("rwsr-xr-x");
    expect(toSymbolicMode(parseOctalMode("1777"))).toBe("rwxrwxrwt");
    expect(toSymbolicMode(parseOctalMode("2640"))).toBe("rw-r-S---");
    for (const m of ["000", "644", "755", "4755", "2775", "1777", "7777", "0600"]) expect(formatOctalMode(parseSymbolicMode(toSymbolicMode(parseOctalMode(m)))), m).toBe(formatOctalMode(parseOctalMode(m)));
    expect(parseSymbolicMode("-rwxr-xr-x")).toBe(0o755);
    expect(() => parseOctalMode("789")).toThrow(/octal mode/);
    expect(() => parseSymbolicMode("rwxrwx")).toThrow(/9 characters/);
  });
  it("builds chmod arguments, descriptions and umask", () => {
    expect(chmodSymbolicArg(0o755)).toBe("u=rwx,g=rx,o=rx");
    expect(chmodSymbolicArg(0o4750)).toBe("u=rwx,g=rx,o=,u+s");
    expect(describeMode(0o640)).toBe("Owner can read and write; group can read; others can do nothing.");
    expect(describeMode(0o755)).toBe("Owner can read, write and run; group can read and run; others can read and run.");
    expect(umaskFor(0o755)).toBe("022");
    expect(umaskFor(0o644, "file")).toBe("022");
    expect(umaskFor(0o600, "file")).toBe("066");
    expect(umaskFor(0o755, "file")).toBeNull();
    expect(umaskFor(0o644)).toBe("133");
    expect(formatOctalMode(0o4755)).toBe("4755");
  });
});

describe("request model and curl", () => {
  it("reads headers and form fields", () => {
    expect(parseHeaderLines("Accept: a\nX-Url: https://x")).toEqual([["Accept", "a"], ["X-Url", "https://x"]]);
    expect(() => parseHeaderLines("broken")).toThrow(/isn't a header/);
    expect(parseFormFields("a=1&b=two+words&c=%26")).toEqual([["a", "1"], ["b", "two words"], ["c", "&"]]);
    expect(parseFormFields("name = Ada\nnote = a=b")).toEqual([["name", "Ada"], ["note", "a=b"]]);
  });
  it("builds requests from the form", () => {
    const r = requestFromForm({ method: "post", url: "api.x.com/a", headers: "", bodyKind: "json", body: '{"a":1}', auth: "bearer", token: "T" });
    expect(r).toMatchObject({ method: "POST", url: "https://api.x.com/a", bodyKind: "json", body: '{"a":1}' });
    expect(r.headers).toEqual([["Authorization", "Bearer T"], ["Content-Type", "application/json"]]);
    expect(requestFromForm({ method: "GET", url: "https://x.com", bodyKind: "json", body: "{}" }).notes[0]).toMatch(/don't send a body/);
    expect(requestFromForm({ method: "POST", url: "https://x.com", bodyKind: "json", body: "{oops" }).notes[0]).toMatch(/isn't valid JSON/);
  });
  it("writes curl commands", () => {
    const r = requestFromForm({ method: "POST", url: "https://x.com/a?b=1&c=2", headers: "Accept: application/json", bodyKind: "json", body: `{"n":"it's"}`, auth: "basic", user: "ada", pass: "p@ss word" });
    expect(toCurl(r, false)).toBe(`curl 'https://x.com/a?b=1&c=2' -H 'Accept: application/json' -H 'Content-Type: application/json' -u 'ada:p@ss word' --data-raw '{"n":"it'\\''s"}'`);
    expect(toCurl(requestFromForm({ method: "DELETE", url: "https://x.com/1" }), false)).toBe("curl -X DELETE https://x.com/1");
    expect(toCurl(requestFromForm({ method: "HEAD", url: "https://x.com" }), false)).toBe("curl -I https://x.com/");
    expect(toCurl(requestFromForm({ method: "PUT", url: "https://x.com", bodyKind: "form", body: "a=1\nb = two words" }), false)).toBe("curl -X PUT https://x.com/ -H 'Content-Type: application/x-www-form-urlencoded' --data-urlencode a=1 --data-urlencode 'b=two words'");
    expect(toCurl(requestFromForm({ method: "POST", url: "https://x.com", bodyKind: "multipart", body: "file=@photo.jpg\nname=Ada" }), false)).toBe("curl https://x.com/ -F file=@photo.jpg -F name=Ada");
  });
});

describe("fetch generator", () => {
  it("writes fetch code", () => {
    const r = requestFromForm({ method: "POST", url: "https://x.com/a", headers: "X-Id: 1", bodyKind: "json", body: '{"a":[1,2]}', auth: "basic", user: "u", pass: "p" });
    expect(toFetch(r)).toBe(
      'const response = await fetch("https://x.com/a", {\n  method: "POST",\n  headers: {\n    "X-Id": "1",\n    "Content-Type": "application/json",\n    Authorization: "Basic " + btoa("u:p"),\n  },\n  body: JSON.stringify({\n    "a": [\n      1,\n      2\n    ]\n  }),\n});\n\nif (!response.ok) throw new Error(`HTTP ${response.status}`);\nconst data = await response.json();\nconsole.log(data);'
    );
    expect(toFetch(requestFromForm({ method: "GET", url: "https://x.com" }))).toMatch(/^const response = await fetch\("https:\/\/x.com\/"\);/);
    expect(toFetch(requestFromForm({ method: "POST", url: "https://x.com", bodyKind: "multipart", body: "name=Ada" }))).toMatch(/^const form = new FormData\(\);\nform.append\("name", "Ada"\);/);
    expect(toFetch(requestFromForm({ method: "GET", url: "https://x.com" }), "then")).toContain(".then((data) => console.log(data))");
  });
  it("produces code that parses", () => {
    const code = toFetch(requestFromForm({ method: "PUT", url: "https://x.com", bodyKind: "form", body: "a=1\nb=2", headers: "Accept: application/json" }));
    expect(() => new Function(`return (async () => { ${code} });`)).not.toThrow();
  });
});

describe("axios generator", () => {
  it("writes an axios config", () => {
    const code = toAxios(requestFromForm({ method: "PATCH", url: "https://x.com/1", bodyKind: "json", body: '{"done":true}', auth: "basic", user: "u", pass: "p" }));
    expect(code).toBe('import axios from "axios";\n\nconst { data } = await axios({\n  method: "patch",\n  url: "https://x.com/1",\n  headers: {\n    "Content-Type": "application/json",\n  },\n  data: {\n    "done": true\n  },\n  auth: { username: "u", password: "p" },\n});\nconsole.log(data);');
    expect(() => new Function(`return (async () => { ${code.replace(/^import .*$/m, "const axios = () => ({});")} });`)).not.toThrow();
  });
});

describe("httpie generator", () => {
  it("writes httpie commands", () => {
    expect(toHttpie(requestFromForm({ method: "POST", url: "https://x.com/a", headers: "X-Id: 1", bodyKind: "json", body: '{"name":"Ada L","age":36,"ok":true}', auth: "bearer", token: "T" }))).toBe("http POST https://x.com/a X-Id:1 'Authorization:Bearer T' 'name=Ada L' age:=36 ok:=true");
    expect(toHttpie(requestFromForm({ method: "POST", url: "https://x.com", bodyKind: "json", body: '{"a":{"b":1}}' }))).toBe(`http POST https://x.com/ --raw '{"a":{"b":1}}'`);
    expect(toHttpie(requestFromForm({ method: "POST", url: "https://x.com", bodyKind: "form", body: "a=1" }))).toBe("http --form POST https://x.com/ a=1");
    expect(toHttpie(requestFromForm({ method: "GET", url: "https://x.com/?q=1", auth: "basic", user: "u", pass: "p" }))).toBe("http 'https://x.com/?q=1' -a u:p");
  });
});

describe("curl converter", () => {
  it("splits shell words", () => {
    expect(shellSplit(`curl 'a b' "c \\"d\\" $x" e\\ f $'g\\nh' \\\n -X`)).toEqual(["curl", "a b", 'c "d" $x', "e f", "g\nh", "-X"]);
    expect(() => shellSplit("curl 'open")).toThrow(/never closed/);
  });
  it("parses curl commands", () => {
    const r = parseCurl(`curl -sSL -X PUT 'https://x.com/a' -H 'Content-Type: application/json' -H "X-Id: 7" --data-raw '{"a":1}' -u ada:pw --compressed -k`);
    expect(r).toMatchObject({ method: "PUT", url: "https://x.com/a", bodyKind: "json", body: '{"a":1}', basic: ["ada", "pw"] });
    expect(r.headers).toEqual([["Content-Type", "application/json"], ["X-Id", "7"]]);
    expect(r.notes.join(" ")).toMatch(/-k/);
    expect(parseCurl("curl https://x.com -d a=1 -d b=2")).toMatchObject({ method: "POST", bodyKind: "form", fields: [["a", "1"], ["b", "2"]] });
    expect(parseCurl("curl -G https://x.com/s --data-urlencode 'q=a b'").url).toBe("https://x.com/s?q=a%20b");
    expect(parseCurl("curl -F file=@a.png -F name=x https://x.com/u")).toMatchObject({ method: "POST", bodyKind: "multipart", fields: [["file", "@a.png"], ["name", "x"]] });
    expect(parseCurl("curl -I example.com")).toMatchObject({ method: "HEAD", url: "http://example.com" });
    expect(parseCurl("curl --json '{\"a\":1}' https://x.com").headers).toEqual([["Content-Type", "application/json"], ["Accept", "application/json"]]);
    expect(parseCurl("curl -XPOST https://x.com -A bot -b 's=1'")).toMatchObject({ method: "POST", headers: [["User-Agent", "bot"], ["Cookie", "s=1"]] });
    expect(() => parseCurl("wget x")).toThrow(/starts with curl/);
    expect(() => parseCurl("curl -s")).toThrow(/no URL/);
  });
  it("writes Python, Go and PHP", () => {
    const r = parseCurl(`curl https://x.com/a -H 'Accept: application/json' --json '{"n":null,"ok":true,"l":[1]}' -u u:p`);
    expect(toPython(r)).toBe(
      'import requests\n\nheaders = {\n    "Accept": "application/json",\n    "Content-Type": "application/json",\n}\n\njson_data = {\n    "n": None,\n    "ok": True,\n    "l": [\n        1,\n    ],\n}\n\nresponse = requests.post("https://x.com/a", headers=headers, json=json_data, auth=("u", "p"))\nresponse.raise_for_status()\nprint(response.json())'
    );
    const go = toGo(r);
    expect(go).toContain('req, err := http.NewRequest("POST", "https://x.com/a", body)');
    expect(go).toContain('body := strings.NewReader(`{"n":null,"ok":true,"l":[1]}`)');
    expect(go).toContain('req.SetBasicAuth("u", "p")');
    const p = toPhp(parseCurl(`curl -X DELETE 'https://x.com/it'"'"'s'`));
    expect(p).toContain("curl_init('https://x.com/it\\'s')");
    expect(p).toContain("CURLOPT_CUSTOMREQUEST => 'DELETE',");
  });
  it("converts the sample to every target", async () => {
    const sample = (SPECS["curl-converter"] as TextToolSpec).sample;
    for (const target of ["fetch", "axios", "python", "go", "php", "httpie"]) {
      const r = await runText("curl-converter", sample, { target });
      expect(r.error, target).toBeFalsy();
      expect(r.output, target).toContain("api.example.com/v1/orders");
    }
  });
});

describe("conventional commit", () => {
  it("builds messages with scope, body, breaking note and refs", () => {
    const r = buildCommit({ type: "feat", scope: "api", description: "add currency to orders", body: "Orders now carry a currency.", breaking: true, breakingNote: "currency is required", refs: "Closes #12, PROJ-7" });
    expect(r.message).toBe("feat(api)!: add currency to orders\n\nOrders now carry a currency.\n\nBREAKING CHANGE: currency is required\nCloses #12\nRefs: PROJ-7");
    expect(buildCommit({ type: "fix", description: "handle empty cart" }).message).toBe("fix: handle empty cart");
    expect(() => buildCommit({ type: "fix", description: " " })).toThrow(/short description/);
  });
  it("warns about common mistakes", () => {
    const w = buildCommit({ type: "fix", description: "Fixed the login bug." }).warnings.join(" ");
    expect(w).toMatch(/full stop/);
    expect(w).toMatch(/lowercase/);
    expect(w).toMatch(/command/);
    expect(buildCommit({ type: "feat", description: "x".repeat(80) }).warnings[0]).toMatch(/under 72/);
  });
  it("wraps and builds the command", () => {
    expect(wrapText("one two three four", 9)).toBe("one two\nthree\nfour");
    expect(wrapText("- a long bullet item here", 12)).toBe("- a long\n  bullet\n  item here");
    expect(gitCommitCommand("feat: it's\n\nbody")).toBe("git commit -m 'feat: it'\\''s' -m 'body'");
  });
});

describe("git branch name", () => {
  it("builds clean names", () => {
    expect(gitBranchName({ type: "feature", ticket: "shop-142", description: "Add gift wrapping at checkout!" })).toBe("feature/SHOP-142-add-gift-wrapping-at-checkout");
    expect(gitBranchName({ type: "none", description: "Fix: user's café order (urgent)", sep: "_" })).toBe("fix_users_cafe_order_urgent");
    expect(gitBranchName({ type: "fix", description: "one two three four five six", max: 20 })).toBe("fix/one-two-three");
    expect(gitBranchName({ ticket: "#482", description: "" })).toBe("482");
    expect(gitBranchName({ description: "Keep Case", lower: false })).toBe("Keep-Case");
    expect(() => gitBranchName({ description: "!!!" })).toThrow(/short description/);
  });
});

describe("git command reference", () => {
  it("has unique commands in known groups", () => {
    const keys = GIT_COMMANDS.map((g) => g.key);
    expect(new Set(keys).size).toBe(keys.length);
    expect(GIT_COMMANDS.length).toBeGreaterThanOrEqual(40);
    expect(new Set(GIT_COMMANDS.map((g) => g.group))).toEqual(new Set(["Setup", "Everyday", "History", "Branches", "Remote", "Stash", "Tags", "Undo"]));
    expect(GIT_COMMANDS.every((g) => g.key.startsWith("git ") && g.desc.length > 20)).toBe(true);
  });
});

describe("gitignore generator", () => {
  it("combines templates without duplicates", () => {
    const r = buildGitignore(["node", "nextjs", "macos"], "uploads/\n.DS_Store");
    expect(r.text.startsWith("# Node.js\nnode_modules/\n")).toBe(true);
    expect(r.text.match(/\*\.tsbuildinfo/g)).toHaveLength(1);
    expect(r.text).toContain("# This project\nuploads/\n");
    expect(r.text.match(/\.DS_Store/g)).toHaveLength(1);
    expect(buildGitignore([]).text).toBe("");
  });
  it("has unique template ids and no duplicate lines inside a template", () => {
    expect(new Set(GITIGNORE.map((g) => g.id)).size).toBe(GITIGNORE.length);
    for (const g of GITIGNORE) expect(new Set(g.lines).size, g.id).toBe(g.lines.length);
  });
});

describe("semver parser", () => {
  it("parses and validates", () => {
    expect(parseSemver("1.0.0-alpha.1+exp.sha.5114f85")).toMatchObject({ major: 1, minor: 0, patch: 0, pre: ["alpha", 1], build: ["exp", "sha", "5114f85"], loose: false });
    expect(parseSemver("v2.1.0").loose).toBe(true);
    expect(() => parseSemver("1.2")).toThrow(/all three numbers/);
    expect(() => parseSemver("01.2.3")).toThrow(/leading zeros/);
    expect(() => parseSemver("1.2.3-01")).toThrow(/isn't a valid/);
    expect(formatSemver(parseSemver("1.2.3-rc.1+b5"), true)).toBe("1.2.3-rc.1+b5");
  });
  it("orders by spec precedence", () => {
    const order = ["1.0.0-alpha", "1.0.0-alpha.1", "1.0.0-alpha.beta", "1.0.0-beta", "1.0.0-beta.2", "1.0.0-beta.11", "1.0.0-rc.1", "1.0.0", "1.9.0", "1.10.0", "2.0.0"];
    const shuffled = [...order].reverse().map(parseSemver);
    expect(shuffled.sort(compareSemver).map((v) => formatSemver(v))).toEqual(order);
    expect(compareSemver(parseSemver("1.0.0+a"), parseSemver("1.0.0+b"))).toBe(0);
  });
});

describe("semver calculator", () => {
  const inc = (v: string, k: Parameters<typeof bumpSemver>[1], id = "") => formatSemver(bumpSemver(parseSemver(v), k, id));
  it("bumps like npm version", () => {
    expect([inc("1.2.3", "major"), inc("1.0.0-rc.1", "major"), inc("1.2.3", "minor"), inc("1.2.0-beta", "minor"), inc("1.2.3", "patch"), inc("1.2.3-beta", "patch")]).toEqual(["2.0.0", "1.0.0", "1.3.0", "1.2.0", "1.2.4", "1.2.3"]);
    expect([inc("1.2.3", "premajor", "beta"), inc("1.2.3", "preminor", "rc"), inc("1.2.3", "prepatch")]).toEqual(["2.0.0-beta.0", "1.3.0-rc.0", "1.2.4-0"]);
    expect([inc("1.2.3", "prerelease", "alpha"), inc("1.2.4-alpha.0", "prerelease", "alpha"), inc("1.2.4-alpha.1", "prerelease", "beta"), inc("1.2.4-alpha", "prerelease")]).toEqual(["1.2.4-alpha.0", "1.2.4-alpha.1", "1.2.4-beta.0", "1.2.4-alpha.0"]);
  });
  it("checks npm ranges", () => {
    const sat = (v: string, r: string) => satisfiesRange(parseSemver(v), r).ok;
    const cases: [string, string, boolean][] = [
      ["1.2.3", "^1.2.0", true], ["2.0.0", "^1.2.0", false], ["0.2.5", "^0.2.3", true], ["0.3.0", "^0.2.3", false], ["0.0.3", "^0.0.3", true], ["0.0.4", "^0.0.3", false],
      ["1.2.9", "~1.2.3", true], ["1.3.0", "~1.2.3", false], ["1.9.0", "~1", true], ["1.5.0", "1.x", true], ["2.0.0", "1.x", false],
      ["2.0.0-beta.1", "^1.0.0", false], ["1.2.4-beta.1", ">=1.2.4-beta.0 <1.3.0", true], ["1.2.5-beta.1", ">=1.2.4-beta.0", false],
      ["1.5.0", "1.2.3 - 2.3.4", true], ["2.3.5", "1.2.3 - 2.3.4", false], ["2.3.9", "1.2.3 - 2.3", true], ["2.4.0", "1.2.3 - 2.3", false],
      ["3.0.0", "<2 || >=3", true], ["2.5.0", "<2 || >=3", false], ["1.2.3", "*", true], ["1.2.3", ">1", false], ["2.0.0", ">1", true],
      ["1.9.9", "<=1.9", true], ["1.10.0", "<=1.9", false], ["1.2.3", "=1.2.3", true], ["1.2.4", "1.2.3", false],
    ];
    for (const [v, r, want] of cases) expect(sat(v, r), `${v} in ${r}`).toBe(want);
    expect(satisfiesRange(parseSemver("1.0.0"), "^1.2.3").expanded).toBe(">=1.2.3 <2.0.0-0");
  });
});

describe("timestamp converter", () => {
  const T = Date.UTC(2026, 2, 15, 9, 30);
  it("reads every common format", () => {
    expect(parseAnyTime("1773567000")).toMatchObject({ ms: T, read: "Unix seconds" });
    expect(parseAnyTime("1773567000000").read).toBe("Unix milliseconds");
    expect(parseAnyTime("1773567000000123").ms).toBe(T);
    expect(parseAnyTime("1773567000000123456")).toMatchObject({ ms: T, read: "Unix nanoseconds" });
    expect(parseAnyTime("2026-03-15T09:30:00Z").ms).toBe(T);
    expect(parseAnyTime("2026-03-15T15:00:00+05:30").ms).toBe(T);
    expect(parseAnyTime("2026-03-15 15:00", "Asia/Kolkata").ms).toBe(T);
    expect(parseAnyTime("2026-03-15 05:30", "America/New_York").ms).toBe(T);
    expect(parseAnyTime("Sun, 15 Mar 2026 09:30:00 GMT")).toMatchObject({ ms: T, read: "RFC 2822 / HTTP date" });
    expect(() => parseAnyTime("2026-13-01")).toThrow(/out of range/);
    expect(() => parseAnyTime("soon")).toThrow(/Couldn't read/);
  });
  it("writes every format", () => {
    expect(zoneOffsetMs(T, "Asia/Kolkata")).toBe(19800000);
    const rows = timestampFormats(T, "Asia/Kolkata", T + 3 * 86400000);
    const get = (l: string) => rows.find((r) => r.label.startsWith(l))?.value;
    expect(get("Unix seconds")).toBe("1773567000");
    expect(get("ISO 8601 (UTC)")).toBe("2026-03-15T09:30:00.000Z");
    expect(get("ISO 8601 (Asia")).toBe("2026-03-15T15:00:00.000+05:30");
    expect(get("RFC 2822")).toBe("Sun, 15 Mar 2026 09:30:00 GMT");
    expect(get("SQL DATETIME")).toBe("2026-03-15 15:00:00");
    expect(get("Relative")).toBe("3 days ago");
    const utc = timestampFormats(T, "UTC").map((r) => r.label);
    expect(new Set(utc).size).toBe(utc.length);
  });
});

describe("hash generator", () => {
  const enc = (s: string) => new TextEncoder().encode(s);
  const hex = async (a: Parameters<typeof digest>[0], s: string, k?: Uint8Array) => bytesToHex(await digest(a, enc(s), k));
  it("matches MD5 test vectors", () => {
    expect(bytesToHex(md5(enc("")))).toBe("d41d8cd98f00b204e9800998ecf8427e");
    expect(bytesToHex(md5(enc("abc")))).toBe("900150983cd24fb0d6963f7d28e17f72");
    expect(bytesToHex(md5(enc("The quick brown fox jumps over the lazy dog")))).toBe("9e107d9d372bb6826bd81d3542a419d6");
    expect(bytesToHex(md5(enc("a".repeat(1000))))).toBe("cabe45dcc9ae5b66ba86600cca6b8ba8");
  });
  it("matches SHA and HMAC test vectors", async () => {
    expect(await hex("SHA-1", "abc")).toBe("a9993e364706816aba3e25717850c26c9cd0d89d");
    expect(await hex("SHA-256", "abc")).toBe("ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad");
    expect(await hex("SHA-256", "what do ya want for nothing?", enc("Jefe"))).toBe("5bdcc146bf60754e6a042426089575c75a003f089d2739839dec58b964ec3843");
    expect(await hex("MD5", "Hi There", new Uint8Array(16).fill(0x0b))).toBe("9294727a3638bb1c13f48ef8158bfc9d");
    expect(bytesToBase64(enc("hello"))).toBe("aGVsbG8=");
  });
  it("normalises pasted checksums", () => {
    expect(normaliseChecksum("BA7816BF 8F01  file.iso")).toBe("ba7816bf");
    expect(normaliseChecksum("ba:78:16:bf")).toBe("ba7816bf");
    expect(normaliseChecksum("aGVsbG8=")).toBe("68656c6c6f");
  });
});

describe("jwt generator", () => {
  it("matches the well-known HS256 example", async () => {
    const t = await signJwt("HS256", { sub: "1234567890", name: "John Doe", iat: 1516239022 }, "your-256-bit-secret");
    expect(t).toBe("eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIxMjM0NTY3ODkwIiwibmFtZSI6IkpvaG4gRG9lIiwiaWF0IjoxNTE2MjM5MDIyfQ.SflKxwRJSMeKKF2QT4fwpMeJf36POk6yJV_adQssw5c");
    expect(await verifyJwt(t, "your-256-bit-secret")).toBe(true);
    expect(await verifyJwt(t, "wrong")).toBe(false);
  });
  it("signs and verifies with every asymmetric algorithm", async () => {
    for (const alg of Object.keys(JWT_ALGS).filter((a) => !a.startsWith("HS"))) {
      const { privatePem, publicPem } = await generateJwtKeyPair(alg);
      const t = await signJwt(alg, { sub: "42" }, privatePem, { kid: "test" });
      expect(JSON.parse(atob(t.split(".")[0].replace(/-/g, "+").replace(/_/g, "/")))).toEqual({ alg, typ: "JWT", kid: "test" });
      expect(await verifyJwt(t, publicPem), alg).toBe(true);
    }
  }, 60000);
  it("explains key problems", async () => {
    expect(() => pemToDer("-----BEGIN RSA PRIVATE KEY-----\nabc\n-----END RSA PRIVATE KEY-----", "PRIVATE KEY")).toThrow(/openssl pkcs8/);
    await expect(signJwt("RS256", {}, "nonsense")).rejects.toThrow(/BEGIN PRIVATE KEY/);
    const { privatePem } = await generateJwtKeyPair("ES256");
    await expect(signJwt("RS256", {}, privatePem)).rejects.toThrow(/can't be used for RS256/);
    await expect(signJwt("HS256", {}, "")).rejects.toThrow(/secret/);
  }, 30000);
});

describe("mock data engine", () => {
  const NOW = Date.UTC(2026, 2, 15);
  it("is deterministic per seed and safe", () => {
    const cols = parseColumns("id: id\nemail: email\nphone: phone\nip: ip\nplan: enum free|pro\nseats: int 1 5");
    const a = mockRows(cols, 50, 42, NOW);
    expect(mockRows(cols, 50, 42, NOW)).toEqual(a);
    expect(mockRows(cols, 50, 43, NOW)).not.toEqual(a);
    expect(a.map((r) => r.id)).toEqual(Array.from({ length: 50 }, (_, i) => i + 1));
    for (const r of a) {
      expect(String(r.email)).toMatch(/^[a-z]+\.[a-z-]+@example\.(com|org|net)$/);
      expect(String(r.phone)).toMatch(/^\+1 \d{3}-555-01\d\d$/);
      expect(String(r.ip)).toMatch(/^(192\.0\.2|198\.51\.100|203\.0\.113)\.\d+$/);
      expect(["free", "pro"]).toContain(r.plan);
      expect(r.seats).toBeGreaterThanOrEqual(1);
      expect(r.seats).toBeLessThanOrEqual(5);
    }
  });
  it("generates every type without errors", () => {
    const c = { rng: makeRng(1), index: 0, now: NOW };
    for (const t of Object.keys(FAKE_TYPES)) expect(fakeValue(t, c), t).not.toBeUndefined();
    expect(String(fakeValue("uuid", c))).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
    expect(String(fakeValue("date", c)) <= "2026-03-15").toBe(true);
    expect(() => fakeValue("shoeSize", c)).toThrow(/Unknown field type “shoeSize”/);
    expect(() => parseColumns("email")).toThrow(/needs a type/);
  });
  it("writes CSV with quoting", () => {
    expect(toCsvText([{ a: "x, y", b: 'say "hi"', c: null }])).toBe('a,b,c\n"x, y","say ""hi""",');
    expect(toCsvText([{ a: 1 }], ";", false)).toBe("1");
  });
});

describe("mock json", () => {
  const NOW = Date.UTC(2026, 2, 15);
  it("fills templates with typed values, interpolation and repeats", () => {
    const tpl = { id: "{{id 100}}", n: "{{int 5 5}}", ok: "{{bool}}", url: "https://example.com/u/{{username}}", tags: ["{{repeat 2}}", "{{word}}"], nested: [{ x: "{{float 1 1 1}}" }], fixed: 7 };
    const out = mockFromTemplate(tpl, 3, 9, NOW) as Record<string, unknown>[];
    expect(out.map((r) => r.id)).toEqual([100, 101, 102]);
    expect(out[0].n).toBe(5);
    expect(typeof out[0].ok).toBe("boolean");
    expect(String(out[0].url)).toMatch(/^https:\/\/example\.com\/u\/[a-z]+_[a-z-]+\d+$/);
    expect(out[0].tags).toHaveLength(2);
    expect(out[0].nested).toEqual([{ x: 1 }]);
    expect(out[0].fixed).toBe(7);
    expect(mockFromTemplate(tpl, 3, 9, NOW)).toEqual(out);
  });
  it("lists the field types for an unknown placeholder", async () => {
    const r = await runText("mock-json", '{"a":"{{nope}}"}');
    expect(r.error).toBe(true);
    expect(r.output).toMatch(/^Field types you can use/);
  });
});

describe("mock data generator", () => {
  const NOW = Date.UTC(2026, 2, 15);
  it("produces every dataset in every format", () => {
    for (const kind of Object.keys(MOCK_DATASETS))
      for (const f of ["json", "ndjson", "csv", "sql", "typescript"] as const) {
        const out = mockDataset(kind, 3, f, 5, NOW);
        expect(out.length, `${kind} ${f}`).toBeGreaterThan(20);
        if (f === "json") expect(JSON.parse(out)).toHaveLength(3);
        if (f === "ndjson") expect(out.split("\n").map((l) => JSON.parse(l))).toHaveLength(3);
        if (f === "csv") expect(out.split("\n")).toHaveLength(4);
        if (f === "sql") expect(out).toMatch(/^CREATE TABLE IF NOT EXISTS "/);
        if (f === "typescript") expect(out).toMatch(/^export interface /);
      }
    expect(JSON.parse(mockDataset("posts", 1, "json", 1, NOW))[0].slug).toMatch(/^[a-z]+(-[a-z]+){3}$/);
  });
  it("runs from the form", async () => {
    const r = await runForm("mock-data-generator", { seed: 3, count: 2 });
    expect(JSON.parse(r.code!.text)).toHaveLength(2);
    expect((await runForm("mock-data-generator", { seed: 3, count: 2 })).code?.text).toBe(r.code?.text);
  });
});

describe("ascii table", () => {
  it("has 128 correct rows", () => {
    expect(ASCII_TABLE).toHaveLength(128);
    expect(ASCII_TABLE[65]).toMatchObject({ hex: "41", oct: "101", bin: "1000001", char: "A", name: "Capital A", html: "&#65;", control: false });
    expect(ASCII_TABLE[10]).toMatchObject({ char: "LF", name: "Line feed (new line)", escape: "\\n", control: true });
    expect(ASCII_TABLE[127]).toMatchObject({ char: "DEL", control: true });
    expect(ASCII_TABLE[32].name).toBe("Space");
    expect(ASCII_TABLE[38].html).toBe("&amp;");
    expect(ASCII_TABLE.filter((r) => r.control)).toHaveLength(33);
  });
});

describe("keyboard inspector", () => {
  const ev = (key: string, code: string, mods: Partial<Record<"ctrlKey" | "altKey" | "shiftKey" | "metaKey", boolean>> = {}, location = 0) => ({ key, code, location, ctrlKey: false, altKey: false, shiftKey: false, metaKey: false, ...mods });
  it("names combinations", () => {
    expect(keyCombo(ev("K", "KeyK", { ctrlKey: true, shiftKey: true }))).toBe("Ctrl + Shift + K");
    expect(keyCombo(ev("ß", "Minus"))).toBe("ß".toUpperCase());
    expect(keyCombo(ev("!", "Digit1", { shiftKey: true }))).toBe("Shift + 1");
    expect(keyCombo(ev(" ", "Space"))).toBe("Space");
    expect(keyCombo(ev("Shift", "ShiftLeft", { shiftKey: true }, 1))).toBe("Shift");
    expect(keyCombo(ev("c", "KeyC", { metaKey: true }), true)).toBe("⌘ Cmd + C");
    expect(keyLocationName(3)).toBe("Numpad");
  });
  it("explains common shortcuts", () => {
    expect(shortcutMeaning(ev("c", "KeyC", { ctrlKey: true }))).toBe("Copy");
    expect(shortcutMeaning(ev("c", "KeyC", { metaKey: true }), true)).toBe("Copy");
    expect(shortcutMeaning(ev("c", "KeyC", { metaKey: true }))).toBeNull();
    expect(shortcutMeaning(ev("T", "KeyT", { ctrlKey: true, shiftKey: true }))).toBe("Reopen the last closed tab");
    expect(shortcutMeaning(ev("F12", "F12"))).toBe("Developer tools");
    expect(shortcutMeaning(ev("ArrowLeft", "ArrowLeft", { altKey: true }))).toBe("Back");
    expect(shortcutMeaning(ev("q", "KeyQ"))).toBeNull();
  });
});

describe("playground engine", () => {
  it("formats console values", () => {
    const circ: Record<string, unknown> = { a: 1 };
    circ.self = circ;
    expect(formatConsoleValue("hi")).toBe("hi");
    expect(formatConsoleValue(["a", 1, null, undefined, { b: true }])).toBe('["a", 1, null, undefined, {b: true}]');
    expect(formatConsoleValue(circ)).toBe("{a: 1, self: [Circular]}");
    expect(formatConsoleValue(new Map([["k", 1]]))).toBe('Map(1) {"k" => 1}');
    expect(formatConsoleValue(new Set([1, 2]))).toBe("Set(2) {1, 2}");
    expect(formatConsoleValue(function hello() {})).toBe("ƒ hello()");
    expect(formatConsoleValue(new TypeError("bad"))).toBe("TypeError: bad");
    expect(formatConsoleValue(10n)).toBe("10n");
    expect(formatConsoleValue({ a: { b: { c: { d: { e: 1 } } } } })).toBe("{a: {b: {c: {d: {…}}}}}");
  });
  it("builds locked-down documents", () => {
    const doc = buildPlaygroundDoc({ html: "<p>x</p>", css: "p{color:red}</style><script>", js: 'console.log("</script>")' });
    expect(doc).toContain("default-src 'none'");
    expect(doc).not.toContain("connect-src https");
    expect(doc).toContain("<\\/style><script>");
    expect(doc).toContain('console.log("<\\/script>")');
    expect(buildPlaygroundDoc({ html: "", css: "", js: "", network: true })).toContain("connect-src 'none'");
    expect(() => new Function(CONSOLE_SHIM)).not.toThrow();
    expect(exportPlaygroundHtml({ html: "<p>x</p>", css: "", js: "" })).toMatch(/^<!doctype html>[\s\S]*<p>x<\/p>[\s\S]*<\/html>\n$/);
  });
  it("builds worker sources and maps line numbers", () => {
    const { source, offset } = buildWorkerSource("console.log(1)\nthrow new Error('x')");
    expect(() => new Function(source)).not.toThrow();
    expect(source.split("\n")[offset]).toBe("console.log(1)");
    expect(mapWorkerLines("Error: x\n    at blob:http://localhost/abc-123:10:7", 8)).toBe("Error: x\n    at (line 2:7)");
    expect(mapWorkerLines("Error: x\n    at self.fetch (blob:http://l/a:5:3)\n    at blob:http://l/a:9:1\n    at blob:http://l/a:12:2", 8, 2)).toBe("Error: x\n    at (line 1:1)");
  });
});

describe("code to image themes", () => {
  it("has complete themes and scoped CSS", () => {
    for (const t of CODE_THEMES) for (const k of ["bg", "fg", "comment", "keyword", "string", "number", "title", "attr"] as const) expect(t[k], `${t.id}.${k}`).toMatch(/^#[0-9a-f]{6}$/);
    const css = codeThemeCss(".cti", CODE_THEMES[0]);
    expect(css.split("\n").every((l) => l.startsWith(".cti"))).toBe(true);
    expect(css).toContain(".cti .hljs-comment,.cti .hljs-quote{color:#7d8590;font-style:italic}");
    expect(css).not.toMatch(/,\.hljs/);
  });
});
