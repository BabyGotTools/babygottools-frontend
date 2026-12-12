/** Business calculators: pure functions, no DOM. Errors are thrown as plain-English messages. */

const fail = (msg: string): never => {
  throw new Error(msg);
};
const finite = (n: number, what: string) => (Number.isFinite(n) ? n : fail(`Enter a number for ${what}.`));

/* --------------------------------- Break-even --------------------------------- */

export function breakEven(o: { fixed: number; price: number; variable: number; target?: number }) {
  const fixed = finite(o.fixed, "fixed costs");
  const price = finite(o.price, "the price");
  const variable = finite(o.variable, "the variable cost");
  if (fixed < 0 || price < 0 || variable < 0) fail("Costs and price can't be negative.");
  const cm = price - variable;
  if (cm <= 0) fail("The price must be higher than the variable cost per unit, or every sale loses money and there is no break-even point.");
  const units = fixed / cm;
  const unitsWhole = Math.ceil(units - 1e-9);
  const cmRatio = cm / price;
  const target = Math.max(0, o.target ?? 0);
  const targetUnits = target ? Math.ceil((fixed + target) / cm - 1e-9) : 0;
  const at = (u: number) => ({ units: u, revenue: u * price, cost: fixed + u * variable, profit: u * cm - fixed });
  const steps = unitsWhole === 0 ? [0, 10, 50, 100] : [0.5, 0.75, 1, 1.25, 1.5, 2].map((k) => Math.round(unitsWhole * k));
  return { units, unitsWhole, revenue: unitsWhole * price, exactRevenue: fixed / cmRatio, cm, cmRatio, targetUnits, targetRevenue: targetUnits * price, rows: [...new Set(steps)].map(at) };
}

/* --------------------------------- Commission --------------------------------- */

export interface Tier {
  from: number;
  rate: number;
}

/** "0: 5%\n10,000: 7.5%" (or "10000+ 7.5") → tiers sorted by threshold. */
export function parseTiers(text: string): Tier[] {
  const tiers: Tier[] = [];
  text.split(/\r?\n/).forEach((raw, i) => {
    const line = raw.trim();
    if (!line) return;
    const m = line.replace(/,/g, "").match(/^[^\d]*?(\d+(?:\.\d+)?)\s*\+?\s*(?:[:=\-–>]|\s)\s*(\d+(?:\.\d+)?)\s*%?$/);
    if (!m) fail(`Line ${i + 1} isn't a tier. Write each one as "sales from: rate", for example "10000: 7.5%".`);
    tiers.push({ from: Number(m![1]), rate: Number(m![2]) });
  });
  if (!tiers.length) fail("Add at least one tier.");
  tiers.sort((a, b) => a.from - b.from);
  for (let i = 1; i < tiers.length; i++) if (tiers[i].from === tiers[i - 1].from) fail(`Two tiers start at ${tiers[i].from}.`);
  if (tiers[0].from > 0) tiers.unshift({ from: 0, rate: 0 });
  return tiers;
}

export type CommissionMode = "flat" | "tiered" | "whole";

export function commission(o: { sales: number; mode: CommissionMode; rate: number; tiers: string; base: number }) {
  const sales = finite(o.sales, "sales");
  if (sales < 0) fail("Sales can't be negative.");
  const base = Math.max(0, o.base || 0);
  let total = 0;
  const rows: { band: string; amount: number; rate: number; commission: number }[] = [];
  if (o.mode === "flat") {
    total = (sales * o.rate) / 100;
    rows.push({ band: "All sales", amount: sales, rate: o.rate, commission: total });
  } else {
    const tiers = parseTiers(o.tiers);
    if (o.mode === "whole") {
      const t = [...tiers].reverse().find((x) => sales >= x.from) ?? tiers[0];
      total = (sales * t.rate) / 100;
      rows.push({ band: `Sales reached ${t.from.toLocaleString("en-US")}`, amount: sales, rate: t.rate, commission: total });
    } else {
      tiers.forEach((t, i) => {
        const to = tiers[i + 1]?.from ?? Infinity;
        const slice = Math.max(0, Math.min(sales, to) - t.from);
        const c = (slice * t.rate) / 100;
        total += c;
        rows.push({ band: to === Infinity ? `${t.from.toLocaleString("en-US")} and up` : `${t.from.toLocaleString("en-US")} to ${to.toLocaleString("en-US")}`, amount: slice, rate: t.rate, commission: c });
      });
    }
  }
  return { commission: total, earnings: base + total, effective: sales ? (total / sales) * 100 : 0, rows };
}

/* ------------------------------- Conversion rate ------------------------------- */

/** Wilson score interval: a 95% range for the true rate that behaves well with small samples. */
export function wilson(successes: number, n: number, z = 1.96): [number, number] {
  if (n <= 0) return [0, 0];
  const p = successes / n;
  const z2 = z * z;
  const centre = (p + z2 / (2 * n)) / (1 + z2 / n);
  const half = (z * Math.sqrt((p * (1 - p)) / n + z2 / (4 * n * n))) / (1 + z2 / n);
  return [Math.max(0, centre - half), Math.min(1, centre + half)];
}

export function conversion(o: { visitors: number; conversions: number; revenue: number; target: number }) {
  const v = finite(o.visitors, "visitors");
  const c = finite(o.conversions, "conversions");
  if (v <= 0) fail("Enter how many visitors you had (more than 0).");
  if (c < 0) fail("Conversions can't be negative.");
  if (c > v) fail("Conversions can't be more than visitors. If one visitor can convert more than once, count unique converting visitors.");
  const rate = c / v;
  const [lo, hi] = wilson(c, v);
  const revenue = Math.max(0, o.revenue || 0);
  const targetRate = Math.max(0, o.target || 0) / 100;
  const atTarget = targetRate * v;
  return {
    rate: rate * 100,
    low: lo * 100,
    high: hi * 100,
    revenuePerVisitor: revenue / v,
    orderValue: c ? revenue / c : 0,
    targetConversions: atTarget,
    extraConversions: atTarget - c,
    extraRevenue: c ? (atTarget - c) * (revenue / c) : 0,
  };
}

/* ------------------------------ Ad metrics (solve) ----------------------------- */

const pos = (n: number, what: string) => (Number.isFinite(n) && n > 0 ? n : fail(`Enter ${what} (more than 0).`));
const nonNeg = (n: number, what: string) => (Number.isFinite(n) && n >= 0 ? n : fail(`Enter ${what} (0 or more).`));

/** CPC = cost ÷ clicks. Give any two; `solve` names the one to find. */
export function cpc(solve: "cpc" | "cost" | "clicks", o: { cost: number; clicks: number; cpc: number }) {
  if (solve === "cpc") return { cost: nonNeg(o.cost, "the ad cost"), clicks: pos(o.clicks, "clicks"), cpc: o.cost / o.clicks };
  if (solve === "cost") return { cpc: nonNeg(o.cpc, "the cost per click"), clicks: nonNeg(o.clicks, "clicks"), cost: o.cpc * o.clicks };
  return { cost: nonNeg(o.cost, "the budget"), cpc: pos(o.cpc, "the cost per click"), clicks: o.cost / o.cpc };
}

/** CPM = cost ÷ impressions × 1000. */
export function cpm(solve: "cpm" | "cost" | "impressions", o: { cost: number; impressions: number; cpm: number }) {
  if (solve === "cpm") return { cost: nonNeg(o.cost, "the ad cost"), impressions: pos(o.impressions, "impressions"), cpm: (o.cost / o.impressions) * 1000 };
  if (solve === "cost") return { cpm: nonNeg(o.cpm, "the CPM"), impressions: nonNeg(o.impressions, "impressions"), cost: (o.cpm * o.impressions) / 1000 };
  return { cost: nonNeg(o.cost, "the budget"), cpm: pos(o.cpm, "the CPM"), impressions: (o.cost / o.cpm) * 1000 };
}

/** CTR = clicks ÷ impressions × 100. */
export function ctr(solve: "ctr" | "clicks" | "impressions", o: { clicks: number; impressions: number; ctr: number }) {
  if (solve === "ctr") {
    const imp = pos(o.impressions, "impressions");
    const clicks = nonNeg(o.clicks, "clicks");
    if (clicks > imp) fail("Clicks can't be more than impressions.");
    return { clicks, impressions: imp, ctr: (clicks / imp) * 100 };
  }
  if (o.ctr > 100) fail("CTR can't be over 100%.");
  if (solve === "clicks") return { ctr: nonNeg(o.ctr, "the CTR"), impressions: nonNeg(o.impressions, "impressions"), clicks: (o.ctr / 100) * o.impressions };
  return { ctr: pos(o.ctr, "the CTR"), clicks: nonNeg(o.clicks, "clicks"), impressions: o.clicks / (o.ctr / 100) };
}

/* ------------------------------------ ROAS ------------------------------------ */

export function roas(o: { revenue: number; spend: number; margin: number }) {
  const revenue = nonNeg(o.revenue, "revenue from ads");
  const spend = pos(o.spend, "ad spend");
  const r = revenue / spend;
  const margin = o.margin > 0 ? Math.min(o.margin, 100) : 0;
  return {
    roas: r,
    percent: r * 100,
    breakEven: margin ? 100 / margin : NaN,
    grossProfit: margin ? (revenue * margin) / 100 : NaN,
    profit: margin ? (revenue * margin) / 100 - spend : NaN,
  };
}

/* ------------------------------------- ROI ------------------------------------ */

export type Period = "days" | "months" | "years";

export function roi(o: { invested: number; returned: number; costs: number; length: number; unit: Period }) {
  const invested = pos(o.invested, "the amount invested");
  const returned = nonNeg(o.returned, "the amount returned");
  const cost = invested + Math.max(0, o.costs || 0);
  const gain = returned - cost;
  const roiPct = (gain / cost) * 100;
  const years = o.length > 0 ? (o.unit === "days" ? o.length / 365 : o.unit === "months" ? o.length / 12 : o.length) : 0;
  const annual = years > 0 && returned > 0 ? (Math.pow(returned / cost, 1 / years) - 1) * 100 : NaN;
  return { gain, roi: roiPct, annual, years, multiple: returned / cost, cost };
}

/* --------------------------- Profit margin and markup -------------------------- */

export type MarginMode = "cost-price" | "cost-margin" | "cost-markup" | "price-margin" | "price-markup";

export function marginCalc(mode: MarginMode, o: { cost: number; price: number; pct: number }) {
  let cost = o.cost;
  let price = o.price;
  const p = o.pct;
  switch (mode) {
    case "cost-price":
      nonNeg(cost, "the cost");
      pos(price, "the selling price");
      break;
    case "cost-margin":
      nonNeg(cost, "the cost");
      if (!(p < 100)) fail("A margin must be under 100%: at 100% the cost would be zero.");
      price = cost / (1 - p / 100);
      break;
    case "cost-markup":
      nonNeg(cost, "the cost");
      if (!(p > -100)) fail("A markup below −100% would mean a negative price.");
      price = cost * (1 + p / 100);
      break;
    case "price-margin":
      pos(price, "the selling price");
      if (!(p <= 100)) fail("A margin can't be over 100%.");
      cost = price * (1 - p / 100);
      break;
    case "price-markup":
      pos(price, "the selling price");
      if (!(p > -100)) fail("A markup below −100% would mean a negative cost.");
      cost = price / (1 + p / 100);
      break;
  }
  const profit = price - cost;
  return { cost, price, profit, margin: price ? (profit / price) * 100 : NaN, markup: cost ? (profit / cost) * 100 : NaN };
}

/* ---------------------------------- Revenue ---------------------------------- */

export function revenueProjection(o: { units: number; price: number; growth: number; months: number }) {
  const units = nonNeg(o.units, "units sold per month");
  const price = nonNeg(o.price, "the price per unit");
  const months = Math.round(o.months);
  if (!(months >= 1 && months <= 120)) fail("Project between 1 and 120 months.");
  if (!(o.growth > -100)) fail("Monthly growth must be above −100%.");
  const g = o.growth / 100;
  const now = units * price;
  const rows: { month: number; units: number; revenue: number; cumulative: number }[] = [];
  let cum = 0;
  for (let m = 1; m <= months; m++) {
    const f = Math.pow(1 + g, m);
    cum += now * f;
    rows.push({ month: m, units: units * f, revenue: now * f, cumulative: cum });
  }
  const last = rows[rows.length - 1].revenue;
  return { monthly: now, annual: now * 12, total: cum, final: last, runRate: last * 12, yearlyGrowth: (Math.pow(1 + g, 12) - 1) * 100, rows };
}

/* --------------------------- Hourly ↔ annual salary --------------------------- */

export type PayPeriod = "hour" | "day" | "week" | "biweek" | "semimonth" | "month" | "quarter" | "year";

export const PAY_PERIODS: { value: PayPeriod; label: string }[] = [
  { value: "hour", label: "Hourly" },
  { value: "day", label: "Daily" },
  { value: "week", label: "Weekly" },
  { value: "biweek", label: "Every 2 weeks" },
  { value: "semimonth", label: "Twice a month" },
  { value: "month", label: "Monthly" },
  { value: "quarter", label: "Quarterly" },
  { value: "year", label: "Yearly" },
];

export function salary(o: { amount: number; period: PayPeriod; hoursPerWeek: number; daysPerWeek: number; weeks: number }) {
  const amount = nonNeg(o.amount, "the pay");
  const hpw = pos(o.hoursPerWeek, "hours per week");
  const dpw = pos(o.daysPerWeek, "days per week");
  const weeks = pos(o.weeks, "weeks paid per year");
  if (hpw > 168) fail("A week only has 168 hours.");
  if (dpw > 7) fail("A week only has 7 days.");
  if (weeks > 53) fail("A year has at most 53 weeks.");
  const perYear: Record<PayPeriod, number> = { hour: hpw * weeks, day: dpw * weeks, week: weeks, biweek: weeks / 2, semimonth: 24, month: 12, quarter: 4, year: 1 };
  const annual = amount * perYear[o.period];
  return { annual, rows: PAY_PERIODS.map((p) => ({ period: p.value, label: p.label, amount: annual / perYear[p.value] })) };
}

/* ------------------------------- Freelance rate ------------------------------- */

export function freelanceRate(o: { income: number; costs: number; tax: number; weeksOff: number; billableHours: number; hoursPerDay: number; buffer: number }) {
  const income = pos(o.income, "the yearly income you want to take home");
  const costs = nonNeg(o.costs || 0, "business costs");
  if (!(o.tax >= 0 && o.tax < 100)) fail("Enter a tax rate from 0 to under 100%.");
  const weeks = 52 - Math.max(0, o.weeksOff || 0);
  if (weeks <= 0) fail("Leave at least one working week in the year.");
  const hours = pos(o.billableHours, "billable hours per week");
  if (hours > 100) fail("More than 100 billable hours a week isn't realistic. Count only the hours a client pays for.");
  const perDay = pos(o.hoursPerDay, "hours in a working day");
  const profitBeforeTax = income / (1 - o.tax / 100);
  const revenue = (profitBeforeTax + costs) * (1 + Math.max(0, o.buffer || 0) / 100);
  const billable = weeks * hours;
  const hourly = revenue / billable;
  return { revenue, tax: profitBeforeTax - income, costs, profitBeforeTax, weeks, billable, hourly, daily: hourly * perDay, weekly: hourly * hours, monthly: revenue / 12 };
}
