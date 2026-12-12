/** Workspace specs for the kit Utilities tools, keyed by slug. Loaded only on Utilities tool pages. */
import type { FormField, FormResult, FormToolSpec, ToolSpec } from "../types";
import { fmt, num, UNITS, convertUnit, findUnit, belowAbsoluteZero, type Quantity, percent, type PercentMode, parseNumberList, describeNumbers, weightedAverage, gcdLcm, parseIntegers, groupDigits, isPrime, factorize, nextPrime, prevPrime, factorial, factorialTrailingZeros, nthRoot, modulo, parseFraction, fracOp, fracToString, fracToMixed, solveQuadratic, parseRatio, simplifyRatio, parseBase, toBase, toRoman, fromRoman, numberToWords, amountInWords, CURRENCIES, parseYMD, ymd, longDate, addToDate, plural, diffYMD, weekdayOf, countBusinessDays, parseHolidays, type WeekendPattern, isoWeek, dayOfYear, isLeapYear, TIME_ZONES, zoneLabel, zoneOffset, zonedToUtc, offsetString, isoInZone, relativeTime, splitDuration, parseDuration, hms, isoDuration, formatInZone, money, compoundGrowth, CURRENCY_SYMBOLS, loanPayment, amortize, yearlyRows, bmiCategory, bmrMifflin, compareUnitPrices, rollDice, randInt, randRange, randomName, randomColor, toHex, rgbToHslTriple, encodeCode128, encodeEAN13, encodeUPCA, encodeEAN8, encodeCode39, barcodeSvg, type Contact, wifiPayload, qrSvg, vcardPayload } from "./engines";

/** Shared: a plain "please enter…" result for missing or invalid input. */
const need = (what: string): FormResult => ({ note: `Enter ${what} to see the result.` });

/** Shared by the unit converters: value + from + to, the main answer and every unit in a table. */
const converterSpec = (q: Quantity, value: number, from: string, to: string): FormToolSpec => {
  const opts = UNITS[q].units.map((u) => ({ value: u.id, label: `${u.name} (${u.symbol})` }));
  return {
    kind: "form",
    swap: ["from", "to"],
    fields: [
      { id: "value", label: "Value", type: "number", default: value },
      { id: "from", label: "From", type: "select", default: from, options: opts },
      { id: "to", label: "To", type: "select", default: to, options: opts },
    ],
    compute: (v) => {
      const x = num(v.value);
      if (Number.isNaN(x)) return need("a number");
      if (q === "temperature" && belowAbsoluteZero(x, String(v.from)))
        return { note: "That is colder than absolute zero, which is not physically possible.", error: true };
      const from = findUnit(q, String(v.from))!;
      const to = findUnit(q, String(v.to))!;
      return {
        results: [{ label: `${fmt(x)} ${from.symbol} in ${to.symbol}`, value: `${fmt(convertUnit(q, x, from.id, to.id))} ${to.symbol}`, primary: true, hint: `${from.name} → ${to.name}` }],
        table: {
          caption: `${fmt(x)} ${from.symbol} in every unit`,
          columns: ["Unit", "Value"],
          rows: UNITS[q].units.map((u) => [`${u.name} (${u.symbol})`, fmt(convertUnit(q, x, from.id, u.id))]),
        },
      };
    },
  };
};

/** Shared by the finance tools: which currency to show amounts in. */
const CURRENCY_FIELD: FormField = {
  id: "currency",
  label: "Currency",
  type: "select",
  default: "USD",
  options: [
    { value: "USD", label: "$ US dollar" }, { value: "EUR", label: "€ Euro" }, { value: "GBP", label: "£ Pound" },
    { value: "INR", label: "₹ Rupee" }, { value: "JPY", label: "¥ Yen" }, { value: "none", label: "No symbol" },
  ],
};

/** Shared by the barcode tools: encode, render as SVG, report the value and offer the SVG. */
const barcodeResult = (type: string, data: string, width: number, showText: boolean): FormResult => {
  if (!data.trim()) return need("a value to encode");
  try {
    const enc =
      type === "ean13" ? encodeEAN13(data) :
      type === "upca" ? encodeUPCA(data) :
      type === "ean8" ? encodeEAN8(data) :
      type === "code39" ? encodeCode39(data) :
      { modules: encodeCode128(data).modules, text: data };
    const svg = barcodeSvg(enc.modules, { text: showText ? enc.text : undefined, moduleWidth: width || 2 });
    return {
      svg,
      results: [{ label: "Encoded value", value: enc.text, primary: true }],
      download: { filename: `barcode-${type}.svg`, content: svg, mime: "image/svg+xml" },
    };
  } catch (e) {
    return { note: e instanceof Error ? e.message : String(e), error: true };
  }
};

export const SPECS: Record<string, ToolSpec> = {
  "length-converter": converterSpec("length", 1, "mi", "km"),
  "weight-converter": converterSpec("mass", 1, "kg", "lb"),
  "temperature-converter": converterSpec("temperature", 100, "c", "f"),
  "speed-converter": converterSpec("speed", 100, "kph", "mph"),
  "area-converter": converterSpec("area", 1, "ac", "m2"),
  "volume-converter": converterSpec("volume", 1, "gal", "l"),
  "bytes-converter": converterSpec("data", 1, "GB", "MiB"),
  "unit-converter": (() => {
    const all = (Object.keys(UNITS) as Quantity[]).flatMap((q) =>
      UNITS[q].units.map((u) => ({ value: `${q}:${u.id}`, label: `${UNITS[q].label} · ${u.name} (${u.symbol})` }))
    );
    const spec: FormToolSpec = {
      kind: "form",
      swap: ["from", "to"],
      fields: [
        { id: "value", label: "Value", type: "number", default: 1 },
        { id: "from", label: "From", type: "select", default: "length:m", options: all },
        { id: "to", label: "To", type: "select", default: "length:ft", options: all },
      ],
      compute: (v) => {
        const x = num(v.value);
        if (Number.isNaN(x)) return need("a number");
        const [qa, ua] = String(v.from).split(":") as [Quantity, string];
        const [qb, ub] = String(v.to).split(":") as [Quantity, string];
        if (qa !== qb)
          return {
            note: `${UNITS[qa].label} can't be converted to ${UNITS[qb].label.toLowerCase()}. Pick two units of the same kind.`,
            error: true,
          };
        if (qa === "temperature" && belowAbsoluteZero(x, ua))
          return { note: "That is colder than absolute zero, which is not physically possible.", error: true };
        const from = findUnit(qa, ua)!;
        const to = findUnit(qa, ub)!;
        return {
          results: [
            { label: `${fmt(x)} ${from.symbol} in ${to.symbol}`, value: `${fmt(convertUnit(qa, x, ua, ub))} ${to.symbol}`, primary: true, hint: `${from.name} → ${to.name}` },
          ],
          table: {
            caption: `${fmt(x)} ${from.symbol} in every ${UNITS[qa].label.toLowerCase()} unit`,
            columns: ["Unit", "Value"],
            rows: UNITS[qa].units.map((u) => [`${u.name} (${u.symbol})`, fmt(convertUnit(qa, x, ua, u.id))]),
          },
        };
      },
    };
    return spec;
  })(),
  "percentage-calculator": {
    kind: "form",
    fields: [
      {
        id: "mode",
        label: "Question",
        type: "select",
        default: "of",
        options: [
          { value: "of", label: "What is A% of B?" },
          { value: "what", label: "A is what % of B?" },
          { value: "change", label: "% change from A to B" },
          { value: "difference", label: "% difference between A and B" },
          { value: "add", label: "B plus A%" },
          { value: "subtract", label: "B minus A%" },
        ],
      },
      { id: "a", label: "A", type: "number", default: 15 },
      { id: "b", label: "B", type: "number", default: 80 },
    ],
    compute: (v) => {
      const a = num(v.a);
      const b = num(v.b);
      if (Number.isNaN(a) || Number.isNaN(b)) return need("both numbers");
      const mode = v.mode as PercentMode;
      const r = percent(mode, a, b);
      if (Number.isNaN(r)) return { note: "That can't be calculated: it would divide by zero.", error: true };
      const text: Record<PercentMode, [string, string]> = {
        of: [`${fmt(a)}% of ${fmt(b)}`, fmt(r)],
        what: [`${fmt(a)} is this % of ${fmt(b)}`, `${fmt(r)}%`],
        change: [`Change from ${fmt(a)} to ${fmt(b)}`, `${r > 0 ? "+" : ""}${fmt(r)}%`],
        difference: [`Difference between ${fmt(a)} and ${fmt(b)}`, `${fmt(r)}%`],
        add: [`${fmt(b)} + ${fmt(a)}%`, fmt(r)],
        subtract: [`${fmt(b)} − ${fmt(a)}%`, fmt(r)],
      };
      const [label, value] = text[mode];
      return { results: [{ label, value, primary: true }] };
    },
  },
  "percentage-change": {
    kind: "form",
    swap: ["from", "to"],
    fields: [
      { id: "from", label: "Old value", type: "number", default: 80 },
      { id: "to", label: "New value", type: "number", default: 100 },
    ],
    compute: (v) => {
      const a = num(v.from);
      const b = num(v.to);
      if (Number.isNaN(a) || Number.isNaN(b)) return need("both values");
      const ch = percent("change", a, b);
      const diff = b - a;
      if (Number.isNaN(ch))
        return { results: [{ label: "Difference", value: fmt(diff), primary: true }], note: "The old value is 0, so a percentage change can't be calculated." };
      return {
        results: [
          { label: ch > 0 ? "Increase" : ch < 0 ? "Decrease" : "No change", value: `${ch > 0 ? "+" : ""}${fmt(ch)}%`, primary: true },
          { label: "Difference", value: `${diff > 0 ? "+" : ""}${fmt(diff)}` },
          { label: "New value as % of old", value: `${fmt((b / a) * 100)}%` },
          { label: "Multiplier", value: `×${fmt(b / a)}` },
        ],
      };
    },
  },
  "average-calculator": {
    kind: "form",
    fields: [{ id: "numbers", label: "Numbers", type: "textarea", default: "12, 15, 18, 15, 22, 30", placeholder: "Separate with commas, spaces or new lines", hint: "Separate numbers with commas, spaces or new lines." }],
    compute: (v) => {
      const { values, invalid } = parseNumberList(String(v.numbers));
      if (!values.length) return need("some numbers");
      const d = describeNumbers(values);
      return {
        results: [
          { label: "Average (mean)", value: fmt(d.mean), primary: true },
          { label: "Sum", value: fmt(d.sum) },
          { label: "Count", value: String(d.n) },
          { label: "Median", value: fmt(d.median) },
          { label: "Mode", value: d.modes.length ? d.modes.map((m) => fmt(m)).join(", ") : "None (no value repeats)" },
          { label: "Smallest", value: fmt(d.min) },
          { label: "Largest", value: fmt(d.max) },
          { label: "Range", value: fmt(d.range) },
          { label: "Standard deviation (population)", value: fmt(d.stdDev, 6) },
          { label: "Geometric mean", value: Number.isNaN(d.geometric) ? "Needs all values above 0" : fmt(d.geometric, 8) },
        ],
        note: invalid.length ? `Ignored ${invalid.length} item${invalid.length > 1 ? "s" : ""} that ${invalid.length > 1 ? "aren't numbers" : "isn't a number"}: ${invalid.slice(0, 5).join(", ")}` : undefined,
      };
    },
  },
  "weighted-average": {
    kind: "form",
    fields: [{ id: "rows", label: "Value, weight (one pair per line)", type: "textarea", default: "85, 30\n92, 50\n78, 20", hint: "Example: a grade and its weight, like 85, 30 for 85 points worth 30%." }],
    compute: (v) => {
      const r = weightedAverage(String(v.rows));
      if (!r.rows.length) return need("at least one value and weight");
      if (Number.isNaN(r.average)) return { note: "The weights add up to 0, so there is no weighted average.", error: true };
      const plain = r.rows.reduce((a, x) => a + x.value, 0) / r.rows.length;
      return {
        results: [
          { label: "Weighted average", value: fmt(r.average), primary: true },
          { label: "Total weight", value: fmt(r.totalWeight) },
          { label: "Simple average (ignoring weights)", value: fmt(plain) },
        ],
        table: { columns: ["Value", "Weight", "Share of total"], rows: r.rows.map((x) => [fmt(x.value), fmt(x.weight), `${fmt((x.weight / r.totalWeight) * 100, 4)}%`]) },
        note: r.bad.length ? `Skipped line${r.bad.length > 1 ? "s" : ""} ${r.bad.join(", ")}: write each as “value, weight”.` : undefined,
      };
    },
  },
  "gcd-lcm": {
    kind: "form",
    fields: [{ id: "numbers", label: "Whole numbers", type: "textarea", default: "12, 18, 30", rows: 3, hint: "Two or more whole numbers, separated by commas or spaces." }],
    compute: (v) => {
      const { values, invalid } = parseIntegers(String(v.numbers));
      if (values.length < 2) return need("at least two whole numbers");
      const { gcd, lcm } = gcdLcm(values);
      return {
        results: [
          { label: "Greatest common divisor (GCD / HCF)", value: groupDigits(gcd), primary: true },
          { label: "Least common multiple (LCM)", value: groupDigits(lcm), primary: true },
        ],
        note: invalid.length ? `Ignored: ${invalid.slice(0, 5).join(", ")} (only whole numbers count).` : gcd === 1n ? "These numbers share no factor other than 1 (they are coprime)." : undefined,
      };
    },
  },
  "prime-checker": {
    kind: "form",
    fields: [{ id: "n", label: "Whole number", type: "text", default: "1001", placeholder: "e.g. 97 or 600851475143" }],
    compute: (v) => {
      const s = String(v.n).trim().replace(/[,_\s]/g, "");
      if (!s) return need("a whole number");
      if (!/^\d+$/.test(s)) return { note: "Enter a whole number of 0 or more, without decimals.", error: true };
      const n = BigInt(s);
      if (n.toString().length > 24) return { note: "Numbers up to 24 digits are supported.", error: true };
      const prime = isPrime(n);
      const f = n > 1n && !prime ? factorize(n) : null;
      const prev = prevPrime(n);
      return {
        results: [
          { label: `Is ${groupDigits(n)} prime?`, value: prime ? "Yes, it's prime" : n < 2n ? "No (primes start at 2)" : "No", primary: true },
          ...(f ? [{ label: "Prime factorization", value: f.factors.map(([p, e]) => (e > 1 ? `${p}^${e}` : `${p}`)).join(" × ") + (f.complete ? "" : " (last factor not fully checked)") }] : []),
          { label: "Next prime", value: groupDigits(nextPrime(n)) },
          { label: "Previous prime", value: prev === null ? "None" : groupDigits(prev) },
        ],
      };
    },
  },
  "factorial-calculator": {
    kind: "form",
    fields: [{ id: "n", label: "n", type: "number", default: 25, min: 0, max: 10000, step: 1, hint: "A whole number from 0 to 10,000." }],
    compute: (v) => {
      const n = num(v.n);
      if (Number.isNaN(n)) return need("a whole number");
      if (!Number.isInteger(n) || n < 0) return { note: "Factorials are defined for whole numbers 0 and above.", error: true };
      if (n > 10000) return { note: "Up to 10,000! is supported (that is already 35,660 digits).", error: true };
      const f = factorial(n).toString();
      return {
        results: [
          { label: `${n}!`, value: f.length > 60 ? `${f.slice(0, 1)}.${f.slice(1, 16)}e+${f.length - 1}` : groupDigits(BigInt(f)), primary: true, hint: f.length > 60 ? "Shown in scientific notation; the full number is below." : undefined },
          { label: "Digits", value: f.length.toLocaleString("en-US") },
          { label: "Trailing zeros", value: factorialTrailingZeros(n).toLocaleString("en-US") },
        ],
        table: f.length > 60 ? { caption: `All ${f.length.toLocaleString("en-US")} digits`, columns: ["Exact value"], rows: (f.match(/.{1,60}/g) ?? []).map((x) => [x]) } : undefined,
        download: { filename: `factorial-${n}.txt`, content: f, mime: "text/plain" },
      };
    },
  },
  "exponent-calculator": {
    kind: "form",
    fields: [
      { id: "base", label: "Base (x)", type: "number", default: 2 },
      { id: "exp", label: "Exponent / root (n)", type: "number", default: 10 },
    ],
    compute: (v) => {
      const x = num(v.base);
      const n = num(v.exp);
      if (Number.isNaN(x) || Number.isNaN(n)) return need("a base and an exponent");
      const pow = Math.pow(x, n);
      const exactBig = Number.isInteger(x) && Number.isInteger(n) && n >= 0 && n <= 2000 && Math.abs(x) <= 1e6;
      const exact = exactBig ? (BigInt(x) ** BigInt(n)).toString() : null;
      const root = nthRoot(x, n);
      return {
        results: [
          { label: `${fmt(x)}^${fmt(n)}`, value: exact && exact.length <= 40 ? groupDigits(BigInt(exact)) : fmt(pow, 12), primary: true, hint: exact && exact.length > 40 ? `Exact value has ${exact.length} digits` : undefined },
          { label: `${fmt(n)}th root of ${fmt(x)}`, value: Number.isNaN(root) ? "Not a real number" : fmt(root, 12) },
          { label: `${fmt(x)}²`, value: fmt(x * x, 12) },
          { label: `√${fmt(x)}`, value: x < 0 ? "Not a real number" : fmt(Math.sqrt(x), 12) },
          { label: `∛${fmt(x)}`, value: fmt(Math.cbrt(x), 12) },
        ],
        download: exact && exact.length > 40 ? { filename: `power-${x}-${n}.txt`, content: exact, mime: "text/plain" } : undefined,
      };
    },
  },
  "logarithm-calculator": {
    kind: "form",
    fields: [
      { id: "x", label: "Number (x)", type: "number", default: 1000 },
      { id: "base", label: "Base (b)", type: "number", default: 10, hint: "Use 2.718281828 for e, or see ln below." },
    ],
    compute: (v) => {
      const x = num(v.x);
      const b = num(v.base);
      if (Number.isNaN(x) || Number.isNaN(b)) return need("a number and a base");
      if (x <= 0) return { note: "Logarithms are only defined for numbers greater than 0.", error: true };
      if (b <= 0 || b === 1) return { note: "The base must be greater than 0 and not equal to 1.", error: true };
      const exactInt = (r: number) => (Math.abs(r - Math.round(r)) < 1e-12 ? Math.round(r) : r);
      return {
        results: [
          { label: `log₍${fmt(b)}₎(${fmt(x)})`, value: fmt(exactInt(Math.log(x) / Math.log(b)), 12), primary: true },
          { label: "Natural log ln(x)", value: fmt(Math.log(x), 12) },
          { label: "Common log log₁₀(x)", value: fmt(exactInt(Math.log10(x)), 12) },
          { label: "Binary log log₂(x)", value: fmt(exactInt(Math.log2(x)), 12) },
        ],
      };
    },
  },
  "modulo-calculator": {
    kind: "form",
    fields: [
      { id: "a", label: "Dividend (a)", type: "number", default: -7 },
      { id: "n", label: "Divisor (n)", type: "number", default: 3 },
    ],
    compute: (v) => {
      const a = num(v.a);
      const n = num(v.n);
      if (Number.isNaN(a) || Number.isNaN(n)) return need("two numbers");
      if (n === 0) return { note: "Division by zero has no remainder.", error: true };
      const m = modulo(a, n);
      return {
        results: [
          { label: `${fmt(a)} mod ${fmt(n)}`, value: fmt(m.mod), primary: true, hint: "Floored modulo: the sign follows the divisor (Python, maths)." },
          { label: `${fmt(a)} % ${fmt(n)} in JavaScript, C, Java`, value: fmt(m.remainder), hint: "Truncated remainder: the sign follows the dividend." },
          { label: "Integer quotient (floor)", value: fmt(m.floorQuotient) },
          { label: "Integer quotient (truncate)", value: fmt(m.truncQuotient) },
        ],
        note: m.mod !== m.remainder ? "With a negative number the two definitions differ, so check which one your language uses." : undefined,
      };
    },
  },
  "fraction-calculator": {
    kind: "form",
    fields: [
      { id: "a", label: "First fraction", type: "text", default: "1 1/2", placeholder: "e.g. 3/4 or 1 1/2" },
      {
        id: "op",
        label: "Operation",
        type: "select",
        default: "+",
        options: [
          { value: "+", label: "+ Add" },
          { value: "-", label: "− Subtract" },
          { value: "*", label: "× Multiply" },
          { value: "/", label: "÷ Divide" },
        ],
      },
      { id: "b", label: "Second fraction", type: "text", default: "2/3", placeholder: "e.g. 2/3" },
    ],
    compute: (v) => {
      if (!String(v.a).trim() || !String(v.b).trim()) return need("two fractions");
      try {
        const a = parseFraction(String(v.a));
        const b = parseFraction(String(v.b));
        const r = fracOp(a, v.op as "+" | "-" | "*" | "/", b);
        const opSym = { "+": "+", "-": "−", "*": "×", "/": "÷" }[String(v.op)];
        return {
          results: [
            { label: `${fracToString(a)} ${opSym} ${fracToString(b)}`, value: fracToString(r), primary: true },
            { label: "Mixed number", value: fracToMixed(r) },
            { label: "Decimal", value: fmt(Number(r.n) / Number(r.d), 12) },
          ],
        };
      } catch (e) {
        return { note: e instanceof Error ? e.message : String(e), error: true };
      }
    },
  },
  "quadratic-solver": {
    kind: "form",
    fields: [
      { id: "a", label: "a (x²)", type: "number", default: 1 },
      { id: "b", label: "b (x)", type: "number", default: -3 },
      { id: "c", label: "c", type: "number", default: 2 },
    ],
    compute: (v) => {
      const [a, b, c] = [num(v.a), num(v.b), num(v.c)];
      if ([a, b, c].some(Number.isNaN)) return need("a, b and c");
      const r = solveQuadratic(a, b, c);
      const eq = `${fmt(a)}x² ${b < 0 ? "−" : "+"} ${fmt(Math.abs(b))}x ${c < 0 ? "−" : "+"} ${fmt(Math.abs(c))} = 0`;
      const disc = b * b - 4 * a * c;
      const rows: { label: string; value: string; primary?: boolean; hint?: string }[] = [];
      if (r.kind === "two-real") rows.push({ label: "x₁", value: fmt(r.x1, 12), primary: true }, { label: "x₂", value: fmt(r.x2, 12), primary: true });
      else if (r.kind === "one-real") rows.push({ label: "x (double root)", value: fmt(r.x, 12), primary: true });
      else if (r.kind === "complex") rows.push({ label: "x₁", value: `${fmt(r.re, 10)} + ${fmt(r.im, 10)}i`, primary: true }, { label: "x₂", value: `${fmt(r.re, 10)} − ${fmt(r.im, 10)}i`, primary: true });
      else if (r.kind === "linear") rows.push({ label: "x (a = 0, so this is linear)", value: fmt(r.x, 12), primary: true });
      else rows.push({ label: "Solutions", value: r.kind === "all" ? "Every x (0 = 0)" : "None", primary: true });
      if (a !== 0) {
        rows.push({ label: "Discriminant (b² − 4ac)", value: fmt(disc, 12), hint: disc > 0 ? "Positive: two real roots" : disc === 0 ? "Zero: one repeated root" : "Negative: two complex roots" });
        const vx = -b / (2 * a);
        rows.push({ label: "Vertex", value: `(${fmt(vx, 10)}, ${fmt(a * vx * vx + b * vx + c, 10)})` });
      }
      return { results: rows, note: eq };
    },
  },
  "proportion-calculator": {
    kind: "form",
    fields: [
      { id: "a", label: "A", type: "number", default: 3 },
      { id: "b", label: "B", type: "number", default: 4 },
      { id: "c", label: "C", type: "number", default: 9 },
    ],
    compute: (v) => {
      const [a, b, c] = [num(v.a), num(v.b), num(v.c)];
      if ([a, b, c].some(Number.isNaN)) return need("A, B and C");
      if (a === 0) return { note: "A can't be 0: the proportion A : B = C : X would have no solution.", error: true };
      const x = (b * c) / a;
      return {
        results: [
          { label: `${fmt(a)} : ${fmt(b)} = ${fmt(c)} : X`, value: `X = ${fmt(x, 12)}`, primary: true },
          { label: "Check", value: `${fmt(a)} × ${fmt(x, 10)} = ${fmt(b)} × ${fmt(c)} = ${fmt(b * c)}` },
          { label: "Scale factor (C ÷ A)", value: `×${fmt(c / a, 10)}` },
        ],
      };
    },
  },
  "ratio-calculator": {
    kind: "form",
    fields: [
      { id: "ratio", label: "Ratio", type: "text", default: "1920:1080", placeholder: "e.g. 16:9 or 2:3:5" },
      { id: "total", label: "Split this total by the ratio (optional)", type: "number", default: 500 },
      { id: "first", label: "Scale so the first part equals (optional)", type: "number", default: "" as unknown as number },
    ],
    compute: (v) => {
      try {
        const parts = parseRatio(String(v.ratio));
        const simple = simplifyRatio(parts);
        const sum = parts.reduce((a, b) => a + b, 0);
        const results = [
          { label: "Simplest form", value: simple.join(" : "), primary: true },
          { label: "As decimals of the first part", value: parts.map((p) => fmt(p / parts[0], 6)).join(" : ") },
          { label: "Share of the whole", value: parts.map((p) => `${fmt((p / sum) * 100, 4)}%`).join(" / ") },
        ];
        const total = num(v.total);
        if (!Number.isNaN(total)) results.push({ label: `${fmt(total)} split ${simple.join(":")}`, value: parts.map((p) => fmt((total * p) / sum, 8)).join(" / ") });
        const first = num(v.first);
        if (!Number.isNaN(first) && parts[0] !== 0) results.push({ label: `Scaled to first part ${fmt(first)}`, value: parts.map((p) => fmt((p * first) / parts[0], 8)).join(" : ") });
        return { results };
      } catch (e) {
        return { note: e instanceof Error ? e.message : String(e), error: true };
      }
    },
  },
  "number-base-converter": {
    kind: "form",
    swap: ["from", "to"],
    fields: [
      { id: "value", label: "Number", type: "text", default: "255", placeholder: "e.g. ff, 1010, 777" },
      { id: "from", label: "From base", type: "number", default: 10, min: 2, max: 36, step: 1 },
      { id: "to", label: "To base", type: "number", default: 16, min: 2, max: 36, step: 1 },
    ],
    compute: (v) => {
      const from = num(v.from);
      const to = num(v.to);
      if (![from, to].every((b) => Number.isInteger(b) && b >= 2 && b <= 36)) return { note: "Bases must be whole numbers from 2 to 36.", error: true };
      if (!String(v.value).trim()) return need("a number");
      try {
        const n = parseBase(String(v.value), from);
        return {
          results: [
            { label: `In base ${to}`, value: toBase(n, to).toUpperCase(), primary: true },
            { label: "Binary (2)", value: toBase(n, 2) },
            { label: "Octal (8)", value: toBase(n, 8) },
            { label: "Decimal (10)", value: toBase(n, 10) },
            { label: "Hexadecimal (16)", value: toBase(n, 16).toUpperCase() },
            { label: "Base 36", value: toBase(n, 36) },
            { label: "Bits needed", value: String(n === 0n ? 1 : toBase(n < 0n ? -n : n, 2).length) },
          ],
        };
      } catch (e) {
        return { note: e instanceof Error ? e.message : String(e), error: true };
      }
    },
  },
  "roman-numerals": {
    kind: "form",
    fields: [{ id: "value", label: "Number or Roman numeral", type: "text", default: "2026", placeholder: "e.g. 1987 or MCMLXXXVII" }],
    compute: (v) => {
      const s = String(v.value).trim();
      if (!s) return need("a number or a Roman numeral");
      try {
        if (/^\d+$/.test(s)) {
          const n = Number(s);
          return { results: [{ label: `${n} in Roman numerals`, value: toRoman(n), primary: true }] };
        }
        const n = fromRoman(s);
        return { results: [{ label: `${s.toUpperCase()} as a number`, value: String(n), primary: true }] };
      } catch (e) {
        return { note: e instanceof Error ? e.message : String(e), error: true };
      }
    },
  },
  "number-to-words": {
    kind: "form",
    fields: [
      { id: "value", label: "Number", type: "text", default: "1,234,567.89" },
      {
        id: "style",
        label: "Style",
        type: "select",
        default: "us",
        options: [
          { value: "us", label: "US (one hundred five)" },
          { value: "uk", label: "UK (one hundred and five)" },
        ],
      },
      {
        id: "case",
        label: "Capitalization",
        type: "select",
        default: "lower",
        options: [
          { value: "lower", label: "lowercase" },
          { value: "sentence", label: "Sentence case" },
          { value: "title", label: "Title Case" },
          { value: "upper", label: "UPPERCASE" },
        ],
      },
    ],
    compute: (v) => {
      if (!String(v.value).trim()) return need("a number");
      try {
        const w = numberToWords(String(v.value), { and: v.style === "uk" });
        const cased =
          v.case === "upper" ? w.toUpperCase() :
          v.case === "title" ? w.replace(/(^|[\s-])([a-z])/g, (_m, s, c) => s + c.toUpperCase()) :
          v.case === "sentence" ? w[0].toUpperCase() + w.slice(1) : w;
        return { results: [{ label: "In words", value: cased, primary: true }] };
      } catch (e) {
        return { note: e instanceof Error ? e.message : String(e), error: true };
      }
    },
  },
  "amount-in-words": {
    kind: "form",
    fields: [
      { id: "amount", label: "Amount", type: "text", default: "12,50,750.50", placeholder: "e.g. 1234.56" },
      { id: "currency", label: "Currency", type: "select", default: "INR", options: (Object.keys(CURRENCIES) as (keyof typeof CURRENCIES)[]).map((k) => ({ value: k, label: `${k} (${CURRENCIES[k].major[1]})` })) },
      { id: "only", label: "End with “only”", type: "toggle", default: true },
      { id: "and", label: "British “and” (one hundred and five)", type: "toggle", default: false },
    ],
    compute: (v) => {
      if (!String(v.amount).trim()) return need("an amount");
      try {
        const w = amountInWords(String(v.amount), v.currency as keyof typeof CURRENCIES, { only: Boolean(v.only), and: Boolean(v.and) });
        return { results: [{ label: "Amount in words", value: w, primary: true }, { label: "Uppercase (for cheques)", value: w.toUpperCase() }] };
      } catch (e) {
        return { note: e instanceof Error ? e.message : String(e), error: true };
      }
    },
  },
  "add-days": {
    kind: "form",
    fields: [
      { id: "start", label: "Start date", type: "date", default: "today" },
      { id: "dir", label: "Direction", type: "select", default: "add", options: [{ value: "add", label: "Add (after)" }, { value: "sub", label: "Subtract (before)" }] },
      { id: "amount", label: "Amount", type: "number", default: 90, min: 0, step: 1 },
      { id: "unit", label: "Unit", type: "select", default: "days", options: [{ value: "days", label: "Days" }, { value: "weeks", label: "Weeks" }, { value: "months", label: "Months" }, { value: "years", label: "Years" }] },
    ],
    compute: (v) => {
      try {
        const start = parseYMD(String(v.start));
        const n = num(v.amount);
        if (!Number.isInteger(n)) return need("a whole number");
        const unit = v.unit as "days" | "weeks" | "months" | "years";
        const t = addToDate(start, v.dir === "sub" ? -n : n, unit);
        return {
          results: [
            { label: `${plural(n, unit.slice(0, -1))} ${v.dir === "sub" ? "before" : "after"} ${ymd(start)}`, value: longDate(t), primary: true },
            { label: "ISO date", value: ymd(t) },
            { label: "Days between", value: fmt(Math.abs(t - start) / 86_400_000) },
          ],
        };
      } catch (e) {
        return { note: e instanceof Error ? e.message : String(e), error: true };
      }
    },
  },
  "age-calculator": {
    kind: "form",
    fields: [
      { id: "birth", label: "Date of birth", type: "date", default: "2000-01-01" },
      { id: "on", label: "Age on", type: "date", default: "today" },
    ],
    compute: (v) => {
      try {
        const b = parseYMD(String(v.birth));
        const on = parseYMD(String(v.on));
        if (b > on) return { note: "The birth date is after the “age on” date.", error: true };
        const { years, months, days } = diffYMD(b, on);
        const totalDays = Math.round((on - b) / 86_400_000);
        const bd = new Date(b);
        let next = Date.UTC(new Date(on).getUTCFullYear(), bd.getUTCMonth(), bd.getUTCDate());
        // Feb 29 birthdays fall on Feb 28 in common years.
        if (new Date(next).getUTCMonth() !== bd.getUTCMonth()) next -= 86_400_000;
        if (next < on) {
          next = Date.UTC(new Date(on).getUTCFullYear() + 1, bd.getUTCMonth(), bd.getUTCDate());
          if (new Date(next).getUTCMonth() !== bd.getUTCMonth()) next -= 86_400_000;
        }
        const untilNext = Math.round((next - on) / 86_400_000);
        return {
          results: [
            { label: "Age", value: `${plural(years, "year")}, ${plural(months, "month")}, ${plural(days, "day")}`, primary: true },
            { label: "Total months", value: fmt(years * 12 + months) },
            { label: "Total weeks", value: fmt(Math.floor(totalDays / 7)) },
            { label: "Total days", value: fmt(totalDays) },
            { label: "Next birthday", value: untilNext === 0 ? "Today. Happy birthday!" : `${longDate(next)} (in ${plural(untilNext, "day")})` },
            { label: "Born on a", value: weekdayOf(b) },
          ],
        };
      } catch (e) {
        return { note: e instanceof Error ? e.message : String(e), error: true };
      }
    },
  },
  "date-difference": {
    kind: "form",
    swap: ["start", "end"],
    fields: [
      { id: "start", label: "Start date", type: "date", default: "today" },
      { id: "end", label: "End date", type: "date", default: "2026-12-31" },
      { id: "inclusive", label: "Count the end date too", type: "toggle", default: false },
    ],
    compute: (v) => {
      try {
        const a = parseYMD(String(v.start));
        const b = parseYMD(String(v.end));
        const [lo, hi] = a <= b ? [a, b] : [b, a];
        const days = Math.round((hi - lo) / 86_400_000) + (v.inclusive ? 1 : 0);
        const { years, months, days: d } = diffYMD(lo, hi);
        const bd = countBusinessDays(lo, v.inclusive ? hi : hi - 86_400_000);
        return {
          results: [
            { label: a > b ? "Days between (end is before start)" : "Days between", value: plural(days, "day"), primary: true },
            { label: "Weeks and days", value: `${plural(Math.floor(days / 7), "week")}, ${plural(days % 7, "day")}` },
            { label: "Years, months, days", value: `${plural(years, "year")}, ${plural(months, "month")}, ${plural(d, "day")}` },
            { label: "Business days (Mon–Fri)", value: fmt(lo === hi && !v.inclusive ? 0 : bd.work) },
            { label: "Hours", value: fmt(days * 24) },
          ],
        };
      } catch (e) {
        return { note: e instanceof Error ? e.message : String(e), error: true };
      }
    },
  },
  "working-days": {
    kind: "form",
    swap: ["start", "end"],
    fields: [
      { id: "start", label: "Start date", type: "date", default: "today" },
      { id: "end", label: "End date", type: "date", default: "2026-12-31" },
      {
        id: "weekend",
        label: "Weekend",
        type: "select",
        default: "sat-sun",
        options: [
          { value: "sat-sun", label: "Saturday and Sunday" },
          { value: "fri-sat", label: "Friday and Saturday" },
          { value: "sun", label: "Sunday only" },
          { value: "none", label: "No weekend" },
        ],
      },
      { id: "holidays", label: "Holidays to skip", type: "textarea", default: "2026-12-25\n2026-12-26", rows: 4, placeholder: "One date per line, YYYY-MM-DD", hint: "One date per line in YYYY-MM-DD form. Holidays on weekends aren't counted twice." },
    ],
    compute: (v) => {
      try {
        const a = parseYMD(String(v.start));
        const b = parseYMD(String(v.end));
        const h = parseHolidays(String(v.holidays));
        const r = countBusinessDays(a, b, v.weekend as WeekendPattern, h.set);
        return {
          results: [
            { label: "Working days (start and end included)", value: fmt(r.work), primary: true },
            { label: "Calendar days", value: fmt(r.total) },
            { label: "Weekend days", value: fmt(r.weekendDays) },
            { label: "Holidays on working days", value: fmt(r.holidayDays) },
          ],
          note: h.invalid.length ? `Ignored: ${h.invalid.slice(0, 5).join(", ")} (use YYYY-MM-DD).` : undefined,
        };
      } catch (e) {
        return { note: e instanceof Error ? e.message : String(e), error: true };
      }
    },
  },
  "week-number": {
    kind: "form",
    fields: [{ id: "date", label: "Date", type: "date", default: "today" }],
    compute: (v) => {
      try {
        const t = parseYMD(String(v.date));
        const w = isoWeek(t);
        const y = new Date(t).getUTCFullYear();
        const doy = dayOfYear(t);
        const len = isLeapYear(y) ? 366 : 365;
        const weeksInYear = isoWeek(Date.UTC(w.year, 11, 28)).week;
        return {
          results: [
            { label: "ISO week number", value: `Week ${w.week}`, primary: true, hint: w.year !== y ? `This date belongs to week ${w.week} of ${w.year}.` : undefined },
            { label: "ISO week date", value: `${w.year}-W${String(w.week).padStart(2, "0")}-${w.weekday}` },
            { label: "Week runs", value: `${longDate(w.monday)} – ${longDate(w.monday + 6 * 86_400_000)}` },
            { label: "Day of the year", value: `${doy} of ${len}` },
            { label: "Days left in the year", value: fmt(len - doy) },
            { label: "Quarter", value: `Q${Math.floor(new Date(t).getUTCMonth() / 3) + 1}` },
            { label: `ISO weeks in ${w.year}`, value: String(weeksInYear) },
          ],
        };
      } catch (e) {
        return { note: e instanceof Error ? e.message : String(e), error: true };
      }
    },
  },
  "iso-8601-formatter": {
    kind: "form",
    fields: [
      { id: "when", label: "Date and time", type: "datetime", default: "now" },
      { id: "zone", label: "That time is in", type: "select", default: "UTC", options: TIME_ZONES.map((z) => ({ value: z, label: zoneLabel(z) })) },
    ],
    compute: (v) => {
      try {
        const zone = String(v.zone);
        const t = zonedToUtc(String(v.when), zone);
        const d = new Date(t);
        const off = zoneOffset(t, zone);
        const w = isoWeek(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
        const utcDay = Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate());
        const rfc2822 = new Intl.DateTimeFormat("en-US", { timeZone: zone, weekday: "short", day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23" })
          .formatToParts(d)
          .reduce((o, p) => ({ ...o, [p.type]: p.value }), {} as Record<string, string>);
        return {
          results: [
            { label: "ISO 8601 (UTC)", value: d.toISOString().replace(".000Z", "Z"), primary: true },
            { label: `ISO 8601 with offset (${zoneLabel(zone)})`, value: isoInZone(t, zone) },
            { label: "RFC 2822 (email headers)", value: `${rfc2822.weekday}, ${rfc2822.day} ${rfc2822.month} ${rfc2822.year} ${rfc2822.hour}:${rfc2822.minute}:${rfc2822.second} ${offsetString(off, false)}` },
            { label: "Unix timestamp (seconds)", value: String(Math.floor(t / 1000)) },
            { label: "Unix timestamp (milliseconds)", value: String(t) },
            { label: "ISO date", value: ymd(utcDay) },
            { label: "ISO week date", value: `${w.year}-W${String(w.week).padStart(2, "0")}-${w.weekday}` },
            { label: "ISO ordinal date", value: `${d.getUTCFullYear()}-${String(dayOfYear(utcDay)).padStart(3, "0")}` },
          ],
        };
      } catch (e) {
        return { note: e instanceof Error ? e.message : String(e), error: true };
      }
    },
  },
  "relative-time": {
    kind: "form",
    live: true,
    fields: [
      { id: "when", label: "Date and time", type: "datetime", default: "2026-01-01T00:00" },
      {
        id: "locale",
        label: "Language",
        type: "select",
        default: "en",
        options: [
          { value: "en", label: "English" }, { value: "es", label: "Español" }, { value: "fr", label: "Français" }, { value: "de", label: "Deutsch" },
          { value: "hi", label: "हिन्दी" }, { value: "pt", label: "Português" }, { value: "ja", label: "日本語" }, { value: "zh", label: "中文" },
        ],
      },
    ],
    compute: (v) => {
      const s = String(v.when);
      if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(s)) return need("a date and time");
      const t = new Date(s).getTime(); // the visitor's own time zone
      const now = typeof v.__now === "number" ? v.__now : Date.now();
      const p = splitDuration(t - now);
      return {
        results: [
          { label: t <= now ? "That was" : "That is", value: relativeTime(t, now, String(v.locale)), primary: true },
          { label: "Exactly", value: `${plural(p.days, "day")}, ${plural(p.hours, "hour")}, ${plural(p.minutes, "minute")}, ${plural(p.seconds, "second")} ${t <= now ? "ago" : "from now"}` },
          { label: "In seconds", value: fmt(Math.round((t - now) / 1000)) },
        ],
      };
    },
  },
  "duration-calculator": {
    kind: "form",
    fields: [{ id: "list", label: "Durations (one per line)", type: "textarea", default: "1h 30m\n2:20:00\n45m\n-15m\nPT1H5M", rows: 6, hint: "Formats: 1h 30m, 2:20:00, 45:10 (min:sec), 90m, 1.5h, 2d 4h, PT1H30M. Start a line with - to subtract." }],
    compute: (v) => {
      const lines = String(v.list).split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
      if (!lines.length) return need("at least one duration");
      let total = 0;
      const bad: string[] = [];
      for (const l of lines) {
        try {
          total += parseDuration(l);
        } catch (e) {
          bad.push(e instanceof Error ? e.message : String(e));
        }
      }
      return {
        results: [
          { label: "Total", value: hms(total), primary: true, hint: "hours:minutes:seconds" },
          { label: "ISO 8601 duration", value: isoDuration(total) },
          { label: "Decimal hours", value: fmt(total / 3600, 8) },
          { label: "Minutes", value: fmt(total / 60, 8) },
          { label: "Seconds", value: fmt(total) },
          { label: "Days, hours, minutes", value: (() => { const p = splitDuration(total * 1000); return `${p.days}d ${p.hours}h ${p.minutes}m ${p.seconds}s`; })() },
        ],
        note: bad.length ? bad.slice(0, 3).join(" ") : undefined,
      };
    },
  },
  "time-calculator": {
    kind: "form",
    fields: [
      { id: "a", label: "Time or duration A", type: "text", default: "22:30:00", placeholder: "e.g. 09:45 or 1h 20m" },
      { id: "op", label: "Operation", type: "select", default: "+", options: [{ value: "+", label: "+ Add" }, { value: "-", label: "− Subtract" }] },
      { id: "b", label: "Time or duration B", type: "text", default: "3h 45m", placeholder: "e.g. 2:30:15 or 45m" },
    ],
    compute: (v) => {
      try {
        const toSecs = (s: string) => (/^\d{1,2}:\d{2}$/.test(s.trim()) ? parseDuration(`${s.trim()}:00`) : parseDuration(s));
        const a = toSecs(String(v.a));
        const b = toSecs(String(v.b));
        const r = v.op === "-" ? a - b : a + b;
        const clock = ((r % 86400) + 86400) % 86400;
        const dayShift = Math.floor(r / 86400);
        return {
          results: [
            { label: "Result as a duration", value: hms(r), primary: true, hint: "hours:minutes:seconds" },
            { label: "As a clock time", value: `${hms(clock).padStart(8, "0")}${dayShift ? ` (${dayShift > 0 ? "+" : ""}${plural(dayShift, "day")})` : ""}` },
            { label: "Decimal hours", value: fmt(r / 3600, 8) },
            { label: "Total minutes", value: fmt(r / 60, 8) },
          ],
        };
      } catch (e) {
        return { note: e instanceof Error ? e.message : String(e), error: true };
      }
    },
  },
  "timezone-converter": {
    kind: "form",
    swap: ["from", "to"],
    fields: [
      { id: "when", label: "Date and time", type: "datetime", default: "now" },
      { id: "from", label: "From time zone", type: "select", default: "Asia/Kolkata", options: TIME_ZONES.map((z) => ({ value: z, label: zoneLabel(z) })) },
      { id: "to", label: "To time zone", type: "select", default: "America/New_York", options: TIME_ZONES.map((z) => ({ value: z, label: zoneLabel(z) })) },
    ],
    compute: (v) => {
      try {
        const from = String(v.from);
        const to = String(v.to);
        const t = zonedToUtc(String(v.when), from);
        const diff = zoneOffset(t, to) - zoneOffset(t, from);
        const major = ["UTC", "America/Los_Angeles", "America/New_York", "Europe/London", "Europe/Berlin", "Asia/Dubai", "Asia/Kolkata", "Asia/Singapore", "Asia/Tokyo", "Australia/Sydney"];
        return {
          results: [
            { label: `In ${zoneLabel(to)}`, value: formatInZone(t, to), primary: true, hint: `UTC${offsetString(zoneOffset(t, to))}` },
            { label: `In ${zoneLabel(from)}`, value: formatInZone(t, from), hint: `UTC${offsetString(zoneOffset(t, from))}` },
            { label: "Time difference", value: diff === 0 ? "Same time" : `${zoneLabel(to)} is ${fmt(Math.abs(diff) / 60)} h ${diff > 0 ? "ahead" : "behind"}` },
          ],
          table: { caption: "The same moment around the world", columns: ["Time zone", "Local time", "UTC offset"], rows: major.map((z) => [zoneLabel(z), formatInZone(t, z), offsetString(zoneOffset(t, z))]) },
        };
      } catch (e) {
        return { note: e instanceof Error ? e.message : String(e), error: true };
      }
    },
  },
  "unix-timestamp": {
    kind: "form",
    live: true,
    fields: [
      { id: "ts", label: "Timestamp to convert", type: "text", default: "1773567000", placeholder: "seconds or milliseconds", hint: "10 digits are read as seconds, 13 as milliseconds." },
      { id: "zone", label: "Show in time zone", type: "select", default: "UTC", options: TIME_ZONES.map((z) => ({ value: z, label: zoneLabel(z) })) },
    ],
    compute: (v) => {
      const now = typeof v.__now === "number" ? v.__now : Date.now();
      const zone = String(v.zone);
      const rows: { label: string; value: string; primary?: boolean; hint?: string }[] = [
        { label: "Current Unix time (seconds)", value: String(Math.floor(now / 1000)), primary: true, hint: "Updates every second" },
        { label: "Current time (milliseconds)", value: String(now) },
      ];
      const raw = String(v.ts).trim();
      if (raw) {
        if (!/^-?\d+(\.\d+)?$/.test(raw)) return { results: rows, note: "A timestamp is a whole number of seconds (or milliseconds) since 1 January 1970 UTC.", error: true };
        const n = Number(raw);
        const ms = Math.abs(n) >= 1e11 ? n : n * 1000;
        const unit = Math.abs(n) >= 1e11 ? "milliseconds" : "seconds";
        rows.push(
          { label: `${raw} (${unit}) in ${zoneLabel(zone)}`, value: formatInZone(ms, zone) },
          { label: "ISO 8601", value: isoInZone(ms, zone) },
          { label: "Relative", value: relativeTime(ms, now) }
        );
      }
      return { results: rows };
    },
  },
  "compound-interest": {
    kind: "form",
    fields: [
      CURRENCY_FIELD,
      { id: "principal", label: "Starting amount", type: "number", default: 10000, min: 0 },
      { id: "rate", label: "Annual interest rate", type: "number", default: 7, suffix: "%" },
      { id: "years", label: "Years", type: "number", default: 10, min: 0, max: 100 },
      {
        id: "freq",
        label: "Compounding",
        type: "select",
        default: "12",
        options: [
          { value: "1", label: "Yearly" }, { value: "2", label: "Every 6 months" }, { value: "4", label: "Quarterly" },
          { value: "12", label: "Monthly" }, { value: "365", label: "Daily" }, { value: "0", label: "Continuously" },
        ],
      },
      { id: "monthly", label: "Monthly contribution", type: "number", default: 200, min: 0 },
    ],
    compute: (v) => {
      const [p, r, y, m] = [num(v.principal), num(v.rate), num(v.years), num(v.monthly) || 0];
      if ([p, r, y].some(Number.isNaN)) return need("the amount, rate and years");
      if (y < 0 || y > 100) return { note: "Use between 0 and 100 years.", error: true };
      const cur = String(v.currency);
      const g = compoundGrowth(p, r, y, Number(v.freq), m);
      return {
        results: [
          { label: `Balance after ${plural(y, "year")}`, value: money(g.balance, cur), primary: true },
          { label: "Total paid in", value: money(g.contributed, cur) },
          { label: "Interest earned", value: money(g.interest, cur) },
          { label: "Growth", value: g.contributed ? `×${fmt(g.balance / g.contributed, 4)}` : "—" },
        ],
        table: { caption: "Year by year", columns: ["Year", "Paid in", "Interest", "Balance"], rows: g.rows.map((x) => [String(x.year), money(x.contributions, cur), money(x.interest, cur), money(x.balance, cur)]) },
      };
    },
  },
  "simple-interest": {
    kind: "form",
    fields: [
      CURRENCY_FIELD,
      { id: "principal", label: "Principal", type: "number", default: 5000, min: 0 },
      { id: "rate", label: "Annual rate", type: "number", default: 8, suffix: "%" },
      { id: "time", label: "Time", type: "number", default: 3, min: 0 },
      { id: "unit", label: "Time unit", type: "select", default: "years", options: [{ value: "years", label: "Years" }, { value: "months", label: "Months" }, { value: "days", label: "Days (365-day year)" }] },
    ],
    compute: (v) => {
      const [p, r, t] = [num(v.principal), num(v.rate), num(v.time)];
      if ([p, r, t].some(Number.isNaN)) return need("principal, rate and time");
      const years = v.unit === "months" ? t / 12 : v.unit === "days" ? t / 365 : t;
      const interest = (p * r * years) / 100;
      const cur = String(v.currency);
      return {
        results: [
          { label: "Interest", value: money(interest, cur), primary: true, hint: "I = P × R × T ÷ 100" },
          { label: "Total amount", value: money(p + interest, cur) },
          { label: "Interest per year", value: money((p * r) / 100, cur) },
        ],
      };
    },
  },
  "emi-calculator": {
    kind: "form",
    fields: [
      { ...CURRENCY_FIELD, default: "INR" } as FormField,
      { id: "amount", label: "Loan amount", type: "number", default: 1000000, min: 0 },
      { id: "rate", label: "Interest rate (per year)", type: "number", default: 9, suffix: "%" },
      { id: "tenure", label: "Tenure", type: "number", default: 5, min: 0 },
      { id: "unit", label: "Tenure in", type: "select", default: "years", options: [{ value: "years", label: "Years" }, { value: "months", label: "Months" }] },
    ],
    compute: (v) => {
      const [p, r, t] = [num(v.amount), num(v.rate), num(v.tenure)];
      if ([p, r, t].some(Number.isNaN)) return need("amount, rate and tenure");
      const months = Math.round(v.unit === "months" ? t : t * 12);
      if (months < 1) return { note: "The tenure must be at least one month.", error: true };
      const cur = String(v.currency);
      const a = amortize(p, r, months);
      return {
        results: [
          { label: "Monthly EMI", value: money(a.payment, cur), primary: true },
          { label: "Total interest", value: money(a.totalInterest, cur) },
          { label: "Total payment", value: money(a.totalPaid, cur) },
          { label: "Interest share", value: `${fmt((a.totalInterest / a.totalPaid) * 100, 4)}%` },
        ],
        table: { caption: "Year by year", columns: ["Year", "Principal paid", "Interest paid", "Balance left"], rows: yearlyRows(a.schedule, cur) },
      };
    },
  },
  "loan-calculator": {
    kind: "form",
    fields: [
      CURRENCY_FIELD,
      { id: "amount", label: "Loan amount", type: "number", default: 25000, min: 0 },
      { id: "rate", label: "Interest rate (per year)", type: "number", default: 7.5, suffix: "%" },
      { id: "years", label: "Term (years)", type: "number", default: 5, min: 0 },
      { id: "extra", label: "Extra payment each month (optional)", type: "number", default: 0, min: 0 },
    ],
    compute: (v) => {
      const [p, r, y] = [num(v.amount), num(v.rate), num(v.years)];
      const extra = num(v.extra) || 0;
      if ([p, r, y].some(Number.isNaN)) return need("amount, rate and term");
      const months = Math.round(y * 12);
      if (months < 1) return { note: "The term must be at least one month.", error: true };
      const cur = String(v.currency);
      const base = amortize(p, r, months);
      const withExtra = extra > 0 ? amortize(p, r, months, extra) : null;
      const results: { label: string; value: string; primary?: boolean; hint?: string }[] = [
        { label: "Monthly payment", value: money(base.payment, cur), primary: true },
        { label: "Total interest", value: money(base.totalInterest, cur) },
        { label: "Total paid", value: money(base.totalPaid, cur) },
      ];
      if (withExtra)
        results.push(
          { label: `Paying ${money(extra, cur)} extra each month`, value: `Paid off in ${plural(withExtra.months, "month")}`, hint: `${plural(months - withExtra.months, "month")} sooner` },
          { label: "Interest saved", value: money(base.totalInterest - withExtra.totalInterest, cur) }
        );
      const sched = (withExtra ?? base).schedule;
      return {
        results,
        table: {
          caption: "Amortization schedule",
          columns: ["Month", "Payment", "Principal", "Interest", "Balance"],
          rows: sched.map((s) => [String(s.month), money(s.payment, cur), money(s.principal, cur), money(s.interest, cur), money(s.balance, cur)]),
        },
        download: {
          filename: "amortization.csv",
          mime: "text/csv",
          content: ["month,payment,principal,interest,balance", ...sched.map((s) => [s.month, s.payment.toFixed(2), s.principal.toFixed(2), s.interest.toFixed(2), s.balance.toFixed(2)].join(","))].join("\n"),
        },
      };
    },
  },
  "mortgage-calculator": {
    kind: "form",
    fields: [
      CURRENCY_FIELD,
      { id: "price", label: "Home price", type: "number", default: 400000, min: 0 },
      { id: "down", label: "Down payment", type: "number", default: 20, min: 0, max: 100, suffix: "%" },
      { id: "rate", label: "Interest rate", type: "number", default: 6.5, suffix: "%" },
      { id: "years", label: "Term", type: "select", default: "30", options: ["10", "15", "20", "25", "30", "40"].map((y) => ({ value: y, label: `${y} years` })) },
      { id: "tax", label: "Property tax per year", type: "number", default: 4800, min: 0 },
      { id: "insurance", label: "Home insurance per year", type: "number", default: 1500, min: 0 },
      { id: "hoa", label: "HOA / service charge per month", type: "number", default: 0, min: 0 },
    ],
    compute: (v) => {
      const [price, down, r] = [num(v.price), num(v.down), num(v.rate)];
      if ([price, down, r].some(Number.isNaN)) return need("price, down payment and rate");
      if (down < 0 || down > 100) return { note: "The down payment must be between 0% and 100%.", error: true };
      const cur = String(v.currency);
      const loan = price * (1 - down / 100);
      const months = Number(v.years) * 12;
      const a = amortize(loan, r, months);
      const tax = (num(v.tax) || 0) / 12;
      const ins = (num(v.insurance) || 0) / 12;
      const hoa = num(v.hoa) || 0;
      const total = a.payment + tax + ins + hoa;
      return {
        results: [
          { label: "Total monthly payment", value: money(total, cur), primary: true },
          { label: "Principal and interest", value: money(a.payment, cur) },
          { label: "Property tax", value: money(tax, cur) },
          { label: "Insurance", value: money(ins, cur) },
          ...(hoa ? [{ label: "HOA / service charge", value: money(hoa, cur) }] : []),
          { label: "Loan amount", value: money(loan, cur), hint: `Down payment ${money(price - loan, cur)}` },
          { label: "Total interest over the term", value: money(a.totalInterest, cur) },
        ],
        note: down < 20 && loan > 0 ? "With less than 20% down, many US lenders also charge mortgage insurance (PMI), which isn't included here." : undefined,
        table: { caption: "Year by year", columns: ["Year", "Principal paid", "Interest paid", "Balance left"], rows: yearlyRows(a.schedule, cur) },
      };
    },
  },
  "sip-calculator": {
    kind: "form",
    fields: [
      { ...CURRENCY_FIELD, default: "INR" } as FormField,
      { id: "monthly", label: "Monthly investment", type: "number", default: 10000, min: 0 },
      { id: "rate", label: "Expected return (per year)", type: "number", default: 12, suffix: "%" },
      { id: "years", label: "Years", type: "number", default: 10, min: 0, max: 60 },
      { id: "stepup", label: "Increase investment each year by", type: "number", default: 0, min: 0, suffix: "%" },
    ],
    compute: (v) => {
      const [m, r, y] = [num(v.monthly), num(v.rate), num(v.years)];
      const step = num(v.stepup) || 0;
      if ([m, r, y].some(Number.isNaN)) return need("investment, return and years");
      const i = r / 100 / 12;
      const months = Math.round(y * 12);
      let value = 0;
      let invested = 0;
      const rows: string[][] = [];
      const cur = String(v.currency);
      for (let k = 1; k <= months; k++) {
        const pay = m * Math.pow(1 + step / 100, Math.floor((k - 1) / 12));
        // Start-of-month instalment, then a month of growth (annuity due), as fund houses quote it.
        value = (value + pay) * (1 + i);
        invested += pay;
        if (k % 12 === 0 || k === months) rows.push([String(Math.ceil(k / 12)), money(invested, cur), money(value - invested, cur), money(value, cur)]);
      }
      return {
        results: [
          { label: "Estimated value", value: money(value, cur), primary: true },
          { label: "Amount invested", value: money(invested, cur) },
          { label: "Estimated returns", value: money(value - invested, cur) },
        ],
        table: { caption: "Year by year", columns: ["Year", "Invested", "Returns", "Value"], rows },
      };
    },
  },
  "savings-goal": {
    kind: "form",
    fields: [
      CURRENCY_FIELD,
      { id: "goal", label: "Savings goal", type: "number", default: 20000, min: 0 },
      { id: "current", label: "Saved so far", type: "number", default: 2000, min: 0 },
      { id: "rate", label: "Interest rate (per year)", type: "number", default: 4, suffix: "%" },
      { id: "mode", label: "I want to know", type: "select", default: "time", options: [{ value: "time", label: "How long it takes" }, { value: "monthly", label: "How much to save per month" }] },
      { id: "monthly", label: "Monthly saving (for “how long”)", type: "number", default: 400, min: 0 },
      { id: "years", label: "Deadline in years (for “how much”)", type: "number", default: 3, min: 0 },
    ],
    compute: (v) => {
      const [goal, cur0, r] = [num(v.goal), num(v.current) || 0, num(v.rate) || 0];
      if (Number.isNaN(goal)) return need("a goal");
      const cur = String(v.currency);
      const i = r / 100 / 12;
      if (cur0 >= goal) return { results: [{ label: "Status", value: "You've already reached your goal", primary: true }] };
      if (v.mode === "monthly") {
        const n = Math.round((num(v.years) || 0) * 12);
        if (n < 1) return { note: "Set a deadline of at least one month.", error: true };
        const grown = cur0 * Math.pow(1 + i, n);
        const perMonth = Math.max(i === 0 ? (goal - grown) / n : ((goal - grown) * i) / (Math.pow(1 + i, n) - 1), 0);
        return {
          results: [
            { label: `Save each month for ${plural(n, "month")}`, value: money(perMonth, cur), primary: true },
            { label: "Total you'll put in", value: money(perMonth * n + cur0, cur) },
            { label: "Interest earned", value: money(goal - perMonth * n - cur0, cur) },
          ],
        };
      }
      const m = num(v.monthly) || 0;
      let bal = cur0;
      let k = 0;
      while (bal < goal - 1e-9 && k < 1200) {
        bal = bal * (1 + i) + m;
        k++;
      }
      if (bal < goal - 1e-9) return { note: "At this rate the goal takes more than 100 years. Try saving more each month.", error: true };
      return {
        results: [
          { label: "Time to reach your goal", value: `${plural(Math.floor(k / 12), "year")}, ${plural(k % 12, "month")}`, primary: true },
          { label: "Months", value: String(k) },
          { label: "Total you'll put in", value: money(cur0 + m * k, cur) },
          { label: "Interest earned", value: money(bal - cur0 - m * k, cur) },
        ],
      };
    },
  },
  "cagr-calculator": {
    kind: "form",
    fields: [
      { id: "start", label: "Starting value", type: "number", default: 10000 },
      { id: "end", label: "Ending value", type: "number", default: 25000 },
      { id: "years", label: "Years", type: "number", default: 5, min: 0 },
    ],
    compute: (v) => {
      const [a, b, y] = [num(v.start), num(v.end), num(v.years)];
      if ([a, b, y].some(Number.isNaN)) return need("start, end and years");
      if (a <= 0 || b < 0) return { note: "CAGR needs a starting value above 0 and an ending value of 0 or more.", error: true };
      if (y <= 0) return { note: "The period must be longer than 0 years.", error: true };
      const cagr = Math.pow(b / a, 1 / y) - 1;
      return {
        results: [
          { label: "CAGR", value: `${fmt(cagr * 100, 6)}%`, primary: true, hint: "Compound annual growth rate" },
          { label: "Total growth", value: `${fmt((b / a - 1) * 100, 6)}%` },
          { label: "Multiple", value: `×${fmt(b / a, 6)}` },
        ],
      };
    },
  },
  "inflation-calculator": {
    kind: "form",
    fields: [
      CURRENCY_FIELD,
      { id: "amount", label: "Amount today", type: "number", default: 1000, min: 0 },
      { id: "rate", label: "Average inflation per year", type: "number", default: 3, suffix: "%" },
      { id: "years", label: "Years", type: "number", default: 10, min: 0, max: 100 },
    ],
    compute: (v) => {
      const [a, r, y] = [num(v.amount), num(v.rate), num(v.years)];
      if ([a, r, y].some(Number.isNaN)) return need("amount, rate and years");
      const f = Math.pow(1 + r / 100, y);
      const cur = String(v.currency);
      return {
        results: [
          { label: `What costs ${money(a, cur)} today will cost`, value: money(a * f, cur), primary: true, hint: `in ${plural(y, "year")}` },
          { label: `${money(a, cur)} in ${plural(y, "year")} will buy what this buys today`, value: money(a / f, cur) },
          { label: "Loss of purchasing power", value: `${fmt((1 - 1 / f) * 100, 6)}%` },
        ],
        table: { caption: "Year by year", columns: ["Year", "Future cost", "Today's value of the amount"], rows: Array.from({ length: Math.min(Math.round(y), 100) }, (_, k) => [String(k + 1), money(a * Math.pow(1 + r / 100, k + 1), cur), money(a / Math.pow(1 + r / 100, k + 1), cur)]) },
      };
    },
  },
  "rule-of-72": {
    kind: "form",
    fields: [
      { id: "mode", label: "Find", type: "select", default: "years", options: [{ value: "years", label: "Years to double, from a rate" }, { value: "rate", label: "Rate needed, from years" }] },
      { id: "value", label: "Rate % (or years)", type: "number", default: 8 },
    ],
    compute: (v) => {
      const x = num(v.value);
      if (Number.isNaN(x)) return need("a number");
      if (x <= 0) return { note: "Use a value above 0.", error: true };
      if (v.mode === "rate") {
        return {
          results: [
            { label: `Rate to double in ${plural(x, "year")} (rule of 72)`, value: `${fmt(72 / x, 6)}%`, primary: true },
            { label: "Exact rate", value: `${fmt((Math.pow(2, 1 / x) - 1) * 100, 6)}%` },
          ],
        };
      }
      return {
        results: [
          { label: `Years to double at ${fmt(x)}% (rule of 72)`, value: fmt(72 / x, 4), primary: true },
          { label: "Exact years", value: fmt(Math.log(2) / Math.log(1 + x / 100), 6) },
          { label: "Years to triple (rule of 114)", value: fmt(114 / x, 4) },
          { label: "Years to quadruple (rule of 144)", value: fmt(144 / x, 4) },
        ],
      };
    },
  },
  "bmi-calculator": {
    kind: "form",
    fields: [
      { id: "units", label: "Units", type: "select", default: "metric", options: [{ value: "metric", label: "Metric (cm, kg)" }, { value: "imperial", label: "Imperial (ft, in, lb)" }] },
      { id: "height", label: "Height (cm, or feet)", type: "number", default: 175, min: 0 },
      { id: "inches", label: "Extra inches (imperial only)", type: "number", default: 0, min: 0, max: 11.99 },
      { id: "weight", label: "Weight (kg or lb)", type: "number", default: 70, min: 0 },
    ],
    compute: (v) => {
      const imperial = v.units === "imperial";
      const h = num(v.height);
      const w = num(v.weight);
      if ([h, w].some(Number.isNaN) || h <= 0 || w <= 0) return need("your height and weight");
      const m = imperial ? (h * 12 + (num(v.inches) || 0)) * 0.0254 : h / 100;
      const kg = imperial ? w * 0.45359237 : w;
      const bmi = kg / (m * m);
      const lo = 18.5 * m * m;
      const hi = 24.9 * m * m;
      const show = (k: number) => (imperial ? `${fmt(k / 0.45359237, 4)} lb` : `${fmt(k, 4)} kg`);
      return {
        results: [
          { label: "Your BMI", value: fmt(bmi, 3), primary: true, hint: bmiCategory(bmi) },
          { label: "Category (WHO, adults)", value: bmiCategory(bmi) },
          { label: "Healthy weight for your height", value: `${show(lo)} – ${show(hi)}` },
          { label: "BMI Prime", value: fmt(bmi / 25, 3), hint: "BMI ÷ 25; above 1.0 is over the healthy range" },
        ],
        note: "BMI is a rough screening measure for adults. It doesn't account for muscle, age, sex or ethnicity and is not a diagnosis.",
      };
    },
  },
  "calorie-calculator": {
    kind: "form",
    fields: [
      { id: "sex", label: "Sex", type: "select", default: "female", options: [{ value: "female", label: "Female" }, { value: "male", label: "Male" }] },
      { id: "age", label: "Age", type: "number", default: 30, min: 15, max: 100 },
      { id: "units", label: "Units", type: "select", default: "metric", options: [{ value: "metric", label: "Metric (cm, kg)" }, { value: "imperial", label: "Imperial (in, lb)" }] },
      { id: "height", label: "Height (cm or inches)", type: "number", default: 165, min: 0 },
      { id: "weight", label: "Weight (kg or lb)", type: "number", default: 62, min: 0 },
      {
        id: "activity",
        label: "Activity level",
        type: "select",
        default: "1.375",
        options: [
          { value: "1.2", label: "Sedentary (little or no exercise)" },
          { value: "1.375", label: "Light (exercise 1–3 days a week)" },
          { value: "1.55", label: "Moderate (3–5 days a week)" },
          { value: "1.725", label: "Active (6–7 days a week)" },
          { value: "1.9", label: "Very active (hard training or physical job)" },
        ],
      },
    ],
    compute: (v) => {
      const [age, h, w] = [num(v.age), num(v.height), num(v.weight)];
      if ([age, h, w].some(Number.isNaN) || h <= 0 || w <= 0) return need("age, height and weight");
      if (age < 15) return { note: "These formulas are for adults and older teenagers (15+).", error: true };
      const imperial = v.units === "imperial";
      const kg = imperial ? w * 0.45359237 : w;
      const cm = imperial ? h * 2.54 : h;
      const bmr = bmrMifflin(v.sex as "male" | "female", kg, cm, age);
      const tdee = bmr * Number(v.activity);
      const kcal = (n: number) => `${Math.round(n).toLocaleString("en-US")} kcal/day`;
      const floor = v.sex === "male" ? 1500 : 1200;
      return {
        results: [
          { label: "Calories to maintain your weight", value: kcal(tdee), primary: true, hint: "Total daily energy expenditure (TDEE)" },
          { label: "To lose about 0.5 kg (1 lb) a week", value: kcal(Math.max(tdee - 500, floor)) },
          { label: "To lose about 0.25 kg (0.5 lb) a week", value: kcal(Math.max(tdee - 250, floor)) },
          { label: "To gain about 0.25 kg (0.5 lb) a week", value: kcal(tdee + 250) },
          { label: "Basal metabolic rate (at rest)", value: kcal(bmr) },
        ],
        note: "Estimates from the Mifflin–St Jeor equation. Individual needs vary; for medical or significant diet changes, ask a doctor or dietitian.",
      };
    },
  },
  "discount-calculator": {
    kind: "form",
    fields: [
      CURRENCY_FIELD,
      { id: "price", label: "Original price", type: "number", default: 120, min: 0 },
      { id: "discount", label: "Discount", type: "number", default: 25, min: 0, max: 100, suffix: "%" },
      { id: "extra", label: "Extra discount on top (optional)", type: "number", default: 10, min: 0, max: 100, suffix: "%" },
    ],
    compute: (v) => {
      const [p, d] = [num(v.price), num(v.discount)];
      const e = num(v.extra) || 0;
      if ([p, d].some(Number.isNaN)) return need("price and discount");
      if (d < 0 || d > 100 || e < 0 || e > 100) return { note: "Discounts must be between 0% and 100%.", error: true };
      const cur = String(v.currency);
      const after1 = p * (1 - d / 100);
      const final = after1 * (1 - e / 100);
      const effective = p ? (1 - final / p) * 100 : 0;
      return {
        results: [
          { label: "You pay", value: money(final, cur), primary: true },
          { label: "You save", value: money(p - final, cur) },
          { label: "Total discount", value: `${fmt(effective, 6)}%`, hint: e ? `${fmt(d)}% then ${fmt(e)}% is not ${fmt(d + e)}%` : undefined },
          ...(e ? [{ label: `Price after ${fmt(d)}% only`, value: money(after1, cur) }] : []),
        ],
      };
    },
  },
  "tip-calculator": {
    kind: "form",
    fields: [
      CURRENCY_FIELD,
      { id: "bill", label: "Bill amount", type: "number", default: 84.5, min: 0 },
      { id: "tip", label: "Tip", type: "number", default: 18, min: 0, suffix: "%" },
      { id: "people", label: "Number of people", type: "number", default: 3, min: 1, step: 1 },
      { id: "roundUp", label: "Round each person's share up to a whole amount", type: "toggle", default: false },
    ],
    compute: (v) => {
      const [b, t, n] = [num(v.bill), num(v.tip), num(v.people)];
      if ([b, t, n].some(Number.isNaN)) return need("bill, tip and people");
      if (!Number.isInteger(n) || n < 1) return { note: "The number of people must be a whole number of 1 or more.", error: true };
      const cur = String(v.currency);
      const tip = (b * t) / 100;
      let each = (b + tip) / n;
      if (v.roundUp) each = Math.ceil(each);
      return {
        results: [
          { label: n > 1 ? "Each person pays" : "Total to pay", value: money(n > 1 ? each : v.roundUp ? each : b + tip, cur), primary: true },
          { label: "Tip", value: money(v.roundUp ? each * n - b : tip, cur), hint: v.roundUp ? `${fmt(((each * n - b) / b) * 100, 4)}% after rounding up` : undefined },
          { label: "Total with tip", value: money(v.roundUp ? each * n : b + tip, cur) },
        ],
      };
    },
  },
  "split-bill": {
    kind: "form",
    fields: [
      CURRENCY_FIELD,
      { id: "subtotal", label: "Bill before tax and tip", type: "number", default: 150, min: 0 },
      { id: "tax", label: "Tax", type: "number", default: 8, min: 0, suffix: "%" },
      { id: "tip", label: "Tip (on the amount before tax)", type: "number", default: 15, min: 0, suffix: "%" },
      { id: "people", label: "Number of people", type: "number", default: 4, min: 1, step: 1 },
    ],
    compute: (v) => {
      const [s, tx, tp, n] = [num(v.subtotal), num(v.tax) || 0, num(v.tip) || 0, num(v.people)];
      if (Number.isNaN(s) || Number.isNaN(n)) return need("the bill and the number of people");
      if (!Number.isInteger(n) || n < 1) return { note: "The number of people must be a whole number of 1 or more.", error: true };
      const cur = String(v.currency);
      const tax = (s * tx) / 100;
      const tip = (s * tp) / 100;
      const total = s + tax + tip;
      // Split in cents so the shares always add up to the total exactly.
      const cents = Math.round(total * 100);
      const base = Math.floor(cents / n);
      const extra = cents - base * n;
      return {
        results: [
          { label: "Each person pays", value: money(base / 100, cur), primary: true, hint: extra ? `${extra} ${extra === 1 ? "person pays" : "people pay"} ${money((base + 1) / 100, cur)} so it adds up exactly` : undefined },
          { label: "Tax", value: money(tax, cur) },
          { label: "Tip", value: money(tip, cur) },
          { label: "Total", value: money(total, cur) },
        ],
      };
    },
  },
  "vat-calculator": {
    kind: "form",
    fields: [
      CURRENCY_FIELD,
      { id: "amount", label: "Amount", type: "number", default: 100, min: 0 },
      { id: "rate", label: "Tax rate", type: "number", default: 20, min: 0, suffix: "%" },
      { id: "mode", label: "The amount is", type: "select", default: "net", options: [{ value: "net", label: "Before tax (add tax)" }, { value: "gross", label: "Including tax (remove tax)" }] },
    ],
    compute: (v) => {
      const [a, r] = [num(v.amount), num(v.rate)];
      if ([a, r].some(Number.isNaN)) return need("amount and rate");
      const cur = String(v.currency);
      const net = v.mode === "gross" ? a / (1 + r / 100) : a;
      const tax = net * (r / 100);
      return {
        results: [
          { label: v.mode === "gross" ? "Price before tax" : "Price including tax", value: money(v.mode === "gross" ? net : net + tax, cur), primary: true },
          { label: "Tax amount", value: money(tax, cur) },
          { label: "Net (before tax)", value: money(net, cur) },
          { label: "Gross (including tax)", value: money(net + tax, cur) },
        ],
      };
    },
  },
  "unit-price": {
    kind: "form",
    fields: [
      CURRENCY_FIELD,
      { id: "unit", label: "Unit", type: "text", default: "100 g", placeholder: "e.g. kg, litre, piece" },
      { id: "per", label: "Compare price per how many of the quantity", type: "number", default: 100, min: 0 },
      { id: "items", label: "Name, price, quantity (one per line)", type: "textarea", default: "Small pack, 2.49, 250\nFamily pack, 6.99, 750\nBulk bag, 11.50, 1500", rows: 5, hint: "Quantity in the unit you compare by, e.g. grams." },
    ],
    compute: (v) => {
      const { items, bad } = compareUnitPrices(String(v.items));
      if (items.length < 2) return need("at least two products");
      const cur = String(v.currency);
      const per = num(v.per) || 1;
      const best = items[0];
      const worst = items[items.length - 1];
      return {
        results: [
          { label: "Best value", value: best.name, primary: true, hint: `${money(best.per * per, cur)} per ${String(v.unit)}` },
          { label: `Saving vs. ${worst.name}`, value: `${fmt((1 - best.per / worst.per) * 100, 4)}% cheaper per unit` },
        ],
        table: { columns: ["Product", "Price", "Quantity", `Price per ${String(v.unit)}`], rows: items.map((x) => [x.name, money(x.price, cur), fmt(x.qty), money(x.per * per, cur)]) },
        note: bad.length ? `Skipped line${bad.length > 1 ? "s" : ""} ${bad.join(", ")}: write each as name, price, quantity.` : undefined,
      };
    },
  },
  "fuel-cost-calculator": {
    kind: "form",
    fields: [
      CURRENCY_FIELD,
      { id: "distance", label: "Distance", type: "number", default: 350, min: 0 },
      { id: "distUnit", label: "Distance unit", type: "select", default: "km", options: [{ value: "km", label: "Kilometres" }, { value: "mi", label: "Miles" }] },
      { id: "economy", label: "Fuel economy", type: "number", default: 6.5, min: 0 },
      {
        id: "ecoUnit",
        label: "Economy unit",
        type: "select",
        default: "l100",
        options: [
          { value: "l100", label: "L/100 km" }, { value: "kml", label: "km/L" },
          { value: "mpg_us", label: "MPG (US gallon)" }, { value: "mpg_uk", label: "MPG (UK gallon)" },
        ],
      },
      { id: "price", label: "Fuel price", type: "number", default: 1.75, min: 0 },
      { id: "priceUnit", label: "Price per", type: "select", default: "l", options: [{ value: "l", label: "Litre" }, { value: "gal_us", label: "US gallon" }, { value: "gal_uk", label: "UK gallon" }] },
      { id: "round", label: "Return trip (double the distance)", type: "toggle", default: false },
    ],
    compute: (v) => {
      const [d0, e, p] = [num(v.distance), num(v.economy), num(v.price)];
      if ([d0, e, p].some(Number.isNaN) || e <= 0) return need("distance, economy and price");
      const km = (v.distUnit === "mi" ? d0 * 1.609344 : d0) * (v.round ? 2 : 1);
      const litresPer100 = v.ecoUnit === "l100" ? e : v.ecoUnit === "kml" ? 100 / e : v.ecoUnit === "mpg_us" ? 235.214583 / e : 282.480936 / e;
      const litres = (km * litresPer100) / 100;
      const pricePerLitre = v.priceUnit === "gal_us" ? p / 3.785411784 : v.priceUnit === "gal_uk" ? p / 4.54609 : p;
      const cost = litres * pricePerLitre;
      const cur = String(v.currency);
      const distLabel = v.distUnit === "mi" ? "mile" : "km";
      const dist = v.distUnit === "mi" ? km / 1.609344 : km;
      return {
        results: [
          { label: v.round ? "Fuel cost (return trip)" : "Fuel cost", value: money(cost, cur), primary: true },
          { label: "Fuel needed", value: `${fmt(litres, 4)} L (${fmt(litres / 3.785411784, 4)} US gal)` },
          { label: `Cost per ${distLabel}`, value: money(cost / dist, cur) },
          { label: "Economy", value: `${fmt(litresPer100, 4)} L/100 km · ${fmt(235.214583 / litresPer100, 4)} MPG (US)` },
        ],
      };
    },
  },
  "electricity-cost-calculator": {
    kind: "form",
    fields: [
      CURRENCY_FIELD,
      { id: "watts", label: "Power", type: "number", default: 1500, min: 0, suffix: "W" },
      { id: "hours", label: "Hours used per day", type: "number", default: 3, min: 0, max: 24 },
      { id: "price", label: "Electricity price per kWh", type: "number", default: 0.17, min: 0 },
      { id: "days", label: "Days used per month", type: "number", default: 30, min: 0, max: 31 },
    ],
    compute: (v) => {
      const [w, h, p] = [num(v.watts), num(v.hours), num(v.price)];
      const days = num(v.days);
      if ([w, h, p].some(Number.isNaN)) return need("power, hours and price");
      if (h > 24) return { note: "A day has at most 24 hours.", error: true };
      const kwhDay = (w * h) / 1000;
      const perMonth = Number.isNaN(days) ? 30 : days;
      const cur = String(v.currency);
      return {
        results: [
          { label: "Cost per month", value: money(kwhDay * perMonth * p, cur), primary: true },
          { label: "Cost per day of use", value: money(kwhDay * p, cur) },
          { label: "Cost per year", value: money(kwhDay * perMonth * 12 * p, cur) },
          { label: "Energy per day", value: `${fmt(kwhDay, 4)} kWh` },
          { label: "Energy per year", value: `${fmt(kwhDay * perMonth * 12, 6)} kWh` },
        ],
      };
    },
  },
  "pace-calculator": {
    kind: "form",
    fields: [
      { id: "distance", label: "Distance", type: "number", default: 10, min: 0 },
      { id: "unit", label: "Unit", type: "select", default: "km", options: [{ value: "km", label: "Kilometres" }, { value: "mi", label: "Miles" }] },
      { id: "time", label: "Time", type: "text", default: "52:30", placeholder: "h:mm:ss or mm:ss" },
    ],
    compute: (v) => {
      const d = num(v.distance);
      if (Number.isNaN(d) || d <= 0) return need("a distance");
      let secs: number;
      try {
        secs = parseDuration(String(v.time));
      } catch {
        return { note: "Enter the time as h:mm:ss or mm:ss, for example 52:30.", error: true };
      }
      if (secs <= 0) return need("a time");
      const km = v.unit === "mi" ? d * 1.609344 : d;
      const paceKm = secs / km;
      const pace = (s: number) => `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, "0")}`;
      const predict = (targetKm: number) => hms(secs * Math.pow(targetKm / km, 1.06));
      return {
        results: [
          { label: "Pace per km", value: `${pace(paceKm)} /km`, primary: true },
          { label: "Pace per mile", value: `${pace(paceKm * 1.609344)} /mi` },
          { label: "Speed", value: `${fmt((km / secs) * 3600, 4)} km/h · ${fmt((km / 1.609344 / secs) * 3600, 4)} mph` },
        ],
        table: {
          caption: "Predicted race times (Riegel formula)",
          columns: ["Race", "Predicted time"],
          rows: [["5 km", 5], ["10 km", 10], ["Half marathon", 21.0975], ["Marathon", 42.195]].map(([n, k]) => [String(n), predict(Number(k))]),
        },
      };
    },
  },
  "aspect-ratio": {
    kind: "form",
    fields: [
      { id: "w", label: "Width", type: "number", default: 1920, min: 0 },
      { id: "h", label: "Height", type: "number", default: 1080, min: 0 },
      { id: "nw", label: "New width (to find the height)", type: "number", default: 1280, min: 0 },
      { id: "nh", label: "New height (to find the width)", type: "number", default: "" as unknown as number, min: 0 },
    ],
    compute: (v) => {
      const [w, h] = [num(v.w), num(v.h)];
      if ([w, h].some(Number.isNaN) || w <= 0 || h <= 0) return need("a width and height above 0");
      const [a, b] = simplifyRatio([w, h]);
      const nw = num(v.nw);
      const nh = num(v.nh);
      const known: Record<string, string> = { "16:9": "Widescreen HD", "4:3": "Classic TV / iPad", "21:9": "Ultrawide", "1:1": "Square", "3:2": "35 mm photo", "9:16": "Vertical video", "5:4": "Old monitor", "16:10": "Laptop" };
      return {
        results: [
          { label: "Aspect ratio", value: `${a}:${b}`, primary: true, hint: known[`${a}:${b}`] },
          { label: "As a decimal", value: `${fmt(w / h, 6)} : 1` },
          ...(!Number.isNaN(nw) && nw > 0 ? [{ label: `Height for width ${fmt(nw)}`, value: fmt((nw * h) / w, 6) }] : []),
          ...(!Number.isNaN(nh) && nh > 0 ? [{ label: `Width for height ${fmt(nh)}`, value: fmt((nh * w) / h, 6) }] : []),
        ],
      };
    },
  },
  "dpi-calculator": {
    kind: "form",
    fields: [
      { id: "mode", label: "I know", type: "select", default: "pixels", options: [{ value: "pixels", label: "Pixels → print size" }, { value: "print", label: "Print size → pixels needed" }] },
      { id: "a", label: "Width (px, or inches)", type: "number", default: 3000, min: 0 },
      { id: "b", label: "Height (px, or inches)", type: "number", default: 2000, min: 0 },
      { id: "dpi", label: "DPI / PPI", type: "number", default: 300, min: 1 },
    ],
    compute: (v) => {
      const [a, b, dpi] = [num(v.a), num(v.b), num(v.dpi)];
      if ([a, b, dpi].some(Number.isNaN) || dpi <= 0) return need("width, height and DPI");
      if (v.mode === "print") {
        return {
          results: [
            { label: `Pixels for ${fmt(a)} × ${fmt(b)} in at ${fmt(dpi)} DPI`, value: `${fmt(Math.ceil(a * dpi))} × ${fmt(Math.ceil(b * dpi))} px`, primary: true },
            { label: "Megapixels", value: fmt((Math.ceil(a * dpi) * Math.ceil(b * dpi)) / 1e6, 4) },
            { label: "Print size in cm", value: `${fmt(a * 2.54, 4)} × ${fmt(b * 2.54, 4)} cm` },
          ],
        };
      }
      return {
        results: [
          { label: `Print size at ${fmt(dpi)} DPI`, value: `${fmt(a / dpi, 4)} × ${fmt(b / dpi, 4)} in`, primary: true },
          { label: "In centimetres", value: `${fmt((a / dpi) * 2.54, 4)} × ${fmt((b / dpi) * 2.54, 4)} cm` },
          { label: "At 150 DPI (posters, viewed from afar)", value: `${fmt(a / 150, 4)} × ${fmt(b / 150, 4)} in` },
          { label: "Megapixels", value: fmt((a * b) / 1e6, 4) },
        ],
      };
    },
  },
  "resolution-calculator": {
    kind: "form",
    fields: [
      { id: "w", label: "Width (px)", type: "number", default: 2560, min: 0 },
      { id: "h", label: "Height (px)", type: "number", default: 1440, min: 0 },
      { id: "diag", label: "Screen diagonal (inches, optional)", type: "number", default: 27, min: 0 },
    ],
    compute: (v) => {
      const [w, h] = [num(v.w), num(v.h)];
      if ([w, h].some(Number.isNaN) || w <= 0 || h <= 0) return need("a width and height");
      const diag = num(v.diag);
      const [a, b] = simplifyRatio([w, h]);
      const ppi = Math.hypot(w, h) / diag;
      const results: { label: string; value: string; primary?: boolean; hint?: string }[] = [
        { label: "Megapixels", value: `${fmt((w * h) / 1e6, 4)} MP`, primary: true, hint: `${fmt(w * h)} pixels` },
        { label: "Aspect ratio", value: `${a}:${b}` },
      ];
      if (!Number.isNaN(diag) && diag > 0) {
        const widthIn = (diag * w) / Math.hypot(w, h);
        results.push(
          { label: "Pixel density", value: `${fmt(ppi, 4)} PPI` },
          { label: "Dot pitch", value: `${fmt(25.4 / ppi, 4)} mm` },
          { label: "Screen size", value: `${fmt(widthIn, 4)} × ${fmt((widthIn * h) / w, 4)} in` }
        );
      }
      return { results };
    },
  },
  "dice-roller": {
    kind: "form",
    random: true,
    fields: [
      {
        id: "mode",
        label: "Roll",
        type: "select",
        default: "2d6",
        options: [
          { value: "coin", label: "Flip a coin" }, { value: "d4", label: "d4" }, { value: "d6", label: "d6 (one die)" },
          { value: "2d6", label: "2d6 (two dice)" }, { value: "d8", label: "d8" }, { value: "d10", label: "d10" },
          { value: "d12", label: "d12" }, { value: "d20", label: "d20" }, { value: "d100", label: "d100 (percentile)" },
          { value: "custom", label: "Custom notation…" },
        ],
      },
      { id: "custom", label: "Custom dice (e.g. 4d6+2)", type: "text", default: "3d8+2" },
    ],
    compute: (v) => {
      if (v.mode === "coin") {
        const heads = randInt(2) === 0;
        return { results: [{ label: "Coin flip", value: heads ? "Heads" : "Tails", primary: true }] };
      }
      try {
        const r = rollDice(v.mode === "custom" ? String(v.custom) : String(v.mode));
        const notation = v.mode === "custom" ? String(v.custom).replace(/\s/g, "") : String(v.mode);
        return {
          results: [
            { label: `Total (${notation})`, value: String(r.total), primary: true },
            { label: "Each die", value: r.rolls.join(", ") + (r.mod ? ` (${r.mod > 0 ? "+" : "−"}${Math.abs(r.mod)})` : "") },
            { label: "Possible range", value: `${r.min} to ${r.max}` },
          ],
        };
      } catch (e) {
        return { note: e instanceof Error ? e.message : String(e), error: true };
      }
    },
  },
  "random-number": {
    kind: "form",
    random: true,
    fields: [
      { id: "min", label: "Minimum", type: "number", default: 1 },
      { id: "max", label: "Maximum", type: "number", default: 100 },
      { id: "count", label: "How many", type: "number", default: 1, min: 1, max: 1000, step: 1 },
      { id: "decimals", label: "Decimal places (0 for whole numbers)", type: "number", default: 0, min: 0, max: 6, step: 1 },
      { id: "unique", label: "No repeats", type: "toggle", default: false },
      { id: "sort", label: "Sort the results", type: "toggle", default: false },
    ],
    compute: (v) => {
      const [lo, hi, n, dp] = [num(v.min), num(v.max), num(v.count), num(v.decimals) || 0];
      if ([lo, hi, n].some(Number.isNaN)) return need("a minimum, maximum and count");
      if (lo > hi) return { note: "The minimum is larger than the maximum.", error: true };
      if (!Number.isInteger(n) || n < 1 || n > 1000) return { note: "Generate between 1 and 1000 numbers at once.", error: true };
      const scale = 10 ** Math.min(Math.max(Math.trunc(dp), 0), 6);
      const a = Math.ceil(lo * scale);
      const b = Math.floor(hi * scale);
      const available = b - a + 1;
      if (available < 1) return { note: "No number with that many decimals fits between the minimum and maximum.", error: true };
      if (v.unique && n > available) return { note: `Only ${fmt(available)} different values exist in that range.`, error: true };
      const picked: number[] = [];
      const seen = new Set<number>();
      while (picked.length < n) {
        const x = randRange(a, b);
        if (v.unique && seen.has(x)) continue;
        seen.add(x);
        picked.push(x);
      }
      if (v.sort) picked.sort((x, y) => x - y);
      const out = picked.map((x) => (x / scale).toFixed(Math.min(Math.max(Math.trunc(dp), 0), 6)));
      return {
        results: [{ label: n === 1 ? "Your number" : `${n} numbers`, value: out.join(n > 20 ? "\n" : ", "), primary: true }],
        download: n > 20 ? { filename: "random-numbers.txt", content: out.join("\n"), mime: "text/plain" } : undefined,
      };
    },
  },
  "random-picker": {
    kind: "form",
    random: true,
    fields: [
      { id: "items", label: "Entries (one per line)", type: "textarea", default: "Alice\nBob\nCharlie\nDiana\nEthan\nFatima\nGeorge", rows: 7 },
      { id: "count", label: "How many to pick", type: "number", default: 1, min: 1, step: 1 },
      { id: "mode", label: "Mode", type: "select", default: "pick", options: [{ value: "pick", label: "Pick winners (no repeats)" }, { value: "shuffle", label: "Shuffle the whole list" }, { value: "teams", label: "Split into teams" }] },
      { id: "teams", label: "Number of teams", type: "number", default: 2, min: 2, step: 1 },
    ],
    compute: (v) => {
      const items = [...new Set(String(v.items).split(/\r?\n/).map((s) => s.trim()).filter(Boolean))];
      if (items.length < 2) return need("at least two entries");
      const a = [...items];
      for (let i = a.length - 1; i > 0; i--) {
        const j = randInt(i + 1);
        [a[i], a[j]] = [a[j], a[i]];
      }
      if (v.mode === "shuffle") return { results: [{ label: "Shuffled order", value: a.map((x, i) => `${i + 1}. ${x}`).join("\n"), primary: true }] };
      if (v.mode === "teams") {
        const t = num(v.teams);
        if (!Number.isInteger(t) || t < 2 || t > a.length) return { note: `Choose between 2 and ${a.length} teams.`, error: true };
        const teams: string[][] = Array.from({ length: t }, () => []);
        a.forEach((x, i) => teams[i % t].push(x));
        return { results: teams.map((m, i) => ({ label: `Team ${i + 1}`, value: m.join(", "), primary: i === 0 })) };
      }
      const n = num(v.count);
      if (!Number.isInteger(n) || n < 1 || n > a.length) return { note: `Pick between 1 and ${a.length}.`, error: true };
      return { results: [{ label: n === 1 ? "Winner" : `${n} winners`, value: a.slice(0, n).join(", "), primary: true }] };
    },
  },
  "random-name": {
    kind: "form",
    random: true,
    fields: [
      { id: "kind", label: "Generate", type: "select", default: "full", options: [{ value: "full", label: "Full names" }, { value: "first", label: "First names" }, { value: "username", label: "Usernames" }, { value: "email", label: "Test email addresses" }] },
      { id: "count", label: "How many", type: "number", default: 10, min: 1, max: 500, step: 1 },
    ],
    compute: (v) => {
      const n = num(v.count);
      if (!Number.isInteger(n) || n < 1 || n > 500) return { note: "Generate between 1 and 500 at once.", error: true };
      const list = Array.from({ length: n }, () => randomName(v.kind as "full" | "first" | "username" | "email"));
      return {
        results: [{ label: `${n} ${String(v.kind) === "email" ? "addresses" : "names"}`, value: list.join("\n"), primary: true }],
        download: { filename: "random-names.txt", content: list.join("\n"), mime: "text/plain" },
      };
    },
  },
  "random-color": {
    kind: "form",
    random: true,
    fields: [
      { id: "count", label: "How many", type: "number", default: 6, min: 1, max: 48, step: 1 },
      { id: "style", label: "Style", type: "select", default: "any", options: [{ value: "any", label: "Any colour" }, { value: "pastel", label: "Pastel" }, { value: "vivid", label: "Vivid" }, { value: "dark", label: "Dark" }] },
    ],
    compute: (v) => {
      const n = num(v.count);
      if (!Number.isInteger(n) || n < 1 || n > 48) return { note: "Generate between 1 and 48 colours at once.", error: true };
      const colors = Array.from({ length: n }, () => randomColor(v.style as "any" | "pastel" | "vivid" | "dark"));
      const cols = Math.min(n, 6);
      const size = 72;
      const rects = colors
        .map(([r, g, b], i) => `<rect x="${(i % cols) * (size + 8)}" y="${Math.floor(i / cols) * (size + 8)}" width="${size}" height="${size}" rx="12" fill="${toHex(r, g, b)}"/>`)
        .join("");
      const w = cols * (size + 8) - 8;
      const h = Math.ceil(n / cols) * (size + 8) - 8;
      return {
        svg: `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" role="img" aria-label="Colour swatches">${rects}</svg>`,
        table: {
          columns: ["HEX", "RGB", "HSL"],
          rows: colors.map(([r, g, b]) => {
            const [hh, s, l] = rgbToHslTriple(r, g, b);
            return [toHex(r, g, b), `rgb(${r}, ${g}, ${b})`, `hsl(${hh}, ${s}%, ${l}%)`];
          }),
        },
        download: { filename: "colors.txt", content: colors.map(([r, g, b]) => toHex(r, g, b)).join("\n"), mime: "text/plain" },
      };
    },
  },
  "world-clock": {
    kind: "form",
    live: true,
    fields: [
      { id: "hour12", label: "12-hour clock (AM/PM)", type: "toggle", default: false },
      { id: "extra", label: "Add time zones (one per line, e.g. Asia/Seoul)", type: "textarea", default: "", rows: 3, placeholder: "Asia/Seoul\nAmerica/Chicago" },
    ],
    compute: (v) => {
      const now = typeof v.__now === "number" ? v.__now : Date.now();
      const extra = String(v.extra).split(/\r?\n/).map((s) => s.trim()).filter(Boolean);
      const bad: string[] = [];
      const valid = extra.filter((z) => {
        try {
          new Intl.DateTimeFormat("en", { timeZone: z });
          return true;
        } catch {
          bad.push(z);
          return false;
        }
      });
      const zones = ["UTC", "America/Los_Angeles", "America/New_York", "America/Sao_Paulo", "Europe/London", "Europe/Paris", "Africa/Lagos", "Asia/Dubai", "Asia/Kolkata", "Asia/Singapore", "Asia/Shanghai", "Asia/Tokyo", "Australia/Sydney", "Pacific/Auckland", ...valid];
      const time = (z: string) =>
        new Intl.DateTimeFormat("en-GB", { timeZone: z, hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: Boolean(v.hour12) }).format(new Date(now));
      const day = (z: string) => new Intl.DateTimeFormat("en-GB", { timeZone: z, weekday: "short", day: "numeric", month: "short" }).format(new Date(now));
      const here = Intl.DateTimeFormat().resolvedOptions().timeZone;
      return {
        results: [{ label: `Your time (${zoneLabel(here)})`, value: time(here), primary: true, hint: day(here) }],
        table: { columns: ["City", "Time", "Date", "UTC offset"], rows: zones.map((z) => [zoneLabel(z), time(z), day(z), offsetString(zoneOffset(now, z))]) },
        note: bad.length ? `Unknown time zone${bad.length > 1 ? "s" : ""}: ${bad.join(", ")}. Use names like Europe/Madrid.` : undefined,
      };
    },
  },
  "countdown-timer": {
    kind: "form",
    live: true,
    fields: [
      { id: "event", label: "Event name", type: "text", default: "New Year" },
      { id: "when", label: "Date and time", type: "datetime", default: "2027-01-01T00:00" },
    ],
    compute: (v) => {
      const s = String(v.when);
      if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(s)) return need("a date and time");
      const t = new Date(s).getTime();
      const now = typeof v.__now === "number" ? v.__now : Date.now();
      const p = splitDuration(t - now);
      const name = String(v.event).trim() || "the event";
      const past = t <= now;
      return {
        results: [
          { label: past ? `Time since ${name}` : `Until ${name}`, value: `${p.days}d ${String(p.hours).padStart(2, "0")}h ${String(p.minutes).padStart(2, "0")}m ${String(p.seconds).padStart(2, "0")}s`, primary: true },
          { label: "Total days", value: fmt(Math.abs(t - now) / 86_400_000, 6) },
          { label: "Total hours", value: fmt(Math.floor(Math.abs(t - now) / 3_600_000)) },
          { label: "Weeks", value: `${plural(Math.floor(p.days / 7), "week")}, ${plural(p.days % 7, "day")}` },
        ],
      };
    },
  },
  stopwatch: { kind: "component", component: "Stopwatch" },
  timer: { kind: "component", component: "Timer" },
  "pomodoro-timer": { kind: "component", component: "Pomodoro" },
  "barcode-generator": {
    kind: "form",
    fields: [
      {
        id: "type",
        label: "Barcode type",
        type: "select",
        default: "code128",
        options: [
          { value: "code128", label: "Code 128 (text, shipping labels)" },
          { value: "ean13", label: "EAN-13 (retail, worldwide)" },
          { value: "upca", label: "UPC-A (retail, US/Canada)" },
          { value: "ean8", label: "EAN-8 (small packages)" },
          { value: "code39", label: "Code 39 (industrial, IDs)" },
        ],
      },
      { id: "data", label: "Value", type: "text", default: "BGT-2026-0042" },
      { id: "width", label: "Bar width", type: "select", default: "2", options: [{ value: "1", label: "Thin" }, { value: "2", label: "Normal" }, { value: "3", label: "Wide" }] },
      { id: "showText", label: "Show the value under the bars", type: "toggle", default: true },
    ],
    compute: (v) => barcodeResult(String(v.type), String(v.data), Number(v.width), Boolean(v.showText)),
  },
  "ean-barcode": {
    kind: "form",
    fields: [
      { id: "data", label: "EAN-13 number (12 digits, or 13 with check digit)", type: "text", default: "400638133393" },
      { id: "width", label: "Bar width", type: "select", default: "2", options: [{ value: "1", label: "Thin" }, { value: "2", label: "Normal" }, { value: "3", label: "Wide" }] },
    ],
    compute: (v) => barcodeResult("ean13", String(v.data), Number(v.width), true),
  },
  "upc-barcode": {
    kind: "form",
    fields: [
      { id: "data", label: "UPC-A number (11 digits, or 12 with check digit)", type: "text", default: "03600029145" },
      { id: "width", label: "Bar width", type: "select", default: "2", options: [{ value: "1", label: "Thin" }, { value: "2", label: "Normal" }, { value: "3", label: "Wide" }] },
    ],
    compute: (v) => barcodeResult("upca", String(v.data), Number(v.width), true),
  },
  "wifi-qr": {
    kind: "form",
    fields: [
      { id: "ssid", label: "Network name (SSID)", type: "text", default: "Cafe Guest" },
      { id: "password", label: "Password", type: "text", default: "coffee-2026" },
      { id: "security", label: "Security", type: "select", default: "WPA", options: [{ value: "WPA", label: "WPA / WPA2 / WPA3" }, { value: "WEP", label: "WEP (old)" }, { value: "nopass", label: "No password" }] },
      { id: "hidden", label: "Hidden network", type: "toggle", default: false },
    ],
    compute: async (v) => {
      try {
        const payload = wifiPayload({ ssid: String(v.ssid), password: String(v.password), security: v.security as "WPA" | "WEP" | "nopass", hidden: Boolean(v.hidden) });
        const svg = await qrSvg(payload, "M");
        return {
          svg,
          results: [{ label: "Guests scan this with their phone camera to join", value: String(v.ssid), primary: true }],
          download: { filename: "wifi-qr.svg", content: svg, mime: "image/svg+xml" },
        };
      } catch (e) {
        return { note: e instanceof Error ? e.message : String(e), error: true };
      }
    },
  },
  "vcard-qr": {
    kind: "form",
    fields: [
      { id: "first", label: "First name", type: "text", default: "Ana" },
      { id: "last", label: "Last name", type: "text", default: "Silva" },
      { id: "org", label: "Company", type: "text", default: "Silva Studio" },
      { id: "title", label: "Job title", type: "text", default: "Designer" },
      { id: "phone", label: "Phone", type: "text", default: "+15555550142" },
      { id: "email", label: "Email", type: "text", default: "ana@example.com" },
      { id: "website", label: "Website", type: "text", default: "https://example.com" },
      { id: "city", label: "City", type: "text", default: "" },
      { id: "country", label: "Country", type: "text", default: "" },
    ],
    compute: async (v) => {
      try {
        const payload = vcardPayload(Object.fromEntries(Object.entries(v).map(([k, x]) => [k, String(x ?? "")])) as unknown as Contact);
        const svg = await qrSvg(payload, "M");
        return {
          svg,
          results: [{ label: "Scan to save this contact", value: [v.first, v.last].filter(Boolean).join(" ") || String(v.org), primary: true }],
          download: { filename: "contact.vcf", content: payload, mime: "text/vcard" },
        };
      } catch (e) {
        return { note: e instanceof Error ? e.message : String(e), error: true };
      }
    },
  },
  "qr-scanner": { kind: "component", component: "QrScanner" },
  "scientific-calculator": { kind: "component", component: "Calculator" },
  "scientific-calculator-pro": { kind: "component", component: "CalculatorPro" },
};
