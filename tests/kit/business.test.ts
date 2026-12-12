import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { crc32, deflateSync } from "node:zlib";
import fontkit from "@pdf-lib/fontkit";
import { PDFDocument } from "pdf-lib";
import {
  accentPair,
  blankItem,
  breakEven,
  columnsFor,
  commission,
  computeTotals,
  conversion,
  cpc,
  cpm,
  ctr,
  DOC_KINDS,
  fileName,
  fmtDate,
  fmtMoney,
  freelanceRate,
  hm,
  layoutDoc,
  marginCalc,
  pageSvg,
  parseAmount,
  parseHours,
  parseTiers,
  revenueProjection,
  roas,
  roi,
  roundMoney,
  salary,
  sampleDoc,
  wilson,
  wrap,
  type BizDoc,
  type DocType,
  type Measure,
} from "@/features/kit/business/engines";
import { fontMeasure } from "@/features/kit/business/measure";
import { renderPdf } from "@/features/kit/business/pdf";
import { pruneFont } from "@/features/pdf-tools/engines/pruneFont";
import { SPECS } from "@/features/kit/business/specs";
import { COMPONENTS } from "@/features/kit/business/components";
import { kitBusinessDefs } from "@/data/kit/business";
import { devTools } from "@/data/devTools";
import { textTools } from "@/data/textTools";
import { imageTools } from "@/data/imageTools";
import { utilityTools } from "@/data/utilityTools";
import { PDF_TOOLS } from "@/data/pdfTools";
import { defaultValues, type FormToolSpec } from "@/features/kit/types";

async function runForm(slug: string, over: Record<string, string | number | boolean> = {}) {
  const spec = SPECS[slug] as FormToolSpec;
  return spec.compute({ ...defaultValues(spec.fields), __seed: 0, __tick: 0, ...over });
}

const FONTS = {
  regular: new Uint8Array(readFileSync("public/fonts/Arimo-Regular.ttf")),
  bold: new Uint8Array(readFileSync("public/fonts/Arimo-Bold.ttf")),
};
const ME = fontMeasure(FONTS);
const TODAY = "2026-12-12";
const doc = (type: DocType, over: Partial<BizDoc> = {}): BizDoc => ({ ...sampleDoc(type, TODAY), ...over });
const item = (o: Partial<ReturnType<typeof blankItem>>) => ({ ...blankItem(), ...o });

async function pdfText(bytes: Uint8Array): Promise<string[]> {
  const pdfjs = await import("pdfjs-dist/legacy/build/pdf.mjs");
  const d = await pdfjs.getDocument({ data: bytes.slice() }).promise;
  const pages: string[] = [];
  for (let i = 1; i <= d.numPages; i++) pages.push((await (await d.getPage(i)).getTextContent()).items.map((x) => ("str" in x ? x.str : "")).join(""));
  return pages;
}

/** A tiny real PNG (w×h, solid colour), for the logo tests. */
function png(w: number, h: number): Uint8Array {
  const chunk = (type: string, data: Uint8Array) => {
    const out = new Uint8Array(12 + data.length);
    const dv = new DataView(out.buffer);
    dv.setUint32(0, data.length);
    out.set(Buffer.from(type, "ascii"), 4);
    out.set(data, 8);
    dv.setUint32(8 + data.length, crc32(Buffer.concat([Buffer.from(type, "ascii"), Buffer.from(data)])));
    return out;
  };
  const ihdr = new Uint8Array(13);
  const v = new DataView(ihdr.buffer);
  v.setUint32(0, w);
  v.setUint32(4, h);
  ihdr.set([8, 2, 0, 0, 0], 8);
  const raw = new Uint8Array(h * (1 + w * 3));
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) raw.set([30, 90, 200], y * (1 + w * 3) + 1 + x * 3);
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk("IHDR", ihdr), chunk("IDAT", deflateSync(raw)), chunk("IEND", new Uint8Array())]);
}

/* ------------------------------------ registry ------------------------------------ */

describe("kit business registry", () => {
  it("every kit business tool has a spec, and every spec a tool", () => {
    expect(new Set(kitBusinessDefs.map((d) => d.slug))).toEqual(new Set(Object.keys(SPECS)));
    expect(kitBusinessDefs.length).toBe(21);
  });

  it("tools reach the Everyday registry with a business kit marker", () => {
    for (const d of kitBusinessDefs) {
      const t = utilityTools.find((x) => x.slug === d.slug);
      expect(t?.kit, d.slug).toBe("business");
      expect(t?.category, d.slug).toBe("utility");
    }
  });

  it("slugs and titles are unique across every registry", () => {
    const all = [...devTools, ...textTools, ...imageTools, ...utilityTools, ...PDF_TOOLS];
    expect(all.length).toBe(new Set(all.map((t) => t.slug)).size);
    expect(all.length).toBe(new Set(all.map((t) => t.title.toLowerCase())).size);
  });

  it("folded JellyKit pages are not built twice", () => {
    const slugs = new Set(kitBusinessDefs.map((d) => d.slug));
    for (const merged of ["markup-calculator", "bill-generator"]) expect(slugs.has(merged), merged).toBe(false);
  });

  it("every def has 2–3 sentences of description, at least two FAQs and resolvable related tools", () => {
    const known = new Set([...devTools, ...textTools, ...imageTools, ...utilityTools, ...PDF_TOOLS].map((t) => t.slug));
    for (const d of kitBusinessDefs) {
      expect(d.faqs.length, d.slug).toBeGreaterThanOrEqual(2);
      const sentences = d.heroDesc.split(/[.!?](\s|$)/).filter((s) => s && s.trim()).length;
      expect(sentences, d.slug).toBeGreaterThanOrEqual(2);
      expect(sentences, d.slug).toBeLessThanOrEqual(3);
      for (const r of d.related ?? []) expect(known.has(r), `${d.slug} → ${r}`).toBe(true);
    }
  });

  it("every form computes its defaults without an error", async () => {
    for (const [slug, spec] of Object.entries(SPECS)) {
      if (spec.kind !== "form") continue;
      const r = await runForm(slug);
      expect(r.error, `${slug}: ${r.note}`).toBeFalsy();
      expect(r.results?.some((x) => x.primary), slug).toBe(true);
    }
  });

  it("every component spec names an existing component", () => {
    for (const spec of Object.values(SPECS)) if (spec.kind === "component") expect(COMPONENTS[spec.component]).toBeTypeOf("function");
  });
});

/* -------------------------------------- money ------------------------------------- */

describe("money", () => {
  it("formats with the currency's symbol, grouping and decimals", () => {
    expect(fmtMoney(1234.5, "USD")).toBe("$1,234.50");
    expect(fmtMoney(1234567.5, "INR")).toBe("₹12,34,567.50");
    expect(fmtMoney(1234.5, "JPY")).toBe("¥1,235");
    expect(fmtMoney(-5, "EUR")).toBe("−€5.00");
    expect(fmtMoney(10, "none")).toBe("10.00");
    expect(fmtMoney(10, "AUD")).toBe("A$10.00");
  });

  it("falls back to the currency code when the font lacks the symbol", () => {
    expect(fmtMoney(5, "THB", ME.has)).toBe("THB 5.00");
    expect(fmtMoney(5, "INR", ME.has)).toBe("₹5.00");
  });

  it("rounds half-cents up despite float error", () => {
    expect(roundMoney(1.005, "USD")).toBe(1.01);
    expect(roundMoney(-1.005, "USD")).toBe(-1.01);
    expect(roundMoney(2.5, "JPY")).toBe(3);
  });

  it("parses typed amounts", () => {
    expect(parseAmount("1,234.50")).toBe(1234.5);
    expect(parseAmount("$99")).toBe(99);
    expect(parseAmount("")).toBe(0);
    expect(parseAmount("12abc")).toBeNaN();
    expect(parseAmount("two")).toBeNaN();
    expect(parseAmount("USD 40")).toBe(40);
    expect(parseAmount("Rs. 40")).toBe(40);
    expect(parseAmount("R$40")).toBe(40);
    expect(parseAmount("−3")).toBe(-3);
  });
});

/* ----------------------------------- calculators ---------------------------------- */

describe("calculators", () => {
  it("break-even: units, revenue, target and the no-margin error", () => {
    const r = breakEven({ fixed: 5000, price: 25, variable: 10, target: 3000 });
    expect(r.units).toBeCloseTo(333.333, 3);
    expect(r.unitsWhole).toBe(334);
    expect(r.revenue).toBe(8350);
    expect(r.targetUnits).toBe(534);
    expect(r.rows.find((x) => x.units === 334)!.profit).toBe(10);
    expect(() => breakEven({ fixed: 100, price: 10, variable: 10 })).toThrow(/higher than the variable cost/);
  });

  it("commission: flat, marginal tiers and whole-amount tiers", () => {
    expect(commission({ sales: 60000, mode: "flat", rate: 5, tiers: "", base: 0 }).commission).toBe(3000);
    const t = "0: 5%\n20,000: 7.5%\n50,000: 10%";
    // 20,000 × 5% + 30,000 × 7.5% + 10,000 × 10% = 1,000 + 2,250 + 1,000
    expect(commission({ sales: 60000, mode: "tiered", rate: 0, tiers: t, base: 2000 })).toMatchObject({ commission: 4250, earnings: 6250 });
    expect(commission({ sales: 60000, mode: "whole", rate: 0, tiers: t, base: 0 }).commission).toBe(6000);
    expect(commission({ sales: 10000, mode: "whole", rate: 0, tiers: t, base: 0 }).commission).toBe(500);
  });

  it("parses tiers in several spellings and rejects bad ones", () => {
    expect(parseTiers("10000+ 8\n0 - 5")).toEqual([{ from: 0, rate: 5 }, { from: 10000, rate: 8 }]);
    expect(parseTiers("5000: 3%")[0]).toEqual({ from: 0, rate: 0 });
    expect(() => parseTiers("lots: many")).toThrow(/Line 1/);
    expect(() => parseTiers("0: 5\n0: 6")).toThrow(/Two tiers/);
  });

  it("conversion rate with a Wilson interval", () => {
    const r = conversion({ visitors: 12000, conversions: 300, revenue: 15000, target: 3 });
    expect(r.rate).toBeCloseTo(2.5, 10);
    expect(r.low).toBeCloseTo(2.236, 2);
    expect(r.high).toBeCloseTo(2.795, 2);
    expect(r.orderValue).toBe(50);
    expect(r.targetConversions).toBe(360);
    expect(r.extraRevenue).toBe(3000);
    expect(wilson(0, 10)[0]).toBe(0);
    expect(() => conversion({ visitors: 10, conversions: 11, revenue: 0, target: 0 })).toThrow(/more than visitors/);
  });

  it("CPC, CPM and CTR solve for any one value", () => {
    expect(cpc("cpc", { cost: 500, clicks: 400, cpc: 0 }).cpc).toBe(1.25);
    expect(cpc("cost", { cost: 0, clicks: 400, cpc: 1.25 }).cost).toBe(500);
    expect(cpc("clicks", { cost: 500, clicks: 0, cpc: 1.25 }).clicks).toBe(400);
    expect(cpm("cpm", { cost: 250, impressions: 100000, cpm: 0 }).cpm).toBe(2.5);
    expect(cpm("impressions", { cost: 250, impressions: 0, cpm: 2.5 }).impressions).toBe(100000);
    expect(ctr("ctr", { clicks: 250, impressions: 10000, ctr: 0 }).ctr).toBe(2.5);
    expect(ctr("impressions", { clicks: 250, impressions: 0, ctr: 2.5 }).impressions).toBe(10000);
    expect(() => ctr("ctr", { clicks: 20, impressions: 10, ctr: 0 })).toThrow(/more than impressions/);
    expect(() => cpc("cpc", { cost: 5, clicks: 0, cpc: 0 })).toThrow(/clicks/);
  });

  it("ROAS with break-even and profit", () => {
    const r = roas({ revenue: 12000, spend: 3000, margin: 40 });
    expect(r.roas).toBe(4);
    expect(r.breakEven).toBe(2.5);
    expect(r.profit).toBe(1800);
    expect(roas({ revenue: 9000, spend: 3000, margin: 25 }).profit).toBeLessThan(0);
  });

  it("ROI with costs and annualised return", () => {
    const r = roi({ invested: 10000, returned: 13500, costs: 0, length: 3, unit: "years" });
    expect(r.roi).toBeCloseTo(35, 10);
    expect(r.annual).toBeCloseTo(10.52, 2);
    // Costs add to what was put in: 3,000 gain on 10,500
    expect(roi({ invested: 10000, returned: 13500, costs: 500, length: 0, unit: "years" }).roi).toBeCloseTo(28.571, 3);
    expect(roi({ invested: 100, returned: 110, costs: 0, length: 6, unit: "months" }).annual).toBeCloseTo(21, 0);
  });

  it("margin and markup in every direction", () => {
    expect(marginCalc("cost-price", { cost: 60, price: 100, pct: 0 })).toMatchObject({ margin: 40, profit: 40 });
    expect(marginCalc("cost-price", { cost: 60, price: 100, pct: 0 }).markup).toBeCloseTo(66.667, 3);
    expect(marginCalc("cost-margin", { cost: 60, price: 0, pct: 40 }).price).toBeCloseTo(100, 10);
    expect(marginCalc("cost-markup", { cost: 60, price: 0, pct: 50 }).price).toBe(90);
    expect(marginCalc("price-margin", { cost: 0, price: 100, pct: 40 }).cost).toBe(60);
    expect(marginCalc("price-markup", { cost: 0, price: 90, pct: 50 }).cost).toBe(60);
    expect(() => marginCalc("cost-margin", { cost: 60, price: 0, pct: 100 })).toThrow(/under 100%/);
  });

  it("revenue projection compounds monthly", () => {
    const r = revenueProjection({ units: 500, price: 20, growth: 5, months: 12 });
    expect(r.monthly).toBe(10000);
    expect(r.rows[0].revenue).toBeCloseTo(10500, 6);
    expect(r.final).toBeCloseTo(10000 * 1.05 ** 12, 6);
    expect(r.yearlyGrowth).toBeCloseTo(79.59, 2);
    expect(() => revenueProjection({ units: 1, price: 1, growth: 0, months: 0 })).toThrow(/between 1 and 120/);
  });

  it("salary converts between periods", () => {
    const r = salary({ amount: 25, period: "hour", hoursPerWeek: 40, daysPerWeek: 5, weeks: 52 });
    expect(r.annual).toBe(52000);
    expect(r.rows.find((x) => x.period === "month")!.amount).toBeCloseTo(4333.33, 2);
    expect(r.rows.find((x) => x.period === "day")!.amount).toBe(200);
    expect(salary({ amount: 52000, period: "year", hoursPerWeek: 40, daysPerWeek: 5, weeks: 52 }).rows[0].amount).toBe(25);
  });

  it("freelance rate covers income, tax, costs and the buffer", () => {
    const r = freelanceRate({ income: 60000, costs: 6000, tax: 25, weeksOff: 6, billableHours: 25, hoursPerDay: 8, buffer: 10 });
    // (60,000 ÷ 0.75 + 6,000) × 1.1 = 94,600 over 46 × 25 = 1,150 hours
    expect(r.revenue).toBeCloseTo(94600, 6);
    expect(r.billable).toBe(1150);
    expect(r.hourly).toBeCloseTo(82.26, 2);
    expect(r.daily).toBeCloseTo(658.09, 2);
    expect(() => freelanceRate({ income: 1, costs: 0, tax: 100, weeksOff: 0, billableHours: 10, hoursPerDay: 8, buffer: 0 })).toThrow(/tax rate/);
  });

  it("form specs throw plain-English errors for impossible input (the workspace shows them)", async () => {
    await expect(runForm("break-even-calculator", { price: 5, variable: 10 })).rejects.toThrow(/higher than the variable cost/);
    await expect(runForm("cpc-calculator", { clicks: "" })).rejects.toThrow(/Enter clicks/);
  });
});

/* ------------------------------------- totals ------------------------------------- */

describe("document totals", () => {
  it("every sample document adds up and has no unreadable fields", () => {
    const expected: Record<DocType, number> = {
      invoice: 1925, proforma: 1230, quote: 3806, receipt: 120, "credit-note": 54.98,
      "purchase-order": 535.7, "packing-slip": 0, "expense-report": 231.6, timesheet: 511.5,
    };
    for (const t of Object.keys(DOC_KINDS) as DocType[]) {
      const r = computeTotals(doc(t));
      expect(r.total, t).toBeCloseTo(expected[t], 10);
      expect(r.issues, t).toEqual([]);
    }
  });

  it("discount comes off before tax, shared across tax rates", () => {
    const d = doc("invoice", {
      taxMode: "line",
      discount: "10",
      discountType: "percent",
      shipping: "15",
      items: [item({ description: "A", qty: "2", price: "50", tax: "20" }), item({ description: "B", qty: "1", price: "100", tax: "5" })],
    });
    const r = computeTotals(d);
    expect(r.subtotal).toBe(200);
    expect(r.discount).toBe(20);
    expect(r.taxes).toEqual([
      { label: "Tax", rate: 5, amount: 4.5 },
      { label: "Tax", rate: 20, amount: 18 },
    ]);
    expect(r.total).toBe(200 - 20 + 22.5 + 15);
  });

  it("a fixed discount can't exceed the subtotal", () => {
    expect(computeTotals(doc("invoice", { taxMode: "none", discount: "99999", discountType: "amount" })).total).toBe(0);
  });

  it("splits GST into CGST and SGST without losing a cent", () => {
    const r = computeTotals(doc("invoice", { taxMode: "all", taxRate: "18", taxLabel: "GST", splitTax: true, items: [item({ description: "X", qty: "1", price: "100.05" })] }));
    // 18% of 100.05 = 18.009 → 18.01, split as 9.01 + 9.00
    expect(r.taxes.map((t) => [t.label, t.rate, t.amount])).toEqual([
      ["CGST", 9, 9.01],
      ["SGST", 9, 9],
    ]);
    expect(r.tax).toBe(18.01);
  });

  it("receipts are paid in full unless a part-payment is entered", () => {
    expect(computeTotals(doc("receipt")).balance).toBe(0);
    const part = computeTotals(doc("receipt", { paid: "50" }));
    expect(part.paid).toBe(50);
    expect(part.balance).toBe(70);
  });

  it("expense reports total by category and take off the advance", () => {
    const r = computeTotals(doc("expense-report", { paid: "100" }));
    expect(r.byCategory).toEqual([
      { category: "Travel", amount: 64.4 },
      { category: "Meals", amount: 38.2 },
      { category: "Accommodation", amount: 129 },
    ]);
    expect(r.balance).toBeCloseTo(131.6, 10);
  });

  it("timesheets parse h:mm, round each entry up and use per-line rates", () => {
    const d = doc("timesheet", {
      taxMode: "none",
      rate: "80",
      rounding: 15,
      items: [item({ description: "a", qty: "1:05" }), item({ description: "b", qty: "2", price: "100" })],
    });
    const r = computeTotals(d);
    expect(r.lines.map((l) => [l.qty, l.amount])).toEqual([
      [1.25, 100],
      [2, 200],
    ]);
    expect(r.hours).toBe(3.25);
  });

  it("packing slips count ordered and shipped (blank shipped = all)", () => {
    const r = computeTotals(doc("packing-slip"));
    expect([r.qty, r.shipped]).toEqual([9, 8]);
    expect(computeTotals(doc("packing-slip", { items: [item({ description: "x", qty: "3" })] })).shipped).toBe(3);
  });

  it("unreadable numbers count as 0 and are reported", () => {
    const r = computeTotals(doc("invoice", { taxMode: "none", items: [item({ description: "x", qty: "two", price: "5" })] }));
    expect(r.total).toBe(0);
    expect(r.issues).toEqual(["the quantity in row 1"]);
  });

  it("parses hours in every supported form", () => {
    expect(parseHours("1.5")).toBe(1.5);
    expect(parseHours("1:30")).toBe(1.5);
    expect(parseHours("90m")).toBe(1.5);
    expect(parseHours("2h 15m")).toBe(2.25);
    expect(parseHours("3h")).toBe(3);
    expect(parseHours("")).toBe(0);
    expect(parseHours("soon")).toBeNaN();
    expect(hm(2.25)).toBe("2:15");
  });

  it("columns follow the toggles", () => {
    expect(columnsFor({ type: "invoice", showCode: false, taxMode: "all" })).toEqual(["description", "qty", "price", "amount"]);
    expect(columnsFor({ type: "invoice", showCode: true, taxMode: "line" })).toEqual(["code", "description", "qty", "price", "tax", "amount"]);
    expect(columnsFor({ type: "packing-slip", showCode: true, taxMode: "none" })).not.toContain("price");
  });

  it("file names are safe", () => {
    expect(fileName(doc("invoice", { number: 'INV/42:"x"' }))).toBe("Invoice INV-42-x-.pdf");
  });
});

/* ------------------------------------- layout ------------------------------------- */

describe("layout", () => {
  const texts = (l: ReturnType<typeof layoutDoc>, page = 0) => l.pages[page].ops.filter((o) => o.k === "text").map((o) => (o as { s: string }).s);

  it("wraps words to a width and breaks long words", () => {
    const fake: Measure = { width: (s, size) => s.length * size * 0.5, has: () => true };
    expect(wrap("one two three four", 40, 10, false, fake)).toEqual(["one two", "three", "four"]);
    expect(wrap("abcdefghijkl", 20, 10, false, fake)).toEqual(["abcd", "efgh", "ijkl"]);
    expect(wrap("a\n\nb", 100, 10, false, fake)).toEqual(["a", "", "b"]);
  });

  it("formats dates day-month-year", () => {
    expect(fmtDate("2026-03-05")).toBe("5 Mar 2026");
    expect(fmtDate("next week")).toBe("next week");
  });

  it("every document type lays out on one page with its title and total", () => {
    for (const t of Object.keys(DOC_KINDS) as DocType[]) {
      const l = layoutDoc(doc(t), ME);
      expect(l.pages.length, t).toBe(1);
      const s = texts(l);
      expect(s, t).toContain(DOC_KINDS[t].title.toUpperCase());
      if (DOC_KINDS[t].prices) expect(s, t).toContain(fmtMoney(l.totals.total, "USD"));
      expect(l.missing, t).toEqual([]);
    }
  });

  it("nothing is drawn outside the page", () => {
    const l = layoutDoc(doc("invoice", { paper: "letter", items: Array.from({ length: 60 }, (_, i) => item({ description: `Line ${i + 1} ${"long words ".repeat(i % 7)}`, qty: "1", price: "10" })) }), ME);
    for (const p of l.pages)
      for (const o of p.ops) {
        if (o.k !== "text") continue;
        expect(o.y).toBeLessThan(p.h);
        expect(o.y).toBeGreaterThan(0);
        const w = ME.width(o.s, o.size, o.bold);
        const left = o.align === "right" ? o.x - w : o.align === "center" ? o.x - w / 2 : o.x;
        expect(left).toBeGreaterThanOrEqual(41.9);
        expect(left + w).toBeLessThanOrEqual(p.w - 41.9);
      }
  });

  it("long item lists flow onto more pages, repeating the table header and numbering pages", () => {
    const l = layoutDoc(doc("invoice", { items: Array.from({ length: 80 }, (_, i) => item({ description: `Item ${i + 1}`, qty: "1", price: "1" })) }), ME);
    expect(l.pages.length).toBeGreaterThan(1);
    for (let i = 0; i < l.pages.length; i++) {
      expect(texts(l, i)).toContain(`Page ${i + 1} of ${l.pages.length}`);
      if (i < l.pages.length - 1 || texts(l, i).includes("Item 80")) expect(texts(l, i)).toContain("Description");
    }
    expect(l.pages.flatMap((_, i) => texts(l, i)).filter((s) => /^Item \d+$/.test(s))).toHaveLength(80);
  });

  it("reports characters the font can't draw", () => {
    const l = layoutDoc(doc("invoice", { to: { name: "東京商事", details: "" } }), ME);
    expect(l.missing).toEqual(expect.arrayContaining(["東", "京"]));
    expect(layoutDoc(doc("invoice", { to: { name: "Ελληνικά Кириллица ₹€", details: "" } }), ME).missing).toEqual([]);
  });

  it("uses readable text on the accent colour", () => {
    expect(accentPair("#1f2937")).toEqual({ fill: "#1f2937", on: "#ffffff", text: "#1f2937" });
    expect(accentPair("#fde047").on).toBe("#111827");
    expect(accentPair("#fde047").text).toBe("#111827");
    expect(accentPair("not a colour").fill).toBe("#1f2937");
  });

  it("the SVG preview escapes user text", () => {
    const l = layoutDoc(doc("invoice", { to: { name: '<script>alert("x")</script>', details: "" } }), ME);
    const svg = pageSvg(l.pages[0], "Test");
    expect(svg).not.toContain("<script>");
    expect(svg).toContain("&lt;script&gt;");
    expect(svg).toContain("font-kerning:none");
  });
});

/* -------------------------------------- PDF --------------------------------------- */

describe("PDF", () => {
  it("renders every document type with its text extractable", async () => {
    for (const t of Object.keys(DOC_KINDS) as DocType[]) {
      const d = doc(t);
      const l = layoutDoc(d, ME);
      const bytes = await renderPdf(d, FONTS, l);
      expect(new TextDecoder().decode(bytes.slice(0, 5)), t).toBe("%PDF-");
      const pdf = await PDFDocument.load(bytes);
      expect(pdf.getPageCount(), t).toBe(l.pages.length);
      expect(pdf.getTitle(), t).toBe(`${DOC_KINDS[t].title} ${d.number}`);
      const text = (await pdfText(bytes)).join("\n");
      expect(text, t).toContain(DOC_KINDS[t].title.toUpperCase());
      expect(text, t).toContain(d.from.name);
      if (DOC_KINDS[t].prices) expect(text, t).toContain(fmtMoney(l.totals.total, "USD"));
      expect(bytes.length, t).toBeLessThan(120_000);
    }
  }, 30_000);

  it("multi-page PDFs and currency symbols survive", async () => {
    const d = doc("invoice", { currency: "INR", items: Array.from({ length: 70 }, (_, i) => item({ description: `Item ${i + 1}`, qty: "1", price: "1000" })) });
    const bytes = await renderPdf(d, FONTS);
    const pages = await pdfText(bytes);
    expect(pages.length).toBeGreaterThan(1);
    expect(pages.join("")).toContain("₹70,000.00");
  }, 30_000);

  it("embeds a logo", async () => {
    const p = png(40, 20);
    const d = doc("invoice", { logo: { dataUrl: `data:image/png;base64,${Buffer.from(p).toString("base64")}`, kind: "png", width: 40, height: 20 } });
    const l = layoutDoc(d, ME);
    expect(l.pages[0].ops.some((o) => o.k === "image")).toBe(true);
    const bytes = await renderPdf(d, FONTS, l);
    expect(new TextDecoder("latin1").decode(bytes)).toContain("/Subtype /Image");
  });
});

describe("font pruning", () => {
  it("keeps the outlines it was asked for and empties the rest, without renumbering", () => {
    const keepText = "Invoice 1,234.50";
    const orig = fontkit.create(FONTS.regular) as unknown as { glyphForCodePoint(c: number): { id: number; path: { commands: unknown[] }; advanceWidth: number }; numGlyphs: number };
    const ids = ME.glyphIds(keepText, false);
    const pruned = pruneFont(FONTS.regular, ids);
    expect(pruned.length).toBeLessThan(FONTS.regular.length / 3);
    const f = fontkit.create(pruned) as unknown as typeof orig;
    expect(f.numGlyphs).toBe(orig.numGlyphs);
    for (const ch of new Set(keepText.replace(/ /g, ""))) {
      const a = orig.glyphForCodePoint(ch.codePointAt(0)!);
      const b = f.glyphForCodePoint(ch.codePointAt(0)!);
      expect(b.id, ch).toBe(a.id);
      expect(b.path.commands.length, ch).toBe(a.path.commands.length);
      expect(b.advanceWidth, ch).toBe(a.advanceWidth);
    }
    expect(f.glyphForCodePoint("Z".codePointAt(0)!).path.commands.length).toBe(0);
    expect(f.glyphForCodePoint("Z".codePointAt(0)!).advanceWidth).toBe(orig.glyphForCodePoint("Z".codePointAt(0)!).advanceWidth);
  });

  it("keeps the parts of composite glyphs (accented letters)", () => {
    const f0 = fontkit.create(FONTS.regular) as unknown as { glyphForCodePoint(c: number): { id: number; path: { commands: unknown[] } } };
    const e = f0.glyphForCodePoint("é".codePointAt(0)!);
    const f = fontkit.create(pruneFont(FONTS.regular, [e.id])) as unknown as typeof f0;
    expect(f.glyphForCodePoint("é".codePointAt(0)!).path.commands.length).toBe(e.path.commands.length);
    expect(e.path.commands.length).toBeGreaterThan(0);
  });
});
