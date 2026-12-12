"use client";

import type { FormField, FormResult, FormResultRow, OptionValues, ToolSpec } from "../types";
import {
  breakEven,
  commission,
  conversion,
  cpc,
  cpm,
  ctr,
  currencyOptions,
  fmtMoney,
  freelanceRate,
  marginCalc,
  num,
  PAY_PERIODS,
  pct,
  revenueProjection,
  roas,
  roi,
  salary,
  type CommissionMode,
  type MarginMode,
  type PayPeriod,
  type Period,
} from "./engines";

/** A number field's value: blank is "not entered" (NaN), not 0. */
const n = (v: OptionValues[string]) => (v === "" || v === undefined ? NaN : Number(v));
const opt = (v: OptionValues[string]) => (v === "" || v === undefined ? 0 : Number(v));

const CURRENCY: FormField = { id: "currency", label: "Currency", type: "select", default: "USD", options: currencyOptions() };
const money = (v: OptionValues) => (x: number) => fmtMoney(x, String(v.currency));

export const SPECS: Record<string, ToolSpec> = {
  /* --------------------------------- calculators --------------------------------- */
  "break-even-calculator": {
    kind: "form",
    fields: [
      { id: "fixed", label: "Fixed costs", type: "number", default: 5000, min: 0, hint: "Rent, salaries, software: costs that don't change with sales, for the period you're checking." },
      { id: "price", label: "Price per unit", type: "number", default: 25, min: 0 },
      { id: "variable", label: "Variable cost per unit", type: "number", default: 10, min: 0, hint: "Materials, packaging, payment fees: what each extra sale costs you." },
      { id: "target", label: "Target profit (optional)", type: "number", default: 0, min: 0 },
      CURRENCY,
    ],
    compute: (v): FormResult => {
      const m = money(v);
      const r = breakEven({ fixed: n(v.fixed), price: n(v.price), variable: n(v.variable), target: opt(v.target) });
      const results: FormResultRow[] = [
        { label: "Break-even point", value: `${r.unitsWhole.toLocaleString("en-US")} units`, primary: true, hint: `${num(r.units, 2)} units exactly: fixed costs ÷ (price − variable cost)` },
        { label: "Break-even revenue", value: m(r.revenue), hint: `${m(r.exactRevenue)} before rounding up to whole units` },
        { label: "Contribution per unit", value: m(r.cm), hint: `${pct(r.cmRatio * 100, 1)} of the price goes towards fixed costs and profit` },
      ];
      if (r.targetUnits) results.push({ label: `Units for a ${m(opt(v.target))} profit`, value: `${r.targetUnits.toLocaleString("en-US")} units`, hint: `${m(r.targetRevenue)} in sales` });
      return {
        results,
        table: { caption: "Profit at different sales volumes", columns: ["Units sold", "Revenue", "Total cost", "Profit"], rows: r.rows.map((x) => [x.units.toLocaleString("en-US"), m(x.revenue), m(x.cost), m(x.profit)]) },
      };
    },
  },

  "commission-calculator": {
    kind: "form",
    fields: [
      { id: "sales", label: "Sales amount", type: "number", default: 60000, min: 0 },
      {
        id: "mode", label: "Commission type", type: "select", default: "tiered",
        options: [
          { value: "flat", label: "Flat rate on all sales" },
          { value: "tiered", label: "Tiered: each band at its own rate" },
          { value: "whole", label: "Tiered: whole amount at the rate reached" },
        ],
      },
      { id: "rate", label: "Flat rate", type: "number", default: 5, min: 0, step: 0.5, suffix: "%", hint: "Used with the flat rate." },
      { id: "tiers", label: "Tiers", type: "textarea", default: "0: 5%\n20,000: 7.5%\n50,000: 10%", rows: 4, hint: "One per line: sales from, then the rate. Used with the tiered types." },
      { id: "base", label: "Base pay (optional)", type: "number", default: 0, min: 0 },
      CURRENCY,
    ],
    compute: (v): FormResult => {
      const m = money(v);
      const mode = String(v.mode) as CommissionMode;
      const r = commission({ sales: n(v.sales), mode, rate: opt(v.rate), tiers: String(v.tiers), base: opt(v.base) });
      return {
        results: [
          { label: "Commission", value: m(r.commission), primary: true },
          { label: "Total earnings", value: m(r.earnings), hint: opt(v.base) ? "Base pay + commission" : "Add base pay to include it" },
          { label: "Effective rate", value: pct(r.effective), hint: "Commission as a share of all sales" },
        ],
        table: { caption: mode === "tiered" ? "Commission per band" : "How it's worked out", columns: ["Band", "Sales in band", "Rate", "Commission"], rows: r.rows.map((x) => [x.band, m(x.amount), pct(x.rate), m(x.commission)]) },
      };
    },
  },

  "conversion-rate": {
    kind: "form",
    fields: [
      { id: "visitors", label: "Visitors", type: "number", default: 12000, min: 0, hint: "Unique visitors, sessions or recipients: whatever you count conversions against." },
      { id: "conversions", label: "Conversions", type: "number", default: 300, min: 0 },
      { id: "revenue", label: "Revenue from them (optional)", type: "number", default: 15000, min: 0 },
      { id: "target", label: "Target conversion rate (optional)", type: "number", default: 3, min: 0, max: 100, step: 0.1, suffix: "%" },
      CURRENCY,
    ],
    compute: (v): FormResult => {
      const m = money(v);
      const r = conversion({ visitors: n(v.visitors), conversions: n(v.conversions), revenue: opt(v.revenue), target: opt(v.target) });
      const results: FormResultRow[] = [
        { label: "Conversion rate", value: pct(r.rate), primary: true, hint: "Conversions ÷ visitors × 100" },
        { label: "Likely true rate (95%)", value: `${pct(r.low)} to ${pct(r.high)}`, hint: "With this many visitors, the rate you'd see over time is probably in this range" },
      ];
      if (opt(v.revenue)) results.push({ label: "Revenue per visitor", value: m(r.revenuePerVisitor), hint: "" }, { label: "Average order value", value: m(r.orderValue), hint: "" });
      if (opt(v.target))
        results.push({
          label: `At ${pct(opt(v.target))}`,
          value: `${num(r.targetConversions, 0)} conversions`,
          hint: r.extraConversions > 0 ? `${num(r.extraConversions, 0)} more than now${opt(v.revenue) ? `, about ${m(r.extraRevenue)} extra revenue` : ""}` : "You're already at or above this rate",
        });
      return { results };
    },
  },

  "cpc-calculator": {
    kind: "form",
    fields: [
      { id: "solve", label: "Work out", type: "select", default: "cpc", options: [{ value: "cpc", label: "Cost per click" }, { value: "cost", label: "Total cost" }, { value: "clicks", label: "Clicks a budget buys" }] },
      { id: "cost", label: "Ad cost or budget", type: "number", default: 500, min: 0, hint: "Not needed when working out the total cost." },
      { id: "clicks", label: "Clicks", type: "number", default: 400, min: 0, hint: "Not needed when working out clicks." },
      { id: "cpc", label: "Cost per click", type: "number", default: 1.25, min: 0, step: 0.01, hint: "Not needed when working out the CPC." },
      CURRENCY,
    ],
    compute: (v): FormResult => {
      const m = money(v);
      const s = String(v.solve) as "cpc" | "cost" | "clicks";
      const r = cpc(s, { cost: n(v.cost), clicks: n(v.clicks), cpc: n(v.cpc) });
      return {
        results: [
          { label: "Cost per click", value: m(r.cpc), primary: s === "cpc", hint: "Cost ÷ clicks" },
          { label: "Total cost", value: m(r.cost), primary: s === "cost" },
          { label: "Clicks", value: s === "clicks" ? num(Math.floor(r.clicks + 1e-9), 0) : num(r.clicks, 2), primary: s === "clicks", hint: s === "clicks" ? "Rounded down to whole clicks" : "" },
        ].sort((a, b) => Number(b.primary) - Number(a.primary)),
      };
    },
  },

  "cpm-calculator": {
    kind: "form",
    fields: [
      { id: "solve", label: "Work out", type: "select", default: "cpm", options: [{ value: "cpm", label: "CPM (cost per 1,000 impressions)" }, { value: "cost", label: "Total cost" }, { value: "impressions", label: "Impressions a budget buys" }] },
      { id: "cost", label: "Ad cost or budget", type: "number", default: 250, min: 0, hint: "Not needed when working out the total cost." },
      { id: "impressions", label: "Impressions", type: "number", default: 100000, min: 0, hint: "Not needed when working out impressions." },
      { id: "cpm", label: "CPM", type: "number", default: 2.5, min: 0, step: 0.01, hint: "Not needed when working out the CPM." },
      CURRENCY,
    ],
    compute: (v): FormResult => {
      const m = money(v);
      const s = String(v.solve) as "cpm" | "cost" | "impressions";
      const r = cpm(s, { cost: n(v.cost), impressions: n(v.impressions), cpm: n(v.cpm) });
      return {
        results: [
          { label: "CPM", value: m(r.cpm), primary: s === "cpm", hint: "Cost ÷ impressions × 1,000" },
          { label: "Total cost", value: m(r.cost), primary: s === "cost" },
          { label: "Impressions", value: num(Math.floor(r.impressions + 1e-9), 0), primary: s === "impressions", hint: s === "impressions" ? "Rounded down to whole impressions" : "" },
        ].sort((a, b) => Number(b.primary) - Number(a.primary)),
      };
    },
  },

  "ctr-calculator": {
    kind: "form",
    fields: [
      { id: "solve", label: "Work out", type: "select", default: "ctr", options: [{ value: "ctr", label: "Click-through rate" }, { value: "clicks", label: "Clicks" }, { value: "impressions", label: "Impressions needed" }] },
      { id: "clicks", label: "Clicks", type: "number", default: 250, min: 0, hint: "Not needed when working out clicks." },
      { id: "impressions", label: "Impressions", type: "number", default: 10000, min: 0, hint: "Not needed when working out impressions." },
      { id: "ctr", label: "CTR", type: "number", default: 2.5, min: 0, max: 100, step: 0.1, suffix: "%", hint: "Not needed when working out the CTR." },
    ],
    compute: (v): FormResult => {
      const s = String(v.solve) as "ctr" | "clicks" | "impressions";
      const r = ctr(s, { clicks: n(v.clicks), impressions: n(v.impressions), ctr: n(v.ctr) });
      return {
        results: [
          { label: "Click-through rate", value: pct(r.ctr), primary: s === "ctr", hint: "Clicks ÷ impressions × 100" },
          { label: "Clicks", value: num(r.clicks, 0), primary: s === "clicks" },
          { label: "Impressions", value: num(Math.ceil(r.impressions - 1e-9), 0), primary: s === "impressions" },
        ].sort((a, b) => Number(b.primary) - Number(a.primary)),
      };
    },
  },

  "roas-calculator": {
    kind: "form",
    fields: [
      { id: "revenue", label: "Revenue from ads", type: "number", default: 12000, min: 0 },
      { id: "spend", label: "Ad spend", type: "number", default: 3000, min: 0 },
      { id: "margin", label: "Gross margin (optional)", type: "number", default: 40, min: 0, max: 100, suffix: "%", hint: "What's left of each sale after the cost of the product. Gives your break-even ROAS." },
      CURRENCY,
    ],
    compute: (v): FormResult => {
      const m = money(v);
      const r = roas({ revenue: n(v.revenue), spend: n(v.spend), margin: opt(v.margin) });
      const results: FormResultRow[] = [
        { label: "ROAS", value: `${num(r.roas, 2)}×`, primary: true, hint: `${pct(r.percent, 0)}: revenue ÷ ad spend` },
      ];
      if (Number.isFinite(r.breakEven))
        results.push(
          { label: "Break-even ROAS", value: `${num(r.breakEven, 2)}×`, hint: "Below this, ads cost more than the profit they bring" },
          { label: "Gross profit from ad sales", value: m(r.grossProfit), hint: "" },
          { label: "Profit after ad spend", value: m(r.profit), hint: r.profit < 0 ? "These ads are losing money" : "" },
        );
      return { results };
    },
  },

  "roi-calculator": {
    kind: "form",
    fields: [
      { id: "invested", label: "Amount invested", type: "number", default: 10000, min: 0 },
      { id: "returned", label: "Amount returned", type: "number", default: 13500, min: 0, hint: "What you got back or what it's worth now." },
      { id: "costs", label: "Other costs (optional)", type: "number", default: 0, min: 0, hint: "Fees, upkeep, taxes paid along the way." },
      { id: "length", label: "Held for", type: "number", default: 3, min: 0, hint: "Optional. Gives the yearly (annualised) return." },
      { id: "unit", label: "Period", type: "select", default: "years", options: [{ value: "days", label: "Days" }, { value: "months", label: "Months" }, { value: "years", label: "Years" }] },
      CURRENCY,
    ],
    compute: (v): FormResult => {
      const m = money(v);
      const r = roi({ invested: n(v.invested), returned: n(v.returned), costs: opt(v.costs), length: opt(v.length), unit: String(v.unit) as Period });
      const results: FormResultRow[] = [
        { label: "ROI", value: pct(r.roi), primary: true, hint: "(Returned − total cost) ÷ total cost × 100" },
        { label: r.gain >= 0 ? "Net gain" : "Net loss", value: m(r.gain) },
        { label: "Money multiple", value: `${num(r.multiple, 2)}×` },
      ];
      if (Number.isFinite(r.annual)) results.push({ label: "Annualised ROI", value: `${pct(r.annual)} a year`, hint: `The steady yearly return that gives the same result over ${num(r.years, 2)} years` });
      return { results };
    },
  },

  "profit-margin": {
    kind: "form",
    fields: [
      {
        id: "mode", label: "I know", type: "select", default: "cost-price",
        options: [
          { value: "cost-price", label: "Cost and selling price" },
          { value: "cost-margin", label: "Cost and the margin I want" },
          { value: "cost-markup", label: "Cost and the markup I want" },
          { value: "price-margin", label: "Selling price and margin" },
          { value: "price-markup", label: "Selling price and markup" },
        ],
      },
      { id: "cost", label: "Cost", type: "number", default: 60, min: 0 },
      { id: "price", label: "Selling price", type: "number", default: 100, min: 0 },
      { id: "pct", label: "Margin or markup", type: "number", default: 40, step: 0.5, suffix: "%", hint: "Not used with cost and selling price." },
      CURRENCY,
    ],
    compute: (v): FormResult => {
      const m = money(v);
      const mode = String(v.mode) as MarginMode;
      const r = marginCalc(mode, { cost: n(v.cost), price: n(v.price), pct: n(v.pct) });
      const solvingPrice = mode === "cost-margin" || mode === "cost-markup";
      const solvingCost = mode === "price-margin" || mode === "price-markup";
      const rows = [
        { label: "Selling price", value: m(r.price), primary: solvingPrice },
        { label: "Cost", value: m(r.cost), primary: solvingCost },
        { label: "Gross margin", value: pct(r.margin), primary: mode === "cost-price", hint: "Profit ÷ selling price" },
        { label: "Markup", value: pct(r.markup), hint: "Profit ÷ cost" },
        { label: "Profit per sale", value: m(r.profit) },
      ].sort((a, b) => Number(b.primary ?? false) - Number(a.primary ?? false));
      return {
        results: rows,
        table: {
          caption: "Markup and the margin it gives",
          columns: ["Markup", "Margin"],
          rows: [10, 20, 25, 30, 40, 50, 75, 100, 150, 200].map((k) => [pct(k), pct((k / (100 + k)) * 100)]),
        },
      };
    },
  },

  "revenue-calculator": {
    kind: "form",
    fields: [
      { id: "units", label: "Units sold per month", type: "number", default: 500, min: 0, hint: "Or customers, subscriptions, orders." },
      { id: "price", label: "Average price", type: "number", default: 20, min: 0 },
      { id: "growth", label: "Monthly growth", type: "number", default: 5, step: 0.5, suffix: "%", hint: "Use a negative number for a decline." },
      { id: "months", label: "Months to project", type: "number", default: 12, min: 1, max: 120 },
      CURRENCY,
    ],
    compute: (v): FormResult => {
      const m = money(v);
      const r = revenueProjection({ units: n(v.units), price: n(v.price), growth: opt(v.growth), months: n(v.months) });
      return {
        results: [
          { label: `Revenue over ${r.rows.length} months`, value: m(r.total), primary: true },
          { label: "Monthly revenue now", value: m(r.monthly), hint: `${m(r.annual)} a year at today's level` },
          { label: `Month ${r.rows.length}`, value: m(r.final), hint: `${m(r.runRate)} a year at that month's level` },
          { label: "Yearly growth", value: pct(r.yearlyGrowth, 1), hint: `What ${pct(opt(v.growth))} a month compounds to over 12 months` },
        ],
        table: { caption: "Month by month", columns: ["Month", "Units", "Revenue", "Running total"], rows: r.rows.map((x) => [String(x.month), num(x.units, 0), m(x.revenue), m(x.cumulative)]) },
      };
    },
  },

  "salary-calculator": {
    kind: "form",
    fields: [
      { id: "amount", label: "Pay", type: "number", default: 25, min: 0 },
      { id: "period", label: "Paid", type: "select", default: "hour", options: PAY_PERIODS },
      { id: "hours", label: "Hours per week", type: "number", default: 40, min: 1, max: 168 },
      { id: "days", label: "Days per week", type: "number", default: 5, min: 1, max: 7 },
      { id: "weeks", label: "Paid weeks per year", type: "number", default: 52, min: 1, max: 53, hint: "52 if holidays are paid. Lower it for unpaid time off." },
      CURRENCY,
    ],
    compute: (v): FormResult => {
      const m = money(v);
      const r = salary({ amount: n(v.amount), period: String(v.period) as PayPeriod, hoursPerWeek: n(v.hours), daysPerWeek: n(v.days), weeks: n(v.weeks) });
      return {
        results: [
          { label: "Yearly", value: m(r.annual), primary: true, hint: "Before tax" },
          { label: "Monthly", value: m(r.annual / 12) },
          { label: "Hourly", value: m(r.rows[0].amount) },
        ],
        table: { caption: "Your pay in every period (before tax)", columns: ["Period", "Pay"], rows: r.rows.map((x) => [x.label, m(x.amount)]) },
      };
    },
  },

  "freelance-rate-calculator": {
    kind: "form",
    fields: [
      { id: "income", label: "Yearly income you want to take home", type: "number", default: 60000, min: 0 },
      { id: "costs", label: "Yearly business costs", type: "number", default: 6000, min: 0, hint: "Software, equipment, insurance, accountant, workspace." },
      { id: "tax", label: "Tax rate on profit", type: "number", default: 25, min: 0, max: 99, suffix: "%", hint: "Your overall rate, including social contributions." },
      { id: "weeksOff", label: "Weeks off per year", type: "number", default: 6, min: 0, max: 51, hint: "Holidays, public holidays and sick days." },
      { id: "billable", label: "Billable hours per week", type: "number", default: 25, min: 1, max: 100, hint: "Only the hours a client pays for. Admin, sales and invoicing don't count." },
      { id: "day", label: "Hours in a working day", type: "number", default: 8, min: 1, max: 24 },
      { id: "buffer", label: "Safety margin", type: "number", default: 10, min: 0, max: 100, suffix: "%", hint: "For quiet months and late payers." },
      CURRENCY,
    ],
    compute: (v): FormResult => {
      const m = money(v);
      const r = freelanceRate({ income: n(v.income), costs: opt(v.costs), tax: opt(v.tax), weeksOff: opt(v.weeksOff), billableHours: n(v.billable), hoursPerDay: n(v.day), buffer: opt(v.buffer) });
      return {
        results: [
          { label: "Hourly rate", value: m(r.hourly), primary: true, hint: `${num(r.billable, 0)} billable hours a year over ${r.weeks} working weeks` },
          { label: "Day rate", value: m(r.daily), hint: `${num(n(v.day), 1)} hours` },
          { label: "Weekly (billable hours)", value: m(r.weekly) },
          { label: "Revenue needed per year", value: m(r.revenue), hint: `${m(r.monthly)} a month` },
        ],
        table: {
          caption: "Where the money goes in a year",
          columns: ["", "Amount"],
          rows: [
            ["Revenue", m(r.revenue)],
            ["Business costs", m(r.costs)],
            ["Tax", m(r.tax)],
            ["Safety margin", m(r.revenue - r.profitBeforeTax - r.costs)],
            ["You take home", m(opt(v.income))],
          ],
        },
      };
    },
  },

  /* --------------------------------- documents --------------------------------- */
  "invoice-generator": { kind: "component", component: "Invoice" },
  "proforma-invoice": { kind: "component", component: "Proforma" },
  "quote-generator": { kind: "component", component: "Quote" },
  "receipt-generator": { kind: "component", component: "Receipt" },
  "credit-note": { kind: "component", component: "CreditNote" },
  "purchase-order": { kind: "component", component: "PurchaseOrder" },
  "packing-slip": { kind: "component", component: "PackingSlip" },
  "expense-report": { kind: "component", component: "ExpenseReport" },
  "invoice-hours": { kind: "component", component: "Timesheet" },
};
