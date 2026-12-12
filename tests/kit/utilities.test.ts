import { describe, expect, it } from "vitest";
import { fmt, num, UNITS, convertUnit, belowAbsoluteZero, percent, parseNumberList, describeNumbers, weightedAverage, gcdLcm, parseIntegers, isPrime, factorize, nextPrime, prevPrime, factorial, factorialTrailingZeros, nthRoot, modulo, parseFraction, fracOp, fracToString, fracToMixed, solveQuadratic, parseRatio, simplifyRatio, parseBase, toBase, toRoman, fromRoman, integerToWords, numberToWords, amountInWords, parseYMD, ymd, addToDate, diffYMD, countBusinessDays, parseHolidays, isoWeek, dayOfYear, zoneOffset, zonedToUtc, isoInZone, relativeTime, splitDuration, parseDuration, hms, isoDuration, money, compoundGrowth, loanPayment, amortize, bmiCategory, bmrMifflin, compareUnitPrices, rollDice, randInt, randRange, randomName, randomColor, toHex, rgbToHslTriple, hslToRgb, clockFormat, lapTable, nextPomodoro, CODE128_TABLE, encodeCode128, encodeEAN13, encodeUPCA, encodeEAN8, encodeCode39, gs1CheckDigit, wifiPayload, vcardPayload, qrSvg, evaluate, parseQrContent } from "@/features/kit/utilities/engines";
import type { PomodoroPhase } from "@/features/kit/utilities/engines";
import { SPECS } from "@/features/kit/utilities/specs";
import { COMPONENTS } from "@/features/kit/utilities/components";
import { kitUtilityDefs } from "@/data/kit/utilities";
import { utilityTools } from "@/data/utilityTools";
import { defaultValues, type FormToolSpec } from "@/features/kit/types";

/** Run a form spec with its defaults plus overrides ("today"/"now" defaults resolved to a fixed date). */
export async function runForm(slug: string, over: Record<string, string | number | boolean> = {}) {
  const spec = SPECS[slug] as FormToolSpec;
  const vals = defaultValues(spec.fields);
  for (const f of spec.fields) {
    if (vals[f.id] === "today") vals[f.id] = "2026-03-15";
    if (vals[f.id] === "now") vals[f.id] = f.type === "time" ? "09:30" : "2026-03-15T09:30";
  }
  return spec.compute({ ...vals, __seed: 0, __tick: 0, ...over });
}

describe("kit utilities registry", () => {
  it("every kit utility tool has a spec, and every spec a tool", () => {
    expect(new Set(kitUtilityDefs.map((d) => d.slug))).toEqual(new Set(Object.keys(SPECS)));
  });

  it("kit tools reach the utility registry with a kit marker", () => {
    for (const d of kitUtilityDefs) expect(utilityTools.find((t) => t.slug === d.slug)?.kit, d.slug).toBe("utilities");
  });

  it("every form computes its defaults without an error", async () => {
    for (const [slug, spec] of Object.entries(SPECS)) {
      if (spec.kind !== "form") continue;
      const r = await runForm(slug);
      expect(r.error, `${slug}: ${r.note}`).toBeFalsy();
      expect(Boolean(r.results?.length || r.table || r.svg), slug).toBe(true);
    }
  });

  it("every component spec names an existing component", () => {
    for (const spec of Object.values(SPECS)) if (spec.kind === "component") expect(COMPONENTS[spec.component]).toBeTypeOf("function");
  });
});

describe("number formatting", () => {
  it("rounds float noise and groups thousands", () => {
    expect(fmt(0.1 + 0.2)).toBe("0.3");
    expect(fmt(1234567.891)).toBe("1,234,567.891");
    expect(fmt(1 / 3)).toBe("0.3333333333");
  });
  it("uses exponents only for extreme magnitudes", () => {
    expect(fmt(1e20)).toBe("1e+20");
    expect(fmt(1.5e-9)).toBe("1.5e-9");
    expect(fmt(0)).toBe("0");
    expect(fmt(NaN)).toBe("—");
  });
  it("num treats empty as NaN", () => {
    expect(num("")).toBeNaN();
    expect(num("2.5")).toBe(2.5);
  });
});

describe("unit conversion engine", () => {
  it("uses exact definitions", () => {
    expect(convertUnit("length", 1, "in", "cm")).toBeCloseTo(2.54, 12);
    expect(convertUnit("length", 1, "mi", "km")).toBeCloseTo(1.609344, 12);
    expect(convertUnit("mass", 1, "lb", "g")).toBeCloseTo(453.59237, 9);
    expect(convertUnit("volume", 1, "gal", "l")).toBeCloseTo(3.785411784, 12);
    expect(convertUnit("area", 1, "ac", "m2")).toBeCloseTo(4046.8564224, 9);
    expect(convertUnit("speed", 100, "kph", "mph")).toBeCloseTo(62.137119, 5);
  });
  it("handles temperature offsets and round trips", () => {
    expect(convertUnit("temperature", 100, "c", "f")).toBeCloseTo(212, 10);
    expect(convertUnit("temperature", -40, "f", "c")).toBeCloseTo(-40, 10);
    expect(convertUnit("temperature", 0, "k", "c")).toBeCloseTo(-273.15, 10);
    expect(convertUnit("temperature", 491.67, "r", "c")).toBeCloseTo(0, 10);
    expect(belowAbsoluteZero(-300, "c")).toBe(true);
    expect(belowAbsoluteZero(-273.15, "c")).toBe(false);
  });
  it("keeps decimal and binary data units apart", () => {
    expect(convertUnit("data", 1, "GB", "MB")).toBe(1000);
    expect(convertUnit("data", 1, "GiB", "MiB")).toBe(1024);
    expect(convertUnit("data", 1, "GB", "GiB")).toBeCloseTo(0.9313225746, 9);
    expect(convertUnit("data", 1, "B", "bit")).toBe(8);
  });
  it("every unit round-trips through the base unit", () => {
    for (const [q, def] of Object.entries(UNITS)) {
      for (const u of def.units) {
        const there = convertUnit(q as never, 123.456, u.id, def.units[0].id);
        expect(convertUnit(q as never, there, def.units[0].id, u.id), `${q}/${u.id}`).toBeCloseTo(123.456, 6);
      }
    }
  });
  it("unknown units give NaN", () => {
    expect(convertUnit("length", 1, "xx", "m")).toBeNaN();
  });
});

describe("length converter", () => {
  it("shows the main conversion and a table of all units", async () => {
    const r = await runForm("length-converter", { value: 1, from: "mi", to: "km" });
    expect(r.results?.[0]).toMatchObject({ label: "1 mi in km", value: "1.609344 km", primary: true, hint: "Mile → Kilometre" });
    expect(r.table?.rows.length).toBe(UNITS.length.units.length);
  });
  it("asks for a number when the field is empty", async () => {
    expect((await runForm("length-converter", { value: "" })).note).toMatch(/Enter/);
  });
});

describe("Weight Converter", () => {
  it("converts and lists every unit", async () => {
    const r = await runForm("weight-converter", { value: 1, from: "kg", to: "lb" });
    expect(r.results?.[0].value).toBe("2.204622622 lb");
    expect(r.table?.rows.length).toBe(10);
  });
});

describe("Temperature Converter", () => {
  it("converts and lists every unit", async () => {
    const r = await runForm("temperature-converter", { value: 100, from: "c", to: "f" });
    expect(r.results?.[0].value).toBe("212 °F");
    expect((await runForm("temperature-converter", { value: -500, from: "c", to: "k" })).error).toBe(true);
  });
});

describe("Speed Converter", () => {
  it("converts and lists every unit", async () => {
    const r = await runForm("speed-converter", { value: 100, from: "kph", to: "mph" });
    expect(r.results?.[0].value).toBe("62.13711922 mph");
  });
});

describe("Area Converter", () => {
  it("converts and lists every unit", async () => {
    const r = await runForm("area-converter", { value: 1, from: "ac", to: "m2" });
    expect(r.results?.[0].value).toBe("4,046.856422 m²");
  });
});

describe("Volume Converter", () => {
  it("converts and lists every unit", async () => {
    const r = await runForm("volume-converter", { value: 1, from: "gal", to: "l" });
    expect(r.results?.[0].value).toBe("3.785411784 l");
    expect((await runForm("volume-converter", { value: 1, from: "gal_uk", to: "l" })).results?.[0].value).toBe("4.54609 l");
  });
});

describe("Bytes Converter", () => {
  it("converts and lists every unit", async () => {
    const r = await runForm("bytes-converter", { value: 1, from: "GB", to: "MiB" });
    expect(r.results?.[0].value).toBe("953.6743164 MiB");
  });
});

describe("unit converter", () => {
  it("converts within a kind and refuses across kinds", async () => {
    expect((await runForm("unit-converter", { value: 1, from: "length:m", to: "length:ft" })).results?.[0].value).toBe("3.280839895 ft");
    const bad = await runForm("unit-converter", { value: 1, from: "length:m", to: "mass:kg" });
    expect(bad.error).toBe(true);
    expect(bad.note).toMatch(/can't be converted/);
  });
});

describe("percentage calculator", () => {
  it("answers each question type", () => {
    expect(percent("of", 15, 80)).toBe(12);
    expect(percent("what", 12, 48)).toBe(25);
    expect(percent("change", 80, 100)).toBe(25);
    expect(percent("change", -50, -25)).toBe(50);
    expect(percent("difference", 80, 100)).toBeCloseTo(22.2222, 3);
    expect(percent("add", 20, 50)).toBe(60);
    expect(percent("subtract", 20, 50)).toBe(40);
  });
  it("flags division by zero", async () => {
    expect(percent("what", 1, 0)).toBeNaN();
    expect((await runForm("percentage-calculator", { mode: "change", a: 0, b: 5 })).error).toBe(true);
  });
  it("labels the result", async () => {
    expect((await runForm("percentage-calculator", { mode: "change", a: 80, b: 100 })).results?.[0].value).toBe("+25%");
  });
});

describe("percentage change", () => {
  it("reports increase, difference and multiplier", async () => {
    const r = await runForm("percentage-change", { from: 80, to: 100 });
    expect(r.results?.map((x) => x.value)).toEqual(["+25%", "+20", "125%", "×1.25"]);
    expect(r.results?.[0].label).toBe("Increase");
  });
  it("handles a decrease and a zero start", async () => {
    expect((await runForm("percentage-change", { from: 100, to: 50 })).results?.[0]).toMatchObject({ label: "Decrease", value: "-50%" });
    expect((await runForm("percentage-change", { from: 0, to: 5 })).note).toMatch(/can't be calculated/);
  });
});

describe("average calculator", () => {
  it("parses mixed separators and reports invalid items", () => {
    expect(parseNumberList("1, 2;3\n4 x 5.5")).toEqual({ values: [1, 2, 3, 4, 5.5], invalid: ["x"] });
  });
  it("computes mean, median, modes, range and deviation", () => {
    const d = describeNumbers([12, 15, 18, 15, 22, 30]);
    expect(d.mean).toBe(18.666666666666668);
    expect(d.median).toBe(16.5);
    expect(d.modes).toEqual([15]);
    expect(d.range).toBe(18);
    expect(describeNumbers([2, 4, 4, 4, 5, 5, 7, 9]).stdDev).toBe(2);
    expect(describeNumbers([1, 2, 3]).modes).toEqual([]);
  });
  it("shows results and an ignore note", async () => {
    const r = await runForm("average-calculator", { numbers: "10 20 abc" });
    expect(r.results?.[0].value).toBe("15");
    expect(r.note).toMatch(/Ignored 1 item/);
  });
});

describe("weighted average", () => {
  it("computes with any weight scale and skips bad lines", () => {
    const r = weightedAverage("85, 30\n92 50\n78:20\nbad line\n");
    expect(r.average).toBe(87.1);
    expect(r.totalWeight).toBe(100);
    expect(r.bad).toEqual([4]);
    expect(weightedAverage("85, 0.3\n92, 0.5\n78, 0.2").average).toBeCloseTo(87.1, 10);
  });
  it("flags zero total weight", () => {
    expect(weightedAverage("5, 0").average).toBeNaN();
  });
});

describe("gcd and lcm", () => {
  it("handles lists, negatives, zero and huge numbers", () => {
    expect(gcdLcm([12n, 18n, 30n])).toEqual({ gcd: 6n, lcm: 180n });
    expect(gcdLcm([-4n, 6n])).toEqual({ gcd: 2n, lcm: 12n });
    expect(gcdLcm([0n, 5n])).toEqual({ gcd: 5n, lcm: 0n });
    expect(gcdLcm([123456789012345678901234567890n, 987654321098765432109876543210n]).gcd).toBe(9000000000900000000090n);
  });
  it("rejects decimals as integers", () => {
    expect(parseIntegers("4 6.5 x")).toEqual({ values: [4n], invalid: ["6.5", "x"] });
  });
  it("formats results", async () => {
    expect((await runForm("gcd-lcm", { numbers: "7, 13" })).note).toMatch(/coprime/);
  });
});

describe("prime checker", () => {
  it("classifies small and large numbers correctly", () => {
    expect([0n, 1n, 2n, 3n, 4n, 97n, 561n, 7919n].map(isPrime)).toEqual([false, false, true, true, false, true, false, true]);
    expect(isPrime(2147483647n)).toBe(true); // Mersenne prime
    expect(isPrime(3215031751n)).toBe(false); // strong pseudoprime to bases 2,3,5,7
    expect(isPrime(1000000000000000003n)).toBe(true);
  });
  it("factorizes", () => {
    expect(factorize(1001n).factors).toEqual([[7n, 1], [11n, 1], [13n, 1]]);
    expect(factorize(600851475143n).factors.map(([p]) => p)).toEqual([71n, 839n, 1471n, 6857n]);
    expect(factorize(1024n).factors).toEqual([[2n, 10]]);
  });
  it("finds neighbouring primes", () => {
    expect(nextPrime(100n)).toBe(101n);
    expect(prevPrime(100n)).toBe(97n);
    expect(prevPrime(2n)).toBeNull();
  });
  it("validates input", async () => {
    expect((await runForm("prime-checker", { n: "12.5" })).error).toBe(true);
    expect((await runForm("prime-checker", { n: "97" })).results?.[0].value).toBe("Yes, it's prime");
  });
});

describe("factorial", () => {
  it("is exact", () => {
    expect(factorial(0)).toBe(1n);
    expect(factorial(5)).toBe(120n);
    expect(factorial(25)).toBe(15511210043330985984000000n);
    expect(factorial(1000).toString().length).toBe(2568);
    expect(factorialTrailingZeros(1000)).toBe(249);
  });
  it("validates input", async () => {
    expect((await runForm("factorial-calculator", { n: 2.5 })).error).toBe(true);
    expect((await runForm("factorial-calculator", { n: 5 })).results?.[0].value).toBe("120");
  });
});

describe("exponent and root", () => {
  it("handles odd and even roots of negatives", () => {
    expect(nthRoot(-8, 3)).toBeCloseTo(-2, 12);
    expect(nthRoot(-4, 2)).toBeNaN();
    expect(nthRoot(81, 4)).toBeCloseTo(3, 12);
  });
  it("gives exact big powers", async () => {
    const r = await runForm("exponent-calculator", { base: 2, exp: 64 });
    expect(r.results?.[0].value).toBe("18,446,744,073,709,551,616");
    expect((await runForm("exponent-calculator", { base: 2, exp: 200 })).download?.content.length).toBe(61);
  });
});

describe("logarithm", () => {
  it("computes any base and snaps exact integers", async () => {
    const r = await runForm("logarithm-calculator", { x: 1000, base: 10 });
    expect(r.results?.map((x) => x.value)).toEqual(["3", "6.907755279", "3", "9.9657842847"]);
    expect((await runForm("logarithm-calculator", { x: 8, base: 2 })).results?.[0].value).toBe("3");
  });
  it("rejects invalid domains", async () => {
    expect((await runForm("logarithm-calculator", { x: 0, base: 10 })).error).toBe(true);
    expect((await runForm("logarithm-calculator", { x: 5, base: 1 })).error).toBe(true);
  });
});

describe("modulo", () => {
  it("distinguishes floored modulo and truncated remainder", () => {
    expect(modulo(-7, 3)).toEqual({ remainder: -1, mod: 2, truncQuotient: -2, floorQuotient: -3 });
    expect(modulo(7, -3)).toMatchObject({ remainder: 1, mod: -2 });
    expect(modulo(7, 3)).toMatchObject({ remainder: 1, mod: 1 });
    expect(modulo(5.5, 2).mod).toBe(1.5);
  });
  it("rejects division by zero", async () => {
    expect((await runForm("modulo-calculator", { a: 5, n: 0 })).error).toBe(true);
  });
});

describe("fraction calculator", () => {
  it("parses fractions, mixed numbers and decimals exactly", () => {
    expect(fracToString(parseFraction("1 1/2"))).toBe("3/2");
    expect(fracToString(parseFraction("-2 3/8"))).toBe("-19/8");
    expect(fracToString(parseFraction("6/-8"))).toBe("-3/4");
    expect(fracToString(parseFraction("0.75"))).toBe("3/4");
    expect(() => parseFraction("abc")).toThrow(/isn't a fraction/);
    expect(() => parseFraction("1/0")).toThrow(/denominator/);
  });
  it("does arithmetic and mixed output", () => {
    const a = parseFraction("1 1/2");
    const b = parseFraction("2/3");
    expect(fracToString(fracOp(a, "+", b))).toBe("13/6");
    expect(fracToMixed(fracOp(a, "+", b))).toBe("2 1/6");
    expect(fracToString(fracOp(a, "/", b))).toBe("9/4");
    expect(() => fracOp(a, "/", parseFraction("0"))).toThrow(/divide by zero/);
    expect(fracToMixed(parseFraction("-7/2"))).toBe("-3 1/2");
  });
});

describe("quadratic solver", () => {
  it("covers real, double, complex, linear and degenerate cases", () => {
    expect(solveQuadratic(1, -3, 2)).toEqual({ kind: "two-real", x1: 2, x2: 1 });
    expect(solveQuadratic(1, 2, 1)).toEqual({ kind: "one-real", x: -1 });
    expect(solveQuadratic(1, 2, 5)).toEqual({ kind: "complex", re: -1, im: 2 });
    expect(solveQuadratic(0, 2, -4)).toEqual({ kind: "linear", x: 2 });
    expect(solveQuadratic(0, 0, 3)).toEqual({ kind: "none" });
  });
  it("is numerically stable for tiny roots", () => {
    const r = solveQuadratic(1, -1e8, 1);
    expect(r.kind === "two-real" && r.x2).toBeCloseTo(1e-8, 15);
  });
  it("shows the equation and vertex", async () => {
    const r = await runForm("quadratic-solver", { a: 1, b: -3, c: 2 });
    expect(r.note).toBe("1x² − 3x + 2 = 0");
    expect(r.results?.find((x) => x.label === "Vertex")?.value).toBe("(1.5, -0.25)");
  });
});

describe("proportion calculator", () => {
  it("solves for X with a check", async () => {
    const r = await runForm("proportion-calculator", { a: 3, b: 4, c: 9 });
    expect(r.results?.[0].value).toBe("X = 12");
    expect((await runForm("proportion-calculator", { a: 0, b: 4, c: 9 })).error).toBe(true);
  });
});

describe("ratio calculator", () => {
  it("parses and simplifies, including decimals and three parts", () => {
    expect(simplifyRatio(parseRatio("1920:1080"))).toEqual([16, 9]);
    expect(simplifyRatio(parseRatio("1.5 : 2"))).toEqual([3, 4]);
    expect(simplifyRatio(parseRatio("4 to 6 to 10"))).toEqual([2, 3, 5]);
    expect(() => parseRatio("5")).toThrow(/two or more parts/);
  });
  it("splits a total", async () => {
    const r = await runForm("ratio-calculator", { ratio: "2:3", total: 500 });
    expect(r.results?.find((x) => x.label.startsWith("500 split"))?.value).toBe("200 / 300");
  });
});

describe("number base converter", () => {
  it("converts exactly at any size", () => {
    expect(toBase(parseBase("ff", 16), 2)).toBe("11111111");
    expect(toBase(parseBase("0b1010", 2), 10)).toBe("10");
    expect(toBase(parseBase("-777", 8), 10)).toBe("-511");
    expect(toBase(parseBase("ffffffffffffffffffffffffffffffff", 16), 10)).toBe("340282366920938463463374607431768211455");
    expect(toBase(parseBase("zz", 36), 10)).toBe("1295");
  });
  it("rejects invalid digits", () => {
    expect(() => parseBase("19", 8)).toThrow(/“9” is not a valid digit in base 8/);
  });
  it("validates bases", async () => {
    expect((await runForm("number-base-converter", { from: 1 })).error).toBe(true);
    expect((await runForm("number-base-converter", { value: "255", from: 10, to: 16 })).results?.[0].value).toBe("FF");
  });
});

describe("roman numerals", () => {
  it("converts both ways", () => {
    expect(toRoman(1987)).toBe("MCMLXXXVII");
    expect(toRoman(3999)).toBe("MMMCMXCIX");
    expect(fromRoman("mcmxciv")).toBe(1994);
  });
  it("rejects non-standard forms and out-of-range values", () => {
    expect(() => fromRoman("IIII")).toThrow(/Did you mean IV/);
    expect(() => fromRoman("VX")).toThrow(/isn't a standard/);
    expect(() => toRoman(0)).toThrow(/1 to 3999/);
    expect(() => fromRoman("ABC")).toThrow(/Use only the letters/);
  });
  it("detects direction", async () => {
    expect((await runForm("roman-numerals", { value: "XLII" })).results?.[0].value).toBe("42");
  });
});

describe("number to words", () => {
  it("spells integers in US and UK style", () => {
    expect(integerToWords(1234567n)).toBe("one million two hundred thirty-four thousand five hundred sixty-seven");
    expect(integerToWords(105n, { and: true })).toBe("one hundred and five");
    expect(integerToWords(1005n, { and: true })).toBe("one thousand and five");
    expect(integerToWords(1000000n)).toBe("one million");
    expect(integerToWords(-42n)).toBe("minus forty-two");
  });
  it("reads decimals digit by digit and validates", () => {
    expect(numberToWords("3.14")).toBe("three point one four");
    expect(numberToWords("-0.5")).toBe("minus zero point five");
    expect(() => numberToWords("12a")).toThrow(/Enter a number/);
  });
  it("applies capitalization", async () => {
    expect((await runForm("number-to-words", { value: "21", case: "title" })).results?.[0].value).toBe("Twenty-One");
  });
});

describe("amount in words", () => {
  it("writes international and Indian amounts", () => {
    expect(amountInWords("1234.56", "USD")).toBe("One thousand two hundred thirty-four dollars and fifty-six cents only");
    expect(amountInWords("12,50,750.50", "INR")).toBe("Twelve lakh fifty thousand seven hundred fifty rupees and fifty paise only");
    expect(amountInWords("23,00,00,000", "INR")).toBe("Twenty-three crore rupees only");
    expect(amountInWords("1.01", "GBP", { only: false })).toBe("One pound and one penny");
  });
  it("rounds with exact arithmetic and validates", () => {
    expect(amountInWords("0.995", "EUR")).toBe("One euro only");
    expect(amountInWords("$5", "USD")).toBe("Five dollars only");
    expect(() => amountInWords("-5", "USD")).toThrow(/no negative/);
  });
});

describe("date helpers and add days", () => {
  it("parses and validates calendar dates", () => {
    expect(ymd(parseYMD("2024-02-29"))).toBe("2024-02-29");
    expect(() => parseYMD("2023-02-29")).toThrow(/doesn't exist/);
  });
  it("adds days, weeks and clamps months/years", () => {
    expect(ymd(addToDate(parseYMD("2026-01-01"), 90, "days"))).toBe("2026-04-01");
    expect(ymd(addToDate(parseYMD("2024-01-31"), 1, "months"))).toBe("2024-02-29");
    expect(ymd(addToDate(parseYMD("2024-02-29"), 1, "years"))).toBe("2025-02-28");
    expect(ymd(addToDate(parseYMD("2026-03-15"), -3, "months"))).toBe("2025-12-15");
  });
  it("diffs in years, months and days", () => {
    expect(diffYMD(parseYMD("1990-08-20"), parseYMD("2026-03-15"))).toEqual({ years: 35, months: 6, days: 23 });
    expect(diffYMD(parseYMD("2024-01-31"), parseYMD("2024-03-01"))).toEqual({ years: 0, months: 1, days: 1 });
  });
  it("labels the result", async () => {
    const r = await runForm("add-days", { start: "2026-03-15", amount: 10, unit: "days" });
    expect(r.results?.[0].value).toBe("Wednesday, 25 March 2026");
  });
});

describe("age calculator", () => {
  it("computes exact age, totals and next birthday", async () => {
    const r = await runForm("age-calculator", { birth: "1990-08-20", on: "2026-03-15" });
    expect(r.results?.[0].value).toBe("35 years, 6 months, 23 days");
    expect(r.results?.find((x) => x.label === "Next birthday")?.value).toBe("Thursday, 20 August 2026 (in 158 days)");
    expect(r.results?.find((x) => x.label === "Born on a")?.value).toBe("Monday");
  });
  it("handles leap-day birthdays and invalid order", async () => {
    const r = await runForm("age-calculator", { birth: "2004-02-29", on: "2026-02-28" });
    expect(r.results?.find((x) => x.label === "Next birthday")?.value).toMatch(/^Today/);
    expect((await runForm("age-calculator", { birth: "2030-01-01", on: "2026-01-01" })).error).toBe(true);
  });
});

describe("date difference", () => {
  it("counts days, weeks and business days", async () => {
    const r = await runForm("date-difference", { start: "2026-03-02", end: "2026-03-16" });
    expect(r.results?.map((x) => x.value).slice(0, 4)).toEqual(["14 days", "2 weeks, 0 days", "0 years, 0 months, 14 days", "10"]);
    expect((await runForm("date-difference", { start: "2026-03-02", end: "2026-03-06", inclusive: true })).results?.[0].value).toBe("5 days");
  });
  it("business-day engine respects weekends and holidays", () => {
    const h = parseHolidays("2026-12-25, 2026-12-26 nope");
    expect(h.invalid).toEqual(["nope"]);
    const r = countBusinessDays(parseYMD("2026-12-21"), parseYMD("2026-12-31"), "sat-sun", h.set);
    expect(r).toEqual({ work: 8, weekendDays: 2, holidayDays: 1, total: 11 });
  });
});

describe("working days", () => {
  it("counts with holidays and other weekend patterns", async () => {
    const r = await runForm("working-days", { start: "2026-12-21", end: "2026-12-31", weekend: "sat-sun", holidays: "2026-12-25\n2026-12-26" });
    expect(r.results?.[0].value).toBe("8");
    // Mon 21 – Thu 31 Dec 2026 with a Fri–Sat weekend: only the 25th and 26th are weekend days.
    const fs = await runForm("working-days", { start: "2026-12-21", end: "2026-12-31", weekend: "fri-sat", holidays: "" });
    expect(fs.results?.[0].value).toBe("9");
  });
});

describe("week number", () => {
  it("follows ISO 8601 including year boundaries", () => {
    expect(isoWeek(parseYMD("2026-03-15"))).toMatchObject({ year: 2026, week: 11, weekday: 7 });
    expect(isoWeek(parseYMD("2025-12-29"))).toMatchObject({ year: 2026, week: 1 });
    expect(isoWeek(parseYMD("2021-01-03"))).toMatchObject({ year: 2020, week: 53 });
    expect(dayOfYear(parseYMD("2024-12-31"))).toBe(366);
  });
  it("shows the week range", async () => {
    const r = await runForm("week-number", { date: "2026-03-15" });
    expect(r.results?.[0].value).toBe("Week 11");
    expect(r.results?.[2].value).toBe("Monday, 9 March 2026 – Sunday, 15 March 2026");
  });
});

describe("time zones and ISO 8601", () => {
  it("measures offsets including daylight saving", () => {
    expect(zoneOffset(Date.UTC(2026, 0, 15), "Asia/Kolkata")).toBe(330);
    expect(zoneOffset(Date.UTC(2026, 0, 15), "America/New_York")).toBe(-300);
    expect(zoneOffset(Date.UTC(2026, 6, 15), "America/New_York")).toBe(-240);
  });
  it("converts wall-clock time in a zone to UTC", () => {
    expect(new Date(zonedToUtc("2026-03-15T15:00", "Asia/Kolkata")).toISOString()).toBe("2026-03-15T09:30:00.000Z");
    expect(new Date(zonedToUtc("2026-07-04T12:00", "America/New_York")).toISOString()).toBe("2026-07-04T16:00:00.000Z");
    expect(isoInZone(Date.UTC(2026, 2, 15, 9, 30), "Asia/Kolkata")).toBe("2026-03-15T15:00:00+05:30");
  });
  it("formats every standard", async () => {
    const r = await runForm("iso-8601-formatter", { when: "2026-03-15T09:30", zone: "UTC" });
    expect(r.results?.map((x) => x.value)).toEqual([
      "2026-03-15T09:30:00Z", "2026-03-15T09:30:00Z", "Sun, 15 Mar 2026 09:30:00 +0000", "1773567000", "1773567000000",
      "2026-03-15", "2026-W11-7", "2026-074",
    ]);
  });
});

describe("relative time", () => {
  const now = Date.UTC(2026, 2, 15, 12);
  it("picks the largest unit with natural wording", () => {
    expect(relativeTime(now - 3 * 86_400_000, now)).toBe("3 days ago");
    expect(relativeTime(now + 2 * 3_600_000, now)).toBe("in 2 hours");
    expect(relativeTime(now - 86_400_000, now)).toBe("yesterday");
    expect(relativeTime(now - 400 * 86_400_000, now)).toBe("last year");
    expect(relativeTime(now - 3 * 86_400_000, now, "es")).toBe("hace 3 días");
  });
  it("splits exact durations", () => {
    expect(splitDuration(90061000)).toEqual({ days: 1, hours: 1, minutes: 1, seconds: 1 });
  });
  it("runs with an injected clock", async () => {
    const r = await runForm("relative-time", { when: "2020-01-01T00:00", __now: Date.UTC(2026, 0, 1) } as never);
    expect(r.results?.[0].value).toBe("6 years ago");
  });
});

describe("duration calculator", () => {
  it("parses many formats", () => {
    expect(parseDuration("1h 30m")).toBe(5400);
    expect(parseDuration("2:20:00")).toBe(8400);
    expect(parseDuration("45:10")).toBe(2710);
    expect(parseDuration("1.5h")).toBe(5400);
    expect(parseDuration("2d 4h")).toBe(187200);
    expect(parseDuration("PT1H5M")).toBe(3900);
    expect(parseDuration("90")).toBe(5400);
    expect(parseDuration("-15m")).toBe(-900);
    expect(() => parseDuration("1x")).toThrow(/Unknown unit/);
  });
  it("formats totals", () => {
    expect(hms(5400)).toBe("1:30:00");
    expect(isoDuration(5400)).toBe("PT1H30M");
    expect(isoDuration(90061)).toBe("P1DT1H1M1S");
    expect(isoDuration(0)).toBe("PT0S");
  });
  it("sums a list", async () => {
    const r = await runForm("duration-calculator", { list: "1h 30m\n2:20:00\n45m\n-15m\nPT1H5M" });
    expect(r.results?.[0].value).toBe("5:25:00"); // 90 + 140 + 45 − 15 + 65 = 325 min
  });
});

describe("time calculator", () => {
  it("adds across midnight and subtracts", async () => {
    const r = await runForm("time-calculator", { a: "22:30", op: "+", b: "3h 45m" });
    expect(r.results?.map((x) => x.value).slice(0, 2)).toEqual(["26:15:00", "02:15:00 (+1 day)"]);
    const s = await runForm("time-calculator", { a: "8:15:00", op: "-", b: "2:50:30" });
    expect(s.results?.[0].value).toBe("5:24:30");
  });
});

describe("time zone converter", () => {
  it("converts with DST and the right difference", async () => {
    const r = await runForm("timezone-converter", { when: "2026-07-04T21:30", from: "Asia/Kolkata", to: "America/New_York" });
    expect(r.results?.[0].value).toBe("Saturday, 4 July 2026 at 12:00");
    expect(r.results?.[2].value).toBe("New York (America) is 9.5 h behind");
    expect(r.table?.rows.length).toBe(10);
  });
});

describe("unix timestamp", () => {
  it("shows the injected now and converts seconds and milliseconds", async () => {
    const now = Date.UTC(2026, 2, 15, 9, 30);
    const r = await runForm("unix-timestamp", { ts: "1773567000", zone: "UTC", __now: now } as never);
    expect(r.results?.[0].value).toBe("1773567000");
    expect(r.results?.[3].value).toBe("2026-03-15T09:30:00Z");
    const ms = await runForm("unix-timestamp", { ts: "1773567000000", zone: "Asia/Kolkata", __now: now } as never);
    expect(ms.results?.[3].value).toBe("2026-03-15T15:00:00+05:30");
    expect((await runForm("unix-timestamp", { ts: "abc", __now: now } as never)).error).toBe(true);
  });
});

describe("finance engine and compound interest", () => {
  it("formats money, with Indian grouping for rupees", () => {
    expect(money(1234567.891, "USD")).toBe("$1,234,567.89");
    expect(money(1234567.891, "INR")).toBe("₹12,34,567.89");
    expect(money(-5, "EUR")).toBe("−€5.00");
  });
  it("matches the standard compound interest formulas", () => {
    expect(compoundGrowth(1000, 5, 10, 1).balance).toBeCloseTo(1628.89, 2);
    expect(compoundGrowth(1000, 5, 10, 12).balance).toBeCloseTo(1647.01, 2);
    expect(compoundGrowth(1000, 5, 10, 0).balance).toBeCloseTo(1648.72, 2);
    const g = compoundGrowth(0, 6, 1, 12, 100);
    expect(g.balance).toBeCloseTo(1233.56, 2);
    expect(g.rows).toHaveLength(1);
  });
  it("computes loan payments including 0%", () => {
    expect(loanPayment(200000, 6, 360)).toBeCloseTo(1199.1, 1);
    expect(loanPayment(12000, 0, 12)).toBe(1000);
    const a = amortize(10000, 12, 12);
    expect(a.months).toBe(12);
    expect(a.schedule[11].balance).toBeCloseTo(0, 6);
    expect(a.totalInterest).toBeCloseTo(661.85, 2);
  });
  it("shows the compound interest result", async () => {
    const r = await runForm("compound-interest", { principal: 1000, rate: 5, years: 10, freq: "1", monthly: 0, currency: "USD" });
    expect(r.results?.[0].value).toBe("$1,628.89");
    expect(r.table?.rows).toHaveLength(10);
  });
});

describe("simple interest", () => {
  it("applies I = PRT in any time unit", async () => {
    expect((await runForm("simple-interest", { principal: 5000, rate: 8, time: 3, unit: "years", currency: "USD" })).results?.[0].value).toBe("$1,200.00");
    expect((await runForm("simple-interest", { principal: 5000, rate: 8, time: 6, unit: "months", currency: "USD" })).results?.[0].value).toBe("$200.00");
  });
});

describe("emi calculator", () => {
  it("matches the standard EMI", async () => {
    const r = await runForm("emi-calculator", { amount: 1000000, rate: 9, tenure: 5, unit: "years", currency: "INR" });
    expect(r.results?.[0].value).toBe("₹20,758.36");
    expect(r.table?.rows).toHaveLength(5);
  });
});

describe("loan calculator", () => {
  it("shows payment and the savings from extra payments", async () => {
    const r = await runForm("loan-calculator", { amount: 25000, rate: 7.5, years: 5, extra: 100, currency: "USD" });
    expect(r.results?.[0].value).toBe("$500.95");
    expect(r.results?.[3].value).toMatch(/^Paid off in 4\d months$/);
    expect(r.download?.content.split("\n")[0]).toBe("month,payment,principal,interest,balance");
  });
});

describe("mortgage calculator", () => {
  it("adds taxes and insurance to principal and interest", async () => {
    const r = await runForm("mortgage-calculator", { price: 400000, down: 20, rate: 6.5, years: "30", tax: 4800, insurance: 1500, hoa: 0, currency: "USD" });
    expect(r.results?.[1].value).toBe("$2,022.62");
    expect(r.results?.[0].value).toBe("$2,547.62");
    expect(r.table?.rows).toHaveLength(30);
    expect((await runForm("mortgage-calculator", { down: 10 })).note).toMatch(/PMI/);
  });
});

describe("sip calculator", () => {
  it("matches the standard SIP formula", async () => {
    const r = await runForm("sip-calculator", { monthly: 10000, rate: 12, years: 10, stepup: 0, currency: "INR" });
    expect(r.results?.[0].value).toBe("₹23,23,390.76");
    expect(r.results?.[1].value).toBe("₹12,00,000.00");
  });
});

describe("savings goal", () => {
  it("solves for time and for the monthly amount", async () => {
    const t = await runForm("savings-goal", { goal: 12000, current: 0, rate: 0, mode: "time", monthly: 1000, currency: "USD" });
    expect(t.results?.[0].value).toBe("1 year, 0 months");
    const m = await runForm("savings-goal", { goal: 12000, current: 0, rate: 0, mode: "monthly", years: 1, currency: "USD" });
    expect(m.results?.[0].value).toBe("$1,000.00");
  });
});

describe("cagr", () => {
  it("annualizes growth", async () => {
    expect((await runForm("cagr-calculator", { start: 10000, end: 25000, years: 5 })).results?.[0].value).toBe("20.1124%");
    expect((await runForm("cagr-calculator", { start: 0, end: 5, years: 2 })).error).toBe(true);
  });
});

describe("inflation calculator", () => {
  it("projects cost and purchasing power", async () => {
    const r = await runForm("inflation-calculator", { amount: 1000, rate: 3, years: 10, currency: "USD" });
    expect(r.results?.map((x) => x.value)).toEqual(["$1,343.92", "$744.09", "25.5906%"]);
  });
});

describe("rule of 72", () => {
  it("estimates and gives the exact answer", async () => {
    const r = await runForm("rule-of-72", { mode: "years", value: 8 });
    expect(r.results?.slice(0, 2).map((x) => x.value)).toEqual(["9", "9.00647"]);
    expect((await runForm("rule-of-72", { mode: "rate", value: 9 })).results?.[0].value).toBe("8%");
  });
});

describe("bmi calculator", () => {
  it("computes BMI, category and healthy range in both unit systems", async () => {
    const r = await runForm("bmi-calculator", { units: "metric", height: 175, weight: 70 });
    expect(r.results?.[0]).toMatchObject({ value: "22.9", hint: "Healthy weight" });
    expect(r.results?.[2].value).toBe("56.66 kg – 76.26 kg");
    const i = await runForm("bmi-calculator", { units: "imperial", height: 5, inches: 9, weight: 154 });
    expect(i.results?.[0].value).toBe("22.7");
    expect(bmiCategory(31)).toBe("Obesity class I");
  });
  it("Mifflin–St Jeor BMR", () => {
    expect(bmrMifflin("male", 70, 175, 30)).toBeCloseTo(1648.75, 2);
    expect(bmrMifflin("female", 60, 165, 30)).toBeCloseTo(1320.25, 2);
  });
});

describe("calorie calculator", () => {
  it("multiplies BMR by activity and applies a safe floor", async () => {
    const r = await runForm("calorie-calculator", { sex: "male", age: 30, units: "metric", height: 175, weight: 70, activity: "1.55" });
    expect(r.results?.[0].value).toBe("2,556 kcal/day");
    expect(r.results?.[4].value).toBe("1,649 kcal/day");
    const low = await runForm("calorie-calculator", { sex: "female", age: 70, units: "metric", height: 150, weight: 45, activity: "1.2" });
    expect(low.results?.[1].value).toBe("1,200 kcal/day");
  });
});

describe("discount calculator", () => {
  it("stacks discounts multiplicatively", async () => {
    const r = await runForm("discount-calculator", { price: 120, discount: 25, extra: 10, currency: "USD" });
    expect(r.results?.slice(0, 3).map((x) => x.value)).toEqual(["$81.00", "$39.00", "32.5%"]);
    expect((await runForm("discount-calculator", { discount: 150 })).error).toBe(true);
  });
});

describe("tip calculator", () => {
  it("splits, and rounds each share up", async () => {
    const r = await runForm("tip-calculator", { bill: 84.5, tip: 18, people: 3, roundUp: false, currency: "USD" });
    expect(r.results?.map((x) => x.value)).toEqual(["$33.24", "$15.21", "$99.71"]);
    const up = await runForm("tip-calculator", { bill: 84.5, tip: 18, people: 3, roundUp: true, currency: "USD" });
    expect(up.results?.[0].value).toBe("$34.00");
  });
});

describe("split bill", () => {
  it("splits to the cent with leftover cents assigned", async () => {
    const r = await runForm("split-bill", { subtotal: 150, tax: 8, tip: 15, people: 4, currency: "USD" });
    expect(r.results?.[0].value).toBe("$46.12");
    expect(r.results?.[0].hint).toMatch(/^2 people pay \$46\.13/);
    expect(r.results?.[3].value).toBe("$184.50");
  });
});

describe("vat calculator", () => {
  it("adds and removes tax correctly", async () => {
    expect((await runForm("vat-calculator", { amount: 100, rate: 20, mode: "net", currency: "GBP" })).results?.[0].value).toBe("£120.00");
    const rem = await runForm("vat-calculator", { amount: 120, rate: 20, mode: "gross", currency: "GBP" });
    expect(rem.results?.slice(0, 2).map((x) => x.value)).toEqual(["£100.00", "£20.00"]);
  });
});

describe("unit price", () => {
  it("ranks products by price per unit", () => {
    const r = compareUnitPrices("Small, 2.49, 250\nFamily, $6.99, 750 g\nBulk, 11.50, 1500\nbroken line");
    expect(r.items.map((x) => x.name)).toEqual(["Bulk", "Family", "Small"]);
    expect(r.bad).toEqual([4]);
  });
  it("shows the best value", async () => {
    const r = await runForm("unit-price");
    expect(r.results?.[0]).toMatchObject({ value: "Bulk bag", hint: "$0.77 per 100 g" });
  });
});

describe("fuel cost", () => {
  it("handles metric and US units", async () => {
    const r = await runForm("fuel-cost-calculator", { distance: 350, distUnit: "km", economy: 6.5, ecoUnit: "l100", price: 1.75, priceUnit: "l", round: false, currency: "EUR" });
    expect(r.results?.slice(0, 2).map((x) => x.value)).toEqual(["€39.81", "22.75 L (6.01 US gal)"]);
    const us = await runForm("fuel-cost-calculator", { distance: 300, distUnit: "mi", economy: 30, ecoUnit: "mpg_us", price: 3.5, priceUnit: "gal_us", round: true, currency: "USD" });
    expect(us.results?.[0].value).toBe("$70.00");
  });
});

describe("electricity cost", () => {
  it("computes kWh and costs", async () => {
    const r = await runForm("electricity-cost-calculator", { watts: 1500, hours: 3, price: 0.17, days: 30, currency: "USD" });
    expect(r.results?.map((x) => x.value)).toEqual(["$22.95", "$0.77", "$275.40", "4.5 kWh", "1,620 kWh"]);
  });
});

describe("pace calculator", () => {
  it("computes pace, speed and Riegel predictions", async () => {
    const r = await runForm("pace-calculator", { distance: 10, unit: "km", time: "52:30" });
    expect(r.results?.slice(0, 2).map((x) => x.value)).toEqual(["5:15 /km", "8:27 /mi"]);
    expect(r.table?.rows[1]).toEqual(["10 km", "0:52:30"]);
    expect(r.table?.rows[3][1]).toBe("4:01:31"); // 3150 × (42.195 ÷ 10)^1.06 = 14,490.6 s
    expect((await runForm("pace-calculator", { time: "abc" })).error).toBe(true);
  });
});

describe("aspect ratio", () => {
  it("simplifies, names common ratios and scales", async () => {
    const r = await runForm("aspect-ratio", { w: 1920, h: 1080, nw: 1280, nh: "" });
    expect(r.results?.[0]).toMatchObject({ value: "16:9", hint: "Widescreen HD" });
    expect(r.results?.[2].value).toBe("720");
    expect((await runForm("aspect-ratio", { w: 1366, h: 768 })).results?.[0].value).toBe("683:384");
  });
});

describe("dpi calculator", () => {
  it("converts both ways", async () => {
    expect((await runForm("dpi-calculator", { mode: "pixels", a: 3000, b: 2000, dpi: 300 })).results?.[0].value).toBe("10 × 6.667 in");
    expect((await runForm("dpi-calculator", { mode: "print", a: 8, b: 10, dpi: 300 })).results?.[0].value).toBe("2,400 × 3,000 px");
  });
});

describe("resolution calculator", () => {
  it("computes megapixels, ratio and PPI", async () => {
    const r = await runForm("resolution-calculator", { w: 2560, h: 1440, diag: 27 });
    expect(r.results?.map((x) => x.value).slice(0, 3)).toEqual(["3.686 MP", "16:9", "108.8 PPI"]);
  });
});

describe("dice roller and random engine", () => {
  it("rolls valid notation within range and covers every face", () => {
    const seen = new Set<number>();
    for (let i = 0; i < 600; i++) {
      const r = rollDice("1d6");
      expect(r.total).toBeGreaterThanOrEqual(1);
      expect(r.total).toBeLessThanOrEqual(6);
      seen.add(r.total);
    }
    expect(seen.size).toBe(6);
    const c = rollDice("3d8+2");
    expect(c.rolls).toHaveLength(3);
    expect(c.min).toBe(5);
    expect(c.max).toBe(26);
  });
  it("rejects bad notation", () => {
    expect(() => rollDice("abc")).toThrow(/dice notation/);
    expect(() => rollDice("0d6")).toThrow(/1 and 100/);
  });
  it("randRange is inclusive and handles big spans", () => {
    for (let i = 0; i < 200; i++) {
      const v = randRange(5, 7);
      expect(v >= 5 && v <= 7).toBe(true);
    }
    const big = randRange(0, 2 ** 40);
    expect(big >= 0 && big <= 2 ** 40).toBe(true);
    expect(randInt(1)).toBe(0);
  });
});

describe("random number generator", () => {
  it("respects range, uniqueness and sorting", async () => {
    const r = await runForm("random-number", { min: 1, max: 10, count: 10, unique: true, sort: true, decimals: 0 });
    expect(r.results?.[0].value).toBe("1, 2, 3, 4, 5, 6, 7, 8, 9, 10");
    expect((await runForm("random-number", { min: 1, max: 5, count: 6, unique: true })).error).toBe(true);
    expect((await runForm("random-number", { min: 10, max: 1 })).error).toBe(true);
  });
  it("supports decimals", async () => {
    const v = (await runForm("random-number", { min: 0, max: 1, count: 1, decimals: 2 })).results?.[0].value ?? "";
    expect(v).toMatch(/^[01]\.\d{2}$/);
  });
});

describe("random picker", () => {
  it("picks distinct winners, shuffles and splits teams evenly", async () => {
    const w = await runForm("random-picker", { items: "a\nb\nc\nd", count: 3, mode: "pick" });
    expect(new Set(w.results?.[0].value.split(", ")).size).toBe(3);
    const s = await runForm("random-picker", { items: "a\nb\nc", mode: "shuffle" });
    expect(s.results?.[0].value.split("\n").map((l) => l.slice(3)).sort()).toEqual(["a", "b", "c"]);
    const t = await runForm("random-picker", { items: "a\nb\nc\nd\ne", mode: "teams", teams: 2 });
    expect(t.results?.map((r) => r.value.split(", ").length).sort()).toEqual([2, 3]);
    expect((await runForm("random-picker", { items: "a\nb", count: 5, mode: "pick" })).error).toBe(true);
  });
});

describe("random name generator", () => {
  it("produces each kind in the right shape", () => {
    expect(randomName("full")).toMatch(/^\S+ \S+$/);
    expect(randomName("username")).toMatch(/^[a-z]+_[a-z]+\d{1,2}$/);
    expect(randomName("email")).toMatch(/^[a-z]+\.[a-z]+@example\.com$/);
  });
  it("generates the requested count", async () => {
    expect((await runForm("random-name", { kind: "first", count: 7 })).results?.[0].value.split("\n")).toHaveLength(7);
  });
});

describe("random color", () => {
  it("converts between HEX, RGB and HSL", () => {
    expect(toHex(255, 99, 71)).toBe("#ff6347");
    expect(rgbToHslTriple(255, 99, 71)).toEqual([9, 100, 64]);
    expect(hslToRgb(120, 100, 50)).toEqual([0, 255, 0]);
  });
  it("keeps styled colours in their band", () => {
    for (let i = 0; i < 50; i++) expect(rgbToHslTriple(...randomColor("pastel"))[2]).toBeGreaterThanOrEqual(76);
    for (let i = 0; i < 50; i++) expect(rgbToHslTriple(...randomColor("dark"))[2]).toBeLessThanOrEqual(33);
  });
  it("renders swatches and a table", async () => {
    const r = await runForm("random-color", { count: 4, style: "any" });
    expect(r.svg).toContain("<rect");
    expect(r.table?.rows).toHaveLength(4);
  });
});

describe("world clock", () => {
  it("lists zones at the injected instant and flags unknown ones", async () => {
    const r = await runForm("world-clock", { hour12: false, extra: "Asia/Seoul\nMars/Base", __now: Date.UTC(2026, 2, 15, 9, 30) } as never);
    const rows = Object.fromEntries((r.table?.rows ?? []).map((x) => [x[0], x[1]]));
    expect(rows["Kolkata (Asia)"]).toBe("15:00:00");
    expect(rows["Seoul (Asia)"]).toBe("18:30:00");
    expect(r.note).toMatch(/Mars\/Base/);
  });
});

describe("countdown", () => {
  it("counts down and then up", async () => {
    const target = new Date("2027-01-01T00:00").getTime();
    const r = await runForm("countdown-timer", { event: "New Year", when: "2027-01-01T00:00", __now: target - (2 * 86400 + 3 * 3600 + 4 * 60 + 5) * 1000 } as never);
    expect(r.results?.[0]).toMatchObject({ label: "Until New Year", value: "2d 03h 04m 05s" });
    const after = await runForm("countdown-timer", { event: "", when: "2027-01-01T00:00", __now: target + 60000 } as never);
    expect(after.results?.[0].label).toBe("Time since the event");
  });
});

describe("timer engines", () => {
  it("formats clocks", () => {
    expect(clockFormat(754321)).toBe("12:34.32");
    expect(clockFormat(3_754_321)).toBe("1:02:34.32");
    expect(clockFormat(65_000, false)).toBe("01:05");
    expect(clockFormat(-5)).toBe("00:00.00");
  });
  it("computes lap splits with best and worst", () => {
    const t = lapTable([60000, 115000, 185000]);
    expect(t.map((x) => x.split)).toEqual([60000, 55000, 70000]);
    expect(t.find((x) => x.best)?.lap).toBe(2);
    expect(t.find((x) => x.worst)?.lap).toBe(3);
  });
  it("cycles Pomodoro phases with a long break every fourth focus", () => {
    let s = { phase: "focus" as PomodoroPhase, completedFocus: 0 };
    const seq: string[] = [];
    for (let i = 0; i < 8; i++) {
      s = nextPomodoro(s.phase, s.completedFocus);
      seq.push(s.phase);
    }
    expect(seq).toEqual(["short", "focus", "short", "focus", "short", "focus", "long", "focus"]);
  });
});

describe("stopwatch spec", () => {
  it("is a registered component", () => {
    expect(SPECS.stopwatch).toEqual({ kind: "component", component: "Stopwatch" });
  });
});

describe("timer spec", () => {
  it("is a registered component", () => {
    expect(SPECS.timer).toEqual({ kind: "component", component: "Timer" });
  });
});

describe("pomodoro spec", () => {
  it("is a registered component", () => {
    expect(SPECS["pomodoro-timer"]).toEqual({ kind: "component", component: "Pomodoro" });
  });
});

describe("barcode engine", () => {
  it("has a valid Code 128 table", () => {
    expect(CODE128_TABLE).toHaveLength(107);
    expect(new Set(CODE128_TABLE).size).toBe(107);
    CODE128_TABLE.forEach((p, i) => expect([...p].reduce((a, d) => a + Number(d), 0), String(i)).toBe(i === 106 ? 13 : 11));
  });
  it("encodes Code 128 with the right check symbol and sets", () => {
    const r = encodeCode128("PJJ123C");
    expect(r.codes[0]).toBe(104);
    expect(r.codes[r.codes.length - 2]).toBe(55); // (104 + 48 + 84 + 126 + 68 + 90 + 114 + 245) mod 103
    expect(r.modules.length).toBe(11 * 9 + 13);
    expect(encodeCode128("123456").codes.slice(0, 4)).toEqual([105, 12, 34, 56]);
    expect(() => encodeCode128("é")).toThrow(/can't encode/);
  });
  it("computes and verifies GS1 check digits", () => {
    expect(gs1CheckDigit("400638133393")).toBe(1);
    expect(encodeEAN13("400638133393").text).toBe("4006381333931");
    expect(() => encodeEAN13("4006381333932")).toThrow(/should be 1/);
    expect(encodeUPCA("03600029145").text).toBe("036000291452");
    expect(encodeEAN8("9638507").text).toBe("96385074");
  });
  it("produces the standard module counts and guards", () => {
    const e = encodeEAN13("4006381333931").modules;
    expect(e).toHaveLength(95);
    expect(e.slice(0, 3)).toBe("101");
    expect(e.slice(45, 50)).toBe("01010");
    expect(encodeEAN8("96385074").modules).toHaveLength(67);
    expect(encodeCode39("ABC", true).text).toBe("ABCX"); // (10 + 11 + 12) mod 43 = 33 → X
  });
});

describe("ean-13 page", () => {
  it("renders with the computed check digit", async () => {
    const r = await runForm("ean-barcode", { data: "400638133393", width: "2" });
    expect(r.results?.[0].value).toBe("4006381333931");
    expect(r.svg).toContain("<rect");
    expect((await runForm("ean-barcode", { data: "123" })).error).toBe(true);
  });
});

describe("upc-a page", () => {
  it("renders with the computed check digit", async () => {
    const r = await runForm("upc-barcode", { data: "03600029145", width: "2" });
    expect(r.results?.[0].value).toBe("036000291452");
  });
});

describe("wi-fi qr", () => {
  it("escapes special characters in the payload", () => {
    expect(wifiPayload({ ssid: 'My;Net"', password: "p:a,ss\\", security: "WPA" })).toBe('WIFI:T:WPA;S:My\\;Net\\";P:p\\:a\\,ss\\\\;;');
    expect(wifiPayload({ ssid: "Open", password: "", security: "nopass", hidden: true })).toBe("WIFI:T:nopass;S:Open;H:true;;");
    expect(() => wifiPayload({ ssid: "", password: "x", security: "WPA" })).toThrow(/network name/);
  });
  it("produces a QR code that decodes back to the payload", async () => {
    const QR = (await import("qrcode")).default;
    const jsQR = (await import("jsqr")).default;
    const payload = wifiPayload({ ssid: "Cafe Guest", password: "coffee-2026", security: "WPA" });
    const qr = QR.create(payload, { errorCorrectionLevel: "M" });
    const scale = 6;
    const border = 4;
    const n = qr.modules.size;
    const px = (n + border * 2) * scale;
    const data = new Uint8ClampedArray(px * px * 4).fill(255);
    for (let y = 0; y < n; y++)
      for (let x = 0; x < n; x++)
        if (qr.modules.get(x, y))
          for (let dy = 0; dy < scale; dy++)
            for (let dx = 0; dx < scale; dx++) {
              const i = (((y + border) * scale + dy) * px + (x + border) * scale + dx) * 4;
              data[i] = data[i + 1] = data[i + 2] = 0;
            }
    expect(jsQR(data, px, px)?.data).toBe(payload);
    expect(await qrSvg(payload)).toContain("<svg");
  });
});

describe("vcard qr", () => {
  it("builds an escaped vCard 3.0", () => {
    const v = vcardPayload({ first: "Ana", last: "Silva, Jr", org: "Studio; Co", phone: "+1 (555) 555-0142", email: "ana@example.com" });
    expect(v).toContain("N:Silva\\, Jr;Ana;;;");
    expect(v).toContain("ORG:Studio\\; Co");
    expect(v).toContain("TEL;TYPE=CELL:+15555550142");
    expect(v.startsWith("BEGIN:VCARD\r\nVERSION:3.0")).toBe(true);
    expect(() => vcardPayload({ first: "", last: "" })).toThrow(/name or a company/);
  });
  it("renders a QR and a .vcf download", async () => {
    const r = await runForm("vcard-qr");
    expect(r.svg).toContain("<svg");
    expect(r.download?.filename).toBe("contact.vcf");
  });
});

describe("expression evaluator", () => {
  it("follows maths precedence and associativity", () => {
    expect(evaluate("2+3*4")).toBe(14);
    expect(evaluate("2^3^2")).toBe(512);
    expect(evaluate("-3^2")).toBe(-9);
    expect(evaluate("(2+3)*4")).toBe(20);
    expect(evaluate("10 % 4")).toBe(2);
    expect(evaluate("5!")).toBe(120);
    expect(evaluate("2π")).toBeCloseTo(6.283185307, 9);
    expect(evaluate("3(4+1)")).toBe(15);
    expect(evaluate("2×3÷4−1")).toBe(0.5);
  });
  it("handles functions, degrees and nCr/nPr", () => {
    expect(evaluate("sin(30)", { degrees: true })).toBeCloseTo(0.5, 12);
    expect(evaluate("sin(180)", { degrees: true })).toBe(0);
    expect(evaluate("sin(pi/2)")).toBe(1);
    expect(evaluate("log(1000)+ln(e)")).toBe(4);
    expect(evaluate("sqrt(16)+√9")).toBe(7);
    expect(evaluate("ncr(5,2)")).toBe(10);
    expect(evaluate("npr(5,2)")).toBe(20);
    expect(evaluate("ans*2", { ans: 21 })).toBe(42);
  });
  it("reports clear errors", () => {
    expect(() => evaluate("2+")).toThrow(/incomplete/);
    expect(() => evaluate("(2+3")).toThrow(/never closed/);
    expect(() => evaluate("2+3)")).toThrow(/no matching/);
    expect(() => evaluate("foo(2)")).toThrow(/Unknown name/);
    expect(() => evaluate("sqrt(-1)")).toThrow(/no real-number answer/);
    expect(() => evaluate("2.5!")).toThrow(/whole number/);
  });
});

describe("qr content parsing", () => {
  it("recognises links, Wi-Fi, email, phone, contacts and text", () => {
    expect(parseQrContent("https://example.com/x")).toEqual({ kind: "url", url: "https://example.com/x" });
    expect(parseQrContent('WIFI:T:WPA;S:My\\;Net;P:p\\:ass;;')).toEqual({ kind: "wifi", ssid: "My;Net", password: "p:ass", security: "WPA", hidden: false });
    expect(parseQrContent("mailto:a@b.co?subject=hi")).toEqual({ kind: "email", address: "a@b.co" });
    expect(parseQrContent("tel:+15551234")).toEqual({ kind: "phone", number: "+15551234" });
    expect(parseQrContent("BEGIN:VCARD\r\nVERSION:3.0\r\nFN:Ana Silva\r\nEND:VCARD")).toEqual({ kind: "contact", name: "Ana Silva" });
    expect(parseQrContent("hello")).toEqual({ kind: "text", text: "hello" });
  });
});

describe("qr scanner spec", () => {
  it("is a registered component", () => {
    expect(SPECS["qr-scanner"]).toEqual({ kind: "component", component: "QrScanner" });
  });
});

describe("scientific calculator spec", () => {
  it("is a registered component", () => {
    expect(SPECS["scientific-calculator"]).toEqual({ kind: "component", component: "Calculator" });
  });
});

describe("scientific calculator pro spec", () => {
  it("is a registered component", () => {
    expect(SPECS["scientific-calculator-pro"]).toEqual({ kind: "component", component: "CalculatorPro" });
  });
});
